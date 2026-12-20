using System;
using System.IO;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Threading.Tasks;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.Geometry;
using Autodesk.ProcessPower.PnP3dObjects;
using Autodesk.ProcessPower.PlantInstance;
using Autodesk.ProcessPower.P3dUI;

namespace PHS.PlantLink {
 // This file is compiled only by the simulator and browser targets. Desktop
 // stores retain their ordinary policy for attached and unowned equipment.
 sealed partial class PlantStore {
    internal void SetDemoBore(int dn){
        UISettings.Selected=dn;
        nominal=new UISettings().CurrentSize;
    }
    sealed partial class Batch {
        internal void ResizeExisting(Member m,Component p){
            Check(m,p);
            var s=(Support)tx.GetObject(ids[m.Key],OpenMode.ForWrite);
            if(!detailed.Contains(m.Key)||s.Connected)throw new InvalidOperationException("Expected a released detailed support.");
            var meshes=new List<SubDMesh>();
            foreach(var b in Geometry.Build(p)){
                using var v=new Point3dCollection();
                for(int i=0;i<b.XYZ.Length;i+=3)v.Add(new Point3d(b.XYZ[i],b.XYZ[i+1],b.XYZ[i+2]));
                var indices=new Int32Collection();
                for(int i=0;i<b.Triangles.Length;i+=3)indices.AddRange(new[]{3,b.Triangles[i],b.Triangles[i+1],b.Triangles[i+2]});
                var mesh=new SubDMesh{ColorIndex=b.Finish==1?1:b.Finish==2?151:b.Finish>=3&&b.Finish<=7?new[]{250,32,51,132,251}[b.Finish-3]:8};
                mesh.SetSubDMesh(v,indices,0);
                meshes.Add(mesh);
            }
            if(meshes.Count==0)throw new InvalidOperationException("Empty Plant mesh.");
            db.Meshes[s.Block]=meshes;
            s.PartSizeProperties.NominalDiameter=new(UISettings.Selected);
            s.Position=new(p.x,p.y,p.z);
            Stamp(s,p,true);
        }
    }
    internal static void Resize(IHostBatch b,Member m,Component p)=>((Batch)b).ResizeExisting(m,p);
 }

 public abstract partial class AssemblyStore {
    // Only the in-memory model owner can call this transaction. Check the old
    // pins before release, require the same pipe and every original object key.
    internal void ResizeRun(Member[] expected,Contact[] prior,Component[] desired,Contact[] plan,bool refit,Action<HashSet<string>> release){
        CheckConnections(expected,prior);
        var old=Dimensions.Index(expected);
        if(old.Count!=desired.Length||plan.Length!=prior.Length)throw new InvalidOperationException("Assembly membership changed.");
        foreach(var p in desired){
            Dimensions.Validate(p);
            if(!old.TryGetValue(p.uid,out var m)||m.Value.id!=p.id)throw new InvalidOperationException("Component replaced.");
        }
        foreach(var c in plan){
            var prev=prior.Single(t=>t.Support.uid==c.Support.uid);
            if(prev.DrawingPipe!=c.DrawingPipe||verified[c.Support.uid]!=prev.NativePipe)throw new InvalidOperationException("Pipe replacement requires review.");
        }
        var changed=desired.Where(p=>refit||!Dimensions.Same(old[p.uid].Value,p)).ToArray();
        var released=plan.Where(c=>changed.Any(p=>p.uid==c.Support.uid)).Select(c=>old[c.Support.uid].Key).ToHashSet();
        release(released);
        using var b=Open(true);
        var api=(IPipeBatch)b;
        Dimensions.RequireSame(expected,b.Scan());
        foreach(var c in plan){
            var m=old[c.Support.uid];
            var pinned=verified[c.Support.uid];
            if(Attachments.Single(api.Tubes(),c.Support,c.Drawing,"native").Key!=pinned||
               (released.Contains(m.Key)?!string.IsNullOrEmpty(api.Attached(m)):api.Attached(m)!=pinned))
                throw new InvalidOperationException("Pipe not uniquely identified after resize.");
            c.NativePipe=pinned;
        }
        foreach(var p in changed)b.Check(old[p.uid],p);
        foreach(var p in changed){
            var m=old[p.uid];
            if(this is PlantStore)PlantStore.Resize(b,m,p);
            else b.Change(m,p);
        }
        var after=Dimensions.Index(b.Scan());
        foreach(var p in desired){
            var m=after[p.uid];
            if(m.Key!=old[p.uid].Key||!Dimensions.Same(p,m.Value))throw new InvalidOperationException("In-place update changed a host identity.");
        }
        foreach(var c in plan){
            var m=after[c.Support.uid];
            if(released.Contains(m.Key))api.Connect(m,c);
            if(api.Attached(m)!=c.NativePipe)throw new InvalidOperationException("Reconnection was not confirmed.");
        }
        b.Complete();
    }
 }

 internal sealed partial class RunModel {
    internal readonly int DN;
    internal readonly double OD,Lag,Load;
    internal readonly Component Pipe;
    internal readonly Component[] Parts;
    internal readonly Contact[] Seats;
    internal readonly string Stamp;
    internal readonly double CentreRod;
    internal readonly string DesignId;
    internal static void Require(bool valid,string message){
        if(!valid)throw new InvalidOperationException(message);
    }
    static string N(double value)=>value.ToString("R",CultureInfo.InvariantCulture);
    internal static bool Near(double a,double b)=>Math.Abs(a-b)<.0001;
    internal RunModel(JsonElement d){
        DesignId=d.GetProperty("uid").GetString();
        var s=d.GetProperty("s");
        DN=int.Parse(s.GetProperty("nb").GetString(),CultureInfo.InvariantCulture);
        Load=double.Parse(s.GetProperty("load").GetString(),CultureInfo.InvariantCulture);
        OD=d.GetProperty("od").GetDouble();Lag=d.GetProperty("insulation").GetDouble();
        Require(Load>0&&Load<=250&&Lag>=0&&Lag<=200&&s.GetProperty("unit").GetString()=="kN","Check assembly inputs.");
        var elements=d.GetProperty("custom").EnumerateArray().ToArray();
        var parts=elements.Select(Read).ToArray();
        Require(parts.Length<=150&&parts.Select(p=>p.uid).Distinct().Count()==parts.Length,"Duplicate or missing part.");
        Pipe=parts.Single(p=>p.id=="pipe");
        Require(OD==Pipe.width&&OD==Pipe.height&&parts.All(p=>p.x==Pipe.x&&p.angle==0),"A straight pipe is required.");
        Stamp=string.Join("|",parts.Where(p=>p.id!="demo-insulation").Select(p=>p.id+p.uid+"/"+N(p.x)+"/"+N(p.z)).OrderBy(x=>x,StringComparer.Ordinal))+"/"+N(Pipe.y)+"/"+N(Pipe.depth);
        var members=new List<Component>();
        var contacts=new List<Contact>();
        var stations=parts.Where(p=>p.id=="VS"||p.id=="PA10").OrderBy(p=>p.z).ToArray();
        var lag=parts.Where(p=>p.id=="demo-insulation").OrderBy(p=>p.z).ToArray();
        Require(stations.Length>0&&stations.Select(p=>p.z).Distinct().Count()==stations.Length&&
            parts.Length==1+3*stations.Length+stations.Count(p=>p.id=="VS")+lag.Length&&lag.Length==(Lag>0?stations.Length+1:0),"Unsupported station layout.");
        double start=Pipe.z-Pipe.depth/2;
        void Section(int i,double end){
            Require(end>start,"Insufficient axial clearance.");
            if(Lag==0)return;
            var p=lag[i];
            var e=elements.Single(v=>v.GetProperty("uid").GetString()==p.uid);
            Require(Near(p.width,OD+2*Lag)&&p.height==p.width&&p.y==Pipe.y&&Near(e.GetProperty("innerOD").GetDouble(),OD)&&
                Near(p.z-p.depth/2,start)&&Near(p.z+p.depth/2,end),"Insulation must stop outside the contact seats.");
        }
        foreach(var p in stations){
            var src=elements.Single(e=>e.GetProperty("uid").GetString()==p.uid);
            var demand=src.GetProperty("training").GetProperty("demand");
            var fit=demand.GetProperty("fit");
            Require(demand.GetProperty("code").GetString()==p.id&&fit.GetProperty("insulation").GetDouble()==0&&
                fit.GetProperty("od").GetDouble()==OD&&fit.GetProperty("load").GetDouble()==Load,"Seat inputs changed.");
            var beam=parts.Single(v=>v.id=="beam"&&v.z==p.z);
            var rod=parts.Single(v=>v.id=="rod"&&v.z==p.z);
            var plate=parts.SingleOrDefault(v=>v.id=="plate"&&v.z==p.z);
            Require((p.id=="VS")== (plate!=null)&&rod.width==rod.depth&&rod.label=="RA2M"+N(rod.width)&&
                Near(rod.y-rod.height/2,beam.y+beam.height/2),"Rod or beam mismatch.");
            if(p.z==Pipe.z)CentreRod=rod.height;
            var clearance=p.depth/2+(Lag>0?10:0);
            Section(contacts.Count,p.z-clearance);start=p.z+clearance;
            p.RunBodies=FitModel(p);
            var top=double.PositiveInfinity;
            foreach(var body in p.RunBodies){
                var v=body.XYZ;
                for(int k=0;k<v.Length;k+=3){
                    if(plate==null?Math.Sqrt(v[k]*v[k]+v[k+1]*v[k+1])<=rod.width/2:Math.Abs(v[k])<=plate.width/2&&Math.Abs(v[k+1])<=plate.depth/2)
                        top=Math.Min(top,Pipe.y-v[k+2]);
                }
            }
            var spanEnd=rod.y+rod.height/2;
            Require(Math.Abs(top-spanEnd-(plate?.height??0))<.025&&(plate==null||Near(plate.y-plate.height/2,spanEnd)),"Check rod, plate and hanger seating.");
            p.y=Pipe.y;
            var row=new ClampDrawing(new[]{"DEMO",p.label,"1",DN.ToString(),N(OD),N(p.width),N(p.depth),N(p.height),N(OD),N(p.depth),"0","0","0"},true);
            members.Add(p);members.Add(rod);
            contacts.Add(new Contact{Support=p,Drawing=row,DrawingPipe=Pipe.uid});
        }
        Section(contacts.Count,Pipe.z+Pipe.depth/2);
        foreach(var p in members){p.y=-p.y;p.z=-p.z;(p.y,p.z)=(p.z,p.y);Dimensions.Validate(p);}
        Parts=members.ToArray();Seats=contacts.ToArray();
        var tube=Route();
        foreach(var c in Seats)Attachments.Single(new[]{tube},c.Support,c.Drawing,"PHS");
    }
    internal Tube Route()=>new Tube{Key=Pipe.uid,OutsideDiameter=OD,NominalBore=DN,Allowed=true,
        InsulationThickness=Target==""?0:Lag,
        Start=Vertical?new Point(Pipe.x,-Pipe.z,-Pipe.y-Pipe.depth/2):new Point(Pipe.x,-Pipe.z-Pipe.depth/2,-Pipe.y),
        End=Vertical?new Point(Pipe.x,-Pipe.z,-Pipe.y+Pipe.depth/2):new Point(Pipe.x,-Pipe.z+Pipe.depth/2,-Pipe.y)};
    static Component Read(JsonElement e){
        string Text(string k)=>e.GetProperty(k).GetString();
        double Number(string k)=>e.GetProperty(k).GetDouble();
        Require(Guid.TryParse(Text("uid"),out _),"Missing part identifier.");
        return new Component{uid=Text("uid"),id=Text("id"),label=Text("label"),material=e.TryGetProperty("material",out var grade)?grade.GetString():"",
            width=Number("width"),height=Number("height"),depth=Number("depth"),x=Number("x"),y=Number("y"),z=Number("z"),angle=Number("angle")};
    }
    Body[] FitModel(Component p){
        var sample=Dimensions.Copy(p);
        sample.Training=true;sample.label="Demo "+p.id;
        var basis=Geometry.Clamp(sample);
        var ratio=OD/basis.OD;
        var axial=Math.Pow(ratio,.85)*Math.Pow((Load+2)/7,.18);
        var ruler=Dimensions.Copy(Pipe);
        ruler.depth=Math.Max(1400*axial,Math.Max(10*OD,1400*Math.Pow(ratio,.7)));
        sample.Fit=new TourFit(sample,ruler,DN,OD,0,Load);
        var row=Geometry.Clamp(sample);
        sample.width=row.A;sample.height=row.C;sample.depth=row.B;
        var bodies=Geometry.Build(sample);
        var min=new[]{double.PositiveInfinity,double.PositiveInfinity,double.PositiveInfinity};
        var max=min.Select(n=>-n).ToArray();
        foreach(var b in bodies)for(int k=0;k<b.XYZ.Length;k++){
            min[k%3]=Math.Min(min[k%3],b.XYZ[k]);max[k%3]=Math.Max(max[k%3],b.XYZ[k]);
        }
        var dims=new[]{p.width,p.depth,p.height};
        for(int i=0;i<3;i++)Require(Math.Abs(max[i]-min[i]-dims[i])<.02,"Stale Blender envelope.");
        Require(Math.Abs(Pipe.y-(min[2]+max[2])/2-p.y)<.02,"Support does not align with the pipe centre.");
        return bodies;
    }
 }
 internal sealed class RunHost : IDisposable {
    readonly string name,session=Guid.NewGuid().ToString("N"),file;
    readonly Catalog catalog=new();
    readonly Document doc;
    readonly Pipe line;
    readonly AssemblyStore store;
    readonly Tube route;
    int saves,reconnections;
    RunModel model;
    Member[] members;
    internal string Name=>name;
    internal string Target=>model.Target;
    internal bool Matches(RunModel v,RunEdit edit){
        if(model.Framed)return v.Framed&&edit.Target=="*"&&
            RunModel.Near(edit.ApplyOD?edit.OD:model.OD,v.OD)&&RunModel.Near(edit.ApplyLag?edit.Insulation:model.Lag,v.Lag)&&
            RunModel.Near(edit.ApplyPitch?edit.Pitch:model.RequestedPitch,v.RequestedPitch)&&
            model.FrameStations.All(p=>v.FrameStations.TryGetValue(p.Key,out var q)&&RunModel.Near(edit.ApplyLoad?edit.Load:p.Value.Load,q.Load));
        if(v.HotRequested!=model.HotRequested)return false;
        if(edit.Target=="*")return Target!=""&&
            RunModel.Near(edit.ApplyOD?edit.OD:model.OD,v.OD)&&
            RunModel.Near(edit.ApplyLag?edit.Insulation:model.Lag,v.Lag)&&
            RunModel.Near(edit.ApplyLoad?edit.Load:model.Load,v.Load);
        if(Target!=edit.Target)return model.OD==v.OD&&model.Lag==v.Lag&&model.Load==v.Load&&Dimensions.Same(model.Parts[0],v.Parts[0]);
        return RunModel.Near(edit.OD,v.OD)&&RunModel.Near(edit.Insulation,v.Lag)&&RunModel.Near(edit.Load,v.Load)&&(edit.Rod==0||RunModel.Near(v.CentreRod,edit.Rod));
    }
    internal RunHost(string host,string project,RunModel initial){
        name=host;model=initial;
        file=Path.GetTempFileName();
        doc=new Document{Name=file,OnSave=Save};catalog.Saved=Save;
        Select();
        var sys=PlantApplication.CurrentProject;
        sys.ProjectParts["Piping"]=sys;
        route=initial.Route();catalog.Segments.Add(route);
        var a=route.Start;var b=route.End;
        line=new Pipe{OuterDiameter=initial.OD,InsulationDiameter=route.InsulationThickness>0?initial.OD+2*route.InsulationThickness:0,StartPoint=new(a.E,a.N,a.U),EndPoint=new(b.E,b.N,b.U)};
        line.PartSizeProperties.NominalDiameter=new(initial.DN);
        line.ObjectId.Database=doc.Database;doc.Database.Space.AppendEntity(line);
        store=name switch{
            "Plant"=>new PlantStore(doc,sys.DataLinksManager,()=>true,project),
            "E3D"=>new E3DStore(project,catalog.Root,"BOX",k=>k,()=>true,Save,catalog,catalog),
            "Smart"=>new SmartStore(project,catalog),
            _=>throw new InvalidOperationException("Unknown host.")
        };
    }
    void Select(){Application.DocumentManager.MdiActiveDocument=doc;UISettings.Selected=model.DN;}
    void Save(){
        File.WriteAllText(file,string.Join("\n",store.Read().OrderBy(m=>m.Key).Select(m=>m.Key+" "+m.Value.uid+" "+m.Value.label+" "+m.Value.height)));
        ++saves;
    }
    public void Dispose(){if(File.Exists(file))File.Delete(file);}
    Support[] PlantItems()=>doc.Database.Space.Contents.Where(i=>!i.IsErased).Select(i=>i.Obj).OfType<Support>().ToArray();
    static string Key(Support s)=>s.Handle+"/"+PlantApplication.CurrentProject.DataLinksManager.FindAcPpRowId(s.ObjectId);
    void Check(){
        Select();
        var current=store.Read();
        Dimensions.RequireSame(members,current);
        store.CheckConnections(current,model.Seats);
        var map=Dimensions.Index(current);
        foreach(var p in model.Parts){
            if(!Dimensions.Same(p,map[p.uid].Value))throw new InvalidOperationException("Readback changed in "+name);
        }
        if(name=="Plant"&&(line.OuterDiameter!=model.OD||line.PartSizeProperties.NominalDiameter.Value!=model.DN)||
           name!="Plant"&&(route.OutsideDiameter!=model.OD||route.NominalBore!=model.DN))throw new InvalidOperationException("Pipe changed outside the simulator.");
    }
    // Record the original references and field values, not cloned host models.
    internal Action Snapshot(){
        Check();
        var saved=model;var oldMembers=members;var oldCount=saves;var oldLinks=reconnections;
        var data=File.ReadAllText(file);
        var undo=new List<Action>();
        if(name=="Plant"){
            foreach(var s in PlantItems()){
                var db=doc.Database;
                var rec=(Xrecord)((DBDictionary)s.ExtensionDictionary.Obj).GetAt("PHS_MANAGED_V2").Obj;
                var prior=rec.Data;var pos=s.Position;var linked=s.Linked;var connected=s.Connected;
                var shapes=db.Meshes[s.Block];var size=s.PartSizeProperties.NominalDiameter;
                undo.Add(()=>{s.Position=pos;rec.Data=prior;s.Linked=linked;s.Connected=connected;db.Meshes[s.Block]=shapes;s.PartSizeProperties.NominalDiameter=size;});
            }
        }else{
            foreach(var e in catalog.Root.Children){
                var pos=e.Position;var fields=new Dictionary<string,object>(e.Fields);var metres=e.Metres?.ToArray();
                var shapes=catalog.Meshes[e];var joint=catalog.Attached(e);
                undo.Add(()=>{e.Position=pos;e.Fields=fields;e.Metres=metres;catalog.Meshes[e]=shapes;
                    if(joint==null)catalog.Joints.Remove(e);else catalog.Joints[e]=joint;});
            }
        }
        return ()=>{
            model=saved;members=oldMembers;saves=oldCount;reconnections=oldLinks;
            Select();SizeLine(saved);
            foreach(var restore in undo)restore();
            File.WriteAllText(file,data);
            Check();
        };
    }
    void SizeLine(RunModel next){
        var path=next.Route();
        route.OutsideDiameter=next.OD;route.NominalBore=next.DN;
        route.InsulationThickness=path.InsulationThickness;route.Start=path.Start;route.End=path.End;
        line.StartPoint=new(path.Start.E,path.Start.N,path.Start.U);line.EndPoint=new(path.End.E,path.End.N,path.End.U);
        line.InsulationDiameter=path.InsulationThickness>0?next.OD+2*path.InsulationThickness:0;
        if(store is PlantStore plant){
            plant.SetDemoBore(next.DN);
            line.OuterDiameter=next.OD;line.PartSizeProperties.NominalDiameter=new(next.DN);
        }
    }
    void Release(HashSet<string> keys,RunModel next){
        SizeLine(next);
        foreach(string key in keys){
            if(name=="Plant"){
                var item=PlantItems().Single(v=>Key(v)==key);
                if(item.Linked!=line.ObjectId||!item.Connected)throw new InvalidOperationException("Plant route changed.");
                item.Linked=null;item.Connected=false;
                item.PartSizeProperties.NominalDiameter=new(next.DN);
            }else{
                var item=catalog.Root.Children.Single(v=>v.ObjectID==key);
                if(catalog.Attached(item)!=route.Key||!catalog.Joints.Remove(item))throw new InvalidOperationException("Route changed.");
            }
        }
        reconnections+=keys.Count;
    }
    internal async Task Update(RunModel next){
        Select();
        if(members==null)store.ApplyManaged(Array.Empty<Member>(),next.Parts,next.Seats);
        else{
            Check();
            if(model.Stamp!=next.Stamp||model.DesignId!=next.DesignId)throw new InvalidOperationException("A station or the pipe was replaced. Reopen the session.");
            store.ResizeRun(members,model.Seats,next.Parts,next.Seats,next.Framed||next.Target!=""&&(model.Load!=next.Load||model.OD!=next.OD||model.Lag!=next.Lag||model.Wrapped!=next.Wrapped||model.ProfileId!=next.ProfileId||model.ProfileRevision!=next.ProfileRevision||model.ProfileSpan!=next.ProfileSpan),keys=>Release(keys,next));
        }
        model=next;
        members=store.Read();
        Check();
        await store.Save(members,()=>true);
        Check();
    }
    internal RunEdit Input(JsonElement command){
        Check();
        double Value(string k)=>command.GetProperty(k).GetDouble();
        bool batch=command.TryGetProperty("target",out var target)&&target.GetString()=="*";
        // Previous clients send only a common load. Mixed values must stay local.
        var fields=batch&&command.TryGetProperty("fields",out var list)?
            list.EnumerateArray().Select(s=>s.GetString()).ToArray():new[]{"load"};
        RunModel.Require(fields.Length>0&&fields.All(f=>f is "od" or "insulation" or "load"||model.Framed&&f=="pitch"),"Choose a valid pipe input.");
        var pitch=fields.Contains("pitch")?Value("pitch"):model.RequestedPitch;
        RunModel.Require(!model.Framed||pitch>=200&&pitch<=10000&&pitch==Math.Round(pitch),"Check frame spacing.");
        bool od=!batch||fields.Contains("od"),lag=!batch||fields.Contains("insulation"),force=!batch||fields.Contains("load");
        var diameter=od?Value("od"):model.OD;
        var thickness=lag?Value("insulation"):model.Lag;
        var load=force?Value("load"):model.Load;
        var rod=command.TryGetProperty("rod",out var r)?r.GetDouble():0;
        RunModel.Require(diameter>=20&&diameter<=1220&&thickness>=0&&thickness<=200&&load>0&&load<=250&&
          (rod==0||rod>=1&&rod<=10000&&model.CentreRod>0),"Check the pipe, insulation, load and rod inputs.");
        return new RunEdit{ApplyPitch=fields.Contains("pitch"),Pitch=pitch,ApplyOD=od,ApplyLag=lag,ApplyLoad=force,Name=name,Target=Target,OD=diameter,Insulation=thickness,Load=load,Rod=rod,Prior=model.CentreRod};
    }
    internal RunStatus Status(){
        Check();
        var pins=members.OrderBy(m=>m.Value.uid).ToArray();
        var meshCount=0;
        double gap=0;
        foreach(var joint in model.Seats){
            var key=members.Single(m=>m.Value.uid==joint.Support.uid).Key;
            Body[] bodies;
            if(name=="Plant"){
                var s=PlantItems().Single(v=>Key(v)==key);
                bodies=doc.Database.Meshes[s.Block].Select(m=>new Body(0,
                  m.Points.SelectMany(v=>new[]{v.X,v.Y,v.Z}).ToArray(),m.Faces.Where((_,i)=>i%4!=0).ToArray())).ToArray();
            }else bodies=catalog.Meshes[catalog.Root.Children.Single(v=>v.ObjectID==key)];
            foreach(var body in bodies)meshCount+=body.Triangles.Length/3;
            var seat=model.Framed?model.FrameStations[joint.Support.uid]:model;
            if(model.Framed){
                RunModel.Require(joint.NativePipe==model.Seats[0].NativePipe&&bodies.Length==joint.Support.RunBodies.Length&&bodies.Length>5,"The shared pipe or frame mesh changed.");
                bodies=bodies.Take(bodies.Length-5).ToArray();
            }
            var distance=ContactGap(bodies,seat.Target==""?seat.OD:seat.Seat,seat.Vertical?1:2);
            if(seat.Mounted)distance-=seat.ExpectedGap;
            if(!(distance>=-.01&&distance<=seat.Allowance))throw new InvalidOperationException("Contact check failed for "+joint.Support.id+" in "+name);
            gap=Math.Max(gap,Math.Abs(distance));
            // A single touching triangle must not conceal an unseated second
            // clip, opposite half, or backing plate in the simulated host.
            foreach(int i in seat.BearingParts){
                var signed=ContactGap(new[]{bodies[i]},seat.Seat,seat.Vertical?1:2);
                if(!(Math.Abs(signed)<=.01))
                    throw new InvalidOperationException("Unseated "+model.ProfileId+" part "+i+" in "+name);
                gap=Math.Max(gap,Math.Abs(signed));
            }
        }

        return new RunStatus{Mounted=model.Mounted,ExpectedGap=model.ExpectedGap,ProfileId=model.ProfileId,ProfileRevision=model.ProfileRevision,ProfileSpan=model.ProfileSpan,ProfileAccess=model.ProfileAccess,Drawing=model.Wrapped?model.Parts[0].label:null,PinMargin=model.Margin,SimulatedFit=model.Simulated,SeatDiameter=model.Target==""?model.OD:model.Seat,Name=name,Target=Target,Family=model.Parts[0].id,Vertical=model.Vertical,Allowance=model.Allowance,Session=session,Pipe=model.Seats[0].NativePipe,Ids=pins.Select(m=>m.Key).ToArray(),
            Pitch=model.Pitch,FrameIds=model.Fittings,Reference=model.Pipe.uid,Loads=model.Framed?pins.Select(m=>model.FrameStations[m.Value.uid].Load).ToArray():null,
            Uids=pins.Select(m=>m.Value.uid).ToArray(),Sizes=pins.Select(m=>m.Value.label).ToArray(),Rods=pins.Where(m=>m.Value.id=="rod").Select(m=>m.Value.height).ToArray(),
            Joints=model.Seats.Length,Reconnected=reconnections,Saves=saves,OD=model.OD,DN=model.DN,Insulation=model.Lag,Load=model.Load,Gap=gap,Triangles=meshCount};
    }
    static double ContactGap(Body[] bodies,double od,int cross){
        double gap=double.PositiveInfinity;
        foreach(var b in bodies)for(int k=0;k<b.Triangles.Length;k+=3){
            int sign=0;
            for(int h=0;h<3;h++){
                int a=3*b.Triangles[k+h],z=3*b.Triangles[k+(h+1)%3];
                double x=b.XYZ[a],y=b.XYZ[a+cross],dx=b.XYZ[z]-x,dy=b.XYZ[z+cross]-y;
                var t=Math.Clamp(-(x*dx+y*dy)/Math.Max(1e-20,dx*dx+dy*dy),0,1);
                gap=Math.Min(gap,Math.Sqrt((x+dx*t)*(x+dx*t)+(y+dy*t)*(y+dy*t))-od/2);
                if(Math.Abs(x*dy-y*dx)>1e-7)sign+=Math.Sign(x*dy-y*dx);
            }
            if(Math.Abs(sign)==3)throw new InvalidOperationException("Support crosses pipe axis.");
        }
        return gap;
    }
 }

 internal sealed class RunEdit {
    public bool ApplyPitch{get;set;}
    public double Pitch{get;set;}
    public bool ApplyOD{get;set;}
    public bool ApplyLag{get;set;}
    public bool ApplyLoad{get;set;}
    public string Target{get;set;}
    public string Name{get;set;}
    public double OD{get;set;}
    public double Insulation{get;set;}
    public double Load{get;set;}
    public double Rod{get;set;}
    public double Prior{get;set;}
 }
 internal sealed class RunStatus {
    public double Pitch{get;set;}
    public string Reference{get;set;}
    public string[] FrameIds{get;set;}
    public double[] Loads{get;set;}
    public bool Mounted{get;set;}
    public double ExpectedGap{get;set;}
    public string ProfileId{get;set;}
    public int ProfileRevision{get;set;}
    public double ProfileSpan{get;set;}
    public double ProfileAccess{get;set;}
    public string Drawing{get;set;}
    public double PinMargin{get;set;}
    public bool SimulatedFit{get;set;}
    public double SeatDiameter{get;set;}
    public string Target{get;set;}
    public string Family{get;set;}
    public bool Vertical{get;set;}
    public double Allowance{get;set;}
    public string Name{get;set;}
    public string Session{get;set;}
    public string Pipe{get;set;}
    public string[] Ids{get;set;}
    public string[] Uids{get;set;}
    public string[] Sizes{get;set;}
    public double[] Rods{get;set;}
    public int Joints{get;set;}
    public int Reconnected{get;set;}
    public int Saves{get;set;}
    public int DN{get;set;}
    public double OD{get;set;}
    public double Insulation{get;set;}
    public double Load{get;set;}
    public double Gap{get;set;}
    public int Triangles{get;set;}
 }
 internal sealed class RunReply {
    public string Error{get;set;}
    public RunEdit Edit{get;set;}
    public RunStatus[] Hosts{get;set;}
    public int Revision{get;set;}
 }
 [JsonSerializable(typeof(RunReply))]
 internal partial class RunJson:JsonSerializerContext{}
 internal static class RunWorkspace {
    static string key;
    static int revision,staged;
    static readonly List<RunHost> hosts=new();
    static List<Action> undo;
    static RunEdit edit;
    static void Rollback(){
        var actions=undo;undo=null;staged=0;edit=null;
        if(actions!=null)foreach(var restore in actions)restore();
    }
    static void Close(){
        foreach(var h in hosts)h.Dispose();
        hosts.Clear();key=null;staged=revision=0;undo=null;edit=null;
    }
    static RunStatus[] Status()=>hosts.Select(h=>h.Status()).ToArray();
    internal static async Task<string> Handle(string message){
        RunReply reply=new();
        try{
            using var doc=JsonDocument.Parse(message);
            var c=doc.RootElement;
            string Text(string k)=>c.GetProperty(k).GetString();
            var op=Text("op");int rev=c.GetProperty("revision").GetInt32();
            var project=Text("key");
            RunModel.Require(!string.IsNullOrEmpty(project)&&rev>0,"Open a saved demo project.");
            if(op=="open"){
                RunModel.Require(hosts.Count==0,"Disconnect first.");
                try{
                    foreach(string name in DemoExercise.Hosts)foreach(var model in RunModel.Models(c.GetProperty("design"))){
                        var h=new RunHost(name,project,model);
                        hosts.Add(h);await h.Update(model);
                    }
                    reply.Hosts=Status();revision=rev;key=project;
                }catch{Close();throw;}
            }else{
                RunModel.Require(project==key&&rev==revision,"The project or revision changed.");
                if(op=="commit"){
                    RunModel.Require(undo!=null&&staged>revision,"No pending update.");
                    reply.Hosts=Status();revision=staged;staged=0;undo=null;edit=null;
                }else if(op=="rollback"){
                    Rollback();reply.Hosts=Status();
                }else if(op=="close")Close();
                else{
                    RunModel.Require(undo==null,"A save is pending.");
                    if(op=="edit"){
                        edit=null;
                        var target=c.TryGetProperty("target",out var id)?id.GetString():"";
                        var selected=hosts.Where(h=>h.Name==Text("host")&&(target=="*"?h.Target!="":h.Target==target)).ToArray();
                        RunModel.Require(selected.Length>0,"Select a connected product.");
                        var accepted=selected.Select(h=>h.Input(c)).ToArray();
                        edit=accepted[0];edit.Target=target;
                        reply.Edit=edit;
                    }else if(op=="prepare"){
                        int next=c.GetProperty("next").GetInt32();
                        RunModel.Require(next>revision,"Stale update.");
                        var input=c.GetProperty("design");
                        var wanted=DemoExercise.Hosts.SelectMany(_=>RunModel.Models(input)).ToArray();
                        RunModel.Require(wanted.Length==hosts.Count&&hosts.Select(h=>h.Target).SequenceEqual(wanted.Select(m=>m.Target)),"The drawing membership changed. Reconnect the project.");
                        if(Text("host")!="web"){
                            RunModel.Require(edit!=null&&edit.Name==Text("host")&&hosts.Select((h,i)=>h.Matches(wanted[i],edit)).All(v=>v),"The applied size differs from the plug-in request.");
                        }
                        undo=hosts.Select(h=>h.Snapshot()).ToList();
                        try{
                            for(int i=0;i<hosts.Count;i++){
                                await hosts[i].Update(wanted[i]);
#if PHS_SIMULATION
                                if(c.TryGetProperty("failAfter",out var fail)&&fail.GetInt32()==i)throw new InvalidOperationException("Injected host failure.");
#endif
                            }
                            reply.Hosts=Status();staged=next;
                        }catch{Rollback();throw;}
                    }else if(op=="inspect")reply.Hosts=Status();
                    else throw new InvalidOperationException("Unknown simulator command.");
                }
            }
        }catch(Exception e){reply.Error=e.Message;}
        reply.Revision=revision;
        return JsonSerializer.Serialize(reply,RunJson.Default.RunReply);
    }
 }
}

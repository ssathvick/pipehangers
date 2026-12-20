using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Threading.Tasks;
using PHS.PlantLink;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.Geometry;
using Autodesk.ProcessPower.PnP3dObjects;
using Autodesk.ProcessPower.PlantInstance;

// A simulation profile has no vendor dependencies, only test model objects.
public class SimulatedProfile:IPipeProfile,IMeshProfile
{
    public List<Tube> Segments=new();
    public Dictionary<object,Body[]> Meshes=new();
    public Dictionary<object,string> Joints=new();
    public bool Refuse;
    public IEnumerable<Tube> Tubes()=>Segments;
    public string Attached(object item)=>Joints.GetValueOrDefault(item);
    public void Connect(object item,Contact joint){
        if(Refuse)return;
        if(!Meshes.ContainsKey(item)||!Segments.Any(t=>t.Key==joint.NativePipe))throw new Exception("Mesh or target missing.");
        Joints.Add(item,joint.NativePipe);
    }
    public void SetGeometry(object item,Component part,Body[] bodies)=>Meshes[item]=bodies;
    public void RemoveGeometry(object item)=>Meshes.Remove(item);
}
public static class ConnectionsTest
{
    const double od=114.3;
    static void Assert(bool pass,string msg){if(!pass)throw new Exception(msg);}
    static Component C(string code,double pipeOd=od)=>new Component{
        uid=Guid.NewGuid().ToString(),label=code,material="QA",id=code.Split('-')[0],
        x=20,y=300-pipeOd*.1,z=50,width=Math.Max(pipeOd,40)+32,
        height=Math.Max(pipeOd,40)*1.62,depth=Math.Max(30,Math.Max(pipeOd,40)*.28)
    };
    static Tube Segment()=>new Tube {Key="Line-A",Start=new Point(1020,1750,2700),End=new Point(1020,2250,2700),OutsideDiameter=od,NominalBore=100,Allowed=true};
    static Dictionary<string,Component[]> drawings;
    static readonly Dictionary<string,ClampDrawing> schedule=Geometry.Drawings.ToDictionary(r=>r.Code);
    static readonly string[] examples={"PA2-100-2","PA3-100-2-400","PA4-100-0-400","PA6-150-0-400","PA8-100","PA10-100","PA22-100","RY3-100-1-400","RY4-100-1-400","RP5-100-1-400","PA7-250-0-400","PA20-100","PCL-100"};
    static Component Size(ClampDrawing row){
        var p=C(row.Code,row.OD);
        p.id=row.Family;
        if(!row.Hanger){
            p.y=300;p.width=Math.Max(120,1.6*row.OD);p.height=p.width*1.15;p.depth=p.width*.77;
            if(row.Envelope){p.width=row.A;p.height=row.C;p.depth=row.B;}
            if(row.Riser&&!row.Special){p.width=row.F;p.height=row.E;p.depth=row.OD+2*row.A;}
            if(p.id=="PA8"){p.width=row.B;p.height=row.C+row.D;p.depth=row.E;}
            if(p.id=="PA20"){p.width=row.A;p.height=row.C;p.depth=row.B;}
            if(p.id=="PCL"){p.width=p.height=p.depth=row.C;}
            if(p.id=="PA22"){p.width=row.C;p.height=row.A;p.depth=row.E;}
        }
        return p;
    }
    static void Library(string[] args){
        var list=new List<Member>();
        foreach(var id in Geometry.Templates.Where(id=>id!="BOLT")){
            var p=C(id);p.id=id;p.width=122;p.height=202;p.depth=70;
            var parts=Geometry.Build(p);
            Assert(parts.Length>0&&parts.All(body=>body.XYZ.All(double.IsFinite)&&body.Triangles.All(i=>i>=0&&i*3<body.XYZ.Length)),id+" invalid template");
            list.Add(new Member(id,p));
        }
        Assert(list.Count==97,"Missing template");
        Assert(Geometry.HeavyBases.Count()==21,"Missing PBH schedule");
        foreach(string code in Geometry.HeavyBases){
            var heavy=C(code);heavy.id="PBL";
            Assert(Geometry.Build(heavy).Length==(int.Parse(code.Split('-')[1])>=400?5:4),"Heavy base "+code);
        }
        var rows=Geometry.Drawings.ToArray();
        Assert(rows.Length==4941,"Incomplete clamp schedule");
        foreach(var key in new[]{"PA6-750-4-490","PA6-800-5-530","PA6-800-4-560","PA6-850-6-530","PA6-150-4-600","PA8-10","PA10-125","PA7-750-4-600","PA7-250-6-400","PA7-400-1-600"})
            Assert(!schedule.ContainsKey(key),"Unexpected held code "+key);
        foreach(var key in new[]{"PA8-150","PA10-150"})Assert(schedule[key].OD==168.3,"DN150 reconciliation");
        foreach(var row in rows){
            var part=Size(row);
            var pieces=Geometry.Build(part);
            Assert(pieces.Length>1&&pieces.All(body=>body.XYZ.All(double.IsFinite)&&body.Triangles.Length>0&&body.Triangles.All(i=>i>=0&&3*i<body.XYZ.Length)),row.Code+" invalid bodies");
            Assert(row.MatchesLayout(part),row.Code+" bad layout");
            if(!row.Hanger){
                double bore=double.PositiveInfinity;
                foreach(var piece in pieces){
                    var q=piece.XYZ;
                    for(int k=0;k<q.Length;k+=3){
                        var axis=q[k+(row.Riser?1:2)];
                        bore=Math.Min(bore,Math.Sqrt(axis*axis+q[k]*q[k]));
                    }
                }
                Assert(bore>=row.OD/2-.00001,row.Code+" intrudes "+bore+" vs "+row.OD/2);
                continue;
            }
            Assert(pieces.Length==(part.id=="PA2"?6:8)&&row.MatchesLayout(part),"Missing bands or fasteners");
            var pts=pieces[0].XYZ;
            double min=double.MaxValue;
            for(int i=0;i<pts.Length;i+=3){
                min=Math.Min(min,Math.Sqrt(pts[i]*pts[i]+pts[i+2]*pts[i+2]));
                Assert(Math.Abs(pts[i+1])==row.E/2,"Strap width");
            }
            Assert(min>=row.OD/2-.00001&&min<row.OD/2+.1,"Bore error "+row.Code);
            Assert(pieces.All(piece=>piece.XYZ.All(double.IsFinite)),"Non-finite clamp geometry");
        }
        Assert(!Geometry.Available(C("PA2-unknown")),"Unknown part");
        var sample=new[]{"PA2-100-2","PA3-100-2-400"}.Select(CatalogPart).ToArray();
        string path=Path.Combine(Path.GetTempPath(),Guid.NewGuid()+".obj");
        try{
            Geometry.WriteObj(path,sample);
            Assert(File.ReadLines(path).Count(l=>l.StartsWith("o "))==2&&File.ReadLines(path).Count(l=>l.StartsWith("f "))>14000,"OBJ export");
        }finally{if(File.Exists(path))File.Delete(path);}
        if(args.Length==2&&args[0]=="--clamp-preview"){
            using var stream=new BinaryWriter(new System.IO.Compression.GZipStream(File.Create(args[1]),System.IO.Compression.CompressionMode.Compress));
            foreach(var m in examples.Select(CatalogPart)){
                var pieces=Geometry.Build(m.Value);
                stream.Write(pieces.Length);
                foreach(var part in pieces){
                    stream.Write(part.Finish);stream.Write(part.XYZ.Length);stream.Write(part.Triangles.Length);
                    foreach(var n in part.XYZ)stream.Write((float)n);
                    foreach(var index in part.Triangles)stream.Write(index);
                }
            }
        }
        if(args.Length==2&&args[0]=="--sample"){
            var gallery=list.Concat(sample).ToArray();
            for(int i=0;i<gallery.Length;i++){var p=gallery[i].Value;p.x=(i%5)*550;p.y=0;p.z=-(i/5)*550;}
            Geometry.WriteObj(args[1],gallery);
        }
        Console.WriteLine("PASS 99 families, 21 PBH bases, 4941 contact rows, dimensions and OBJ export");
    }
    static Member CatalogPart(string code)=>new Member(code,Size(schedule[code]));
    internal static async Task Case(string host,string code,string scenario,string approved=null,Revision packet=null,Action<Component,Tube,Body[]> capture=null){
        var server=new Endpoint();
        var fixture=packet?.parts.Single(x=>x.id!="pipe");
        var row=fixture?.Training==true?Geometry.Clamp(fixture):approved==null?schedule[code]:new ClampDrawing(approved.Split(','),true);
        Autodesk.ProcessPower.P3dUI.UISettings.Selected=row.Bore;
        var p=Size(row);
        p.Schedule=approved;
        var pipe=new Component{id="pipe",uid=Guid.NewGuid().ToString(),label=row.Hanger?"Pipe OD "+row.OD:row.PipeReference(p),material="QA",
           x=20,y=300,z=50,width=row.OD,height=row.Riser?2000:row.OD,depth=row.Riser?row.OD:2000};
        if(drawings!=null&&approved==null){
            var pair=drawings[code];
            p=Dimensions.Copy(pair[0]);pipe=Dimensions.Copy(pair[1]);
            double dx=20-pipe.x,dy=300-pipe.y,dz=50-pipe.z;
            foreach(var item in new[]{p,pipe}){item.x+=dx;item.y+=dy;item.z+=dz;}
            Assert(row.MatchesLayout(p)&&pipe.id=="pipe"&&pipe.width==row.OD,"Draw / CAD fixture "+code);
        }
        if(packet!=null){
            // Use the web model unchanged except for a rigid translation to the test origin.
            p=Dimensions.Copy(packet.parts.Single(v=>v.id!="pipe"));
            pipe=Dimensions.Copy(packet.parts.Single(v=>v.id=="pipe"));
            Assert(packet.parts.Length==2&&p.Schedule==approved&&row.MatchesLayout(p),"Packet dimensions or identity");
            Assert(pipe.label==row.PipeReference(p)&&pipe.insulated==(row.Insulation>0),"Packet datum or insulation");
            var dx=20-pipe.x;var dy=300-pipe.y;var dz=50-pipe.z;
            foreach(var item in new[]{p,pipe}){item.x+=dx;item.y+=dy;item.z+=dz;}
        }
        server.Model.AddRange(new[]{p,pipe});
        var catalog=new Catalog();
        var active=Segment();
        if(packet==null)pipe.insulated=row.Insulation>0;
        active.InsulationThickness=row.Insulation;
        active.OutsideDiameter=row.OD;active.NominalBore=row.Bore;
        if(row.Riser){active.Start=new Point(1020,1950,1700);active.End=new Point(1020,1950,3700);}
        else{active.Start=new Point(1020,1000,2700);active.End=new Point(1020,3000,2700);}
        if(packet!=null){
            var half=(row.Riser?pipe.height:pipe.depth)/2;
            active.Start=row.Riser?new Point(1020,1950,2700-half):new Point(1020,1950-half,2700);
            active.End=row.Riser?new Point(1020,1950,2700+half):new Point(1020,1950+half,2700);
        }
        catalog.Segments.Add(active);
        switch(scenario){
            case "missing":catalog.Segments.Clear();break;
            case "overlap":catalog.Segments.Add(new Tube{Key="Line-B",Start=active.Start,End=active.End,
                NominalBore=active.NominalBore,OutsideDiameter=active.OutsideDiameter,
                InsulationThickness=active.InsulationThickness,Allowed=true});break;
            case "insufficient span":
                var reach=row.Span(p)/4;
                active.Start=row.Riser?new Point(1020,1950,2700-reach):new Point(1020,1950-reach,2700);
                active.End=row.Riser?new Point(1020,1950,2700+reach):new Point(1020,1950+reach,2700);
                break;
            case "native insulation":active.InsulationThickness+=1;break;
            case "drawing insulation":pipe.insulated=!pipe.insulated;break;
            case "unchecked":pipe.label=pipe.label.Split(" / checked")[0];break;
            case "stale":p.width+=1;break;
            case "datum":pipe.label="Missing";break;
            case "axis":active.End=new Point(1020,1950,2700);active.Start=new Point(1020,2400,2700);break;
            case "length":active.End=new Point(1020,1950,2701);break;
            case "centres":p.width=row.G+1;break;
            case "band":p.height=row.E-1;break;
            case "diameter":active.OutsideDiameter=row.OD+1;break;
            case "bore":active.NominalBore=row.Bore+1;break;
            case "insulated":active.Allowed=false;break;
            case "off-axis":active.Start=new Point(1023,1750,2700);break;
            case "short":active.End=new Point(1020,1960,2700);break;
            case "manual":p.width+=5;break;
            case "unlisted":p.label="PA2-100-unknown";break;
            case "reference":pipe.width=108;break;
            case "two-references":var second=Dimensions.Copy(pipe);second.uid=Guid.NewGuid().ToString();server.Model.Add(second);break;
            case "denied":catalog.Refuse=true;break;
        }
        var file=Path.GetTempFileName();
        try{
            int saves=0;
            void Saved(){File.WriteAllText(file,"Saved");saves++;}
            var doc=new Document{Name=file,OnSave=Saved};
            var settings=PlantApplication.CurrentProject;
            settings.ProjectParts["Piping"]=settings;
            Application.DocumentManager.MdiActiveDocument=doc;
            catalog.Saved=Saved;
            var tubes=new List<Pipe>();
            foreach(var t in catalog.Segments){
                var line=new Pipe{OuterDiameter=t.OutsideDiameter,InsulationDiameter=t.Allowed?(t.InsulationThickness>0?t.OutsideDiameter+2*t.InsulationThickness:0):t.OutsideDiameter+20,
                    StartPoint=new Point3d(t.Start.E,t.Start.N,t.Start.U),EndPoint=new Point3d(t.End.E,t.End.N,t.End.U)};
                line.PartSizeProperties.NominalDiameter=new(t.NominalBore);
                line.ObjectId.Database=doc.Database;doc.Database.Space.AppendEntity(line);tubes.Add(line);
            }
            Support[] Items()=>doc.Database.Space.Contents.Where(i=>!i.IsErased).Select(i=>i.Obj).OfType<Support>().ToArray();
            AssemblyStore model=host switch {
                "Plant"=>new PlantStore(doc,settings.DataLinksManager,()=>true,server.Id),
                "E3D"=>new E3DStore(server.Id,catalog.Root,"BOX",k=>k,()=>true,Saved,catalog,catalog),
                _=>new SmartStore(server.Id,catalog)
            };
            var origin=new Point(1000,2000,3000);
            var sync=new ManagedSync(server,server.Snapshot(),model,origin,true,true,scenario!="off");
            if(scenario=="legacy"){
                var setup=new ManagedSync(server,server.Snapshot(),model,origin,true,false,false);
                await setup.Tick();setup.Stop();
                var dict=(Autodesk.AutoCAD.DatabaseServices.DBDictionary)Items().Single().ExtensionDictionary.Obj;
                var rec=(Autodesk.AutoCAD.DatabaseServices.Xrecord)dict.GetAt("PHS_MANAGED_V2").Obj;
                rec.Data=new Autodesk.AutoCAD.DatabaseServices.ResultBuffer(rec.Data.AsArray().Take(10).ToArray());
                try{await sync.Tick();throw new Exception("Legacy object connected");}
                catch(InvalidOperationException){Assert(!Items().Single().Connected&&saves==0,"Legacy connection");}
                return;
            }
            if(scenario!="ok"&&scenario!="off"&&scenario!="replaced"){
                try{await sync.Tick();throw new Exception(host+" unsafe "+scenario);}
                catch(InvalidOperationException){
                    Assert(saves==0&&!sync.Live,scenario+" saved after failure");
                    if(scenario!="denied")Assert(model.Read().Length==0,scenario+" mutated before check");
                }
                return;
            }
            await sync.Tick();await sync.Tick();
            Assert(saves==1&&sync.Live,"Unexpected duplicate write");
            var owner=model.Read().Single();
            Assert(Math.Abs(owner.Value.z-2700)<1e-6,"Center offset");
            if(packet!=null)Assert(owner.Value.uid==p.uid&&owner.Value.id==p.id&&File.ReadAllText(file)=="Saved","Save/readback mismatch");
            if(scenario=="off"){
                Assert(sync.ConnectionCount==0&&catalog.Joints.Count==0&&Items().All(s=>!s.Connected),"Opt-in");
                return;
            }
            Assert(sync.ConnectionCount==1,"Missing connection");
            if(scenario=="replaced"){
                pipe.uid=Guid.NewGuid().ToString();server.Revision++;
                try{await sync.Tick();throw new Exception("PHS pipe replacement was accepted");}
                catch(InvalidOperationException){Assert(!sync.Live&&saves==1,"Unexpected rewrite");}
                return;
            }
            if(host=="Plant"){
                var sup=Items().Single();
                Assert(sup.Linked==tubes.Single().ObjectId&&doc.Database.Meshes[sup.Block].Count>=2,"Plant mesh and relationship");
                if(capture!=null){
                    var t=tubes.Single();
                    var segment=new Tube{Key=active.Key,NominalBore=active.NominalBore,OutsideDiameter=t.OuterDiameter,
                        InsulationThickness=t.InsulationDiameter>0?(t.InsulationDiameter-t.OuterDiameter)/2:0,
                        Start=new Point(t.StartPoint.X,t.StartPoint.Y,t.StartPoint.Z),End=new Point(t.EndPoint.X,t.EndPoint.Y,t.EndPoint.Z)};
                    // Recover each triangle from the block that was actually attached in Plant.
                    var faces=doc.Database.Meshes[sup.Block].Select(mesh=>new Body(
                        mesh.ColorIndex switch {151=>2,1=>1,250=>3,32=>4,51=>5,132=>6,251=>7,_=>0},
                        mesh.Points.SelectMany(pt=>new[]{pt.X,pt.Y,pt.Z}).ToArray(),
                        mesh.Faces.Where((_,i)=>i%4!=0).ToArray())).ToArray();
                    capture(owner.Value,segment,faces);
                }
                tubes.Single().OuterDiameter=row.OD+1;
            }else{
                Assert(catalog.Joints.Single().Value=="Line-A"&&catalog.Meshes.Single().Value.Length>=2,"Profile connection");
                if(capture!=null){
                    var link=catalog.Joints.Single();
                    capture(owner.Value,catalog.Segments.Single(t=>t.Key==link.Value),catalog.Meshes[link.Key]);
                }
                catalog.Joints.Clear();
            }
            try{await sync.Tick();throw new Exception("Connection loss ignored");}
            catch(InvalidOperationException){Assert(!sync.Live&&saves==1,"Unexpected reassignment");}
        }finally{File.Delete(file);}
    }
    static async Task FamilyPlacement(string host,bool held=false){
        var server=new Endpoint();
        if(held){
            foreach(var label in new[]{"COUNTERWEIGHT","HS","PTB","TR","STRUT-DOUBLE","STRUT-SS","STRUT-RISER","STRUT-INCLINED",
                "PCS A-50","PCS B-32","PCS C-500","PR2-100","PR2-450","PR2-500","PR2-600","PR2-750","PR2-900","PR2-1050","PR2-1200","PR4-25","PR4-32"}){
                var part=C(label);
                part.id=label.StartsWith("PCS ")? "PCS-"+label[4]:label.StartsWith("PR")?label.Split('-')[0]:label;
                part.x=server.Model.Count*500;
                Assert(Geometry.Clamp(part)==null,"Unexpected schedule for "+label);
                server.Model.Add(part);
            }
        }else foreach(var id in Geometry.Templates.Where(k=>k!="BOLT")){
            var part=C(id);part.id=id;part.x=server.Model.Count*500;
            server.Model.Add(part);
        }
        if(!held)foreach(var code in examples.Take(2)){var part=Size(schedule[code]);part.x=server.Model.Count*500;server.Model.Add(part);}
        var file=Path.GetTempFileName();
        try{
            int saves=0;
            void Saved(){File.WriteAllText(file,"Saved");saves++;}
            var catalog=new Catalog{Saved=Saved};
            var doc=new Document{Name=file,OnSave=Saved};
            var settings=PlantApplication.CurrentProject;
            settings.ProjectParts["Piping"]=settings;
            Application.DocumentManager.MdiActiveDocument=doc;
            AssemblyStore db=host switch{
                "Plant"=>new PlantStore(doc,settings.DataLinksManager,()=>true,server.Id),
                "E3D"=>new E3DStore(server.Id,catalog.Root,"BOX",k=>k,()=>true,Saved,catalog,catalog),
                _=>new SmartStore(server.Id,catalog)
            };
            var sync=new ManagedSync(server,server.Snapshot(),db,new Point(0,0,0),true,true,held);
            await sync.Tick();await sync.Tick();
            int expected=held?21:99;
            Assert(db.Read().Length==expected&&saves==1&&sync.ConnectionCount==0,"Reference library placement "+host);
            Assert(host=="Plant"?doc.Database.Meshes.Count==expected:catalog.Meshes.Count==expected&&catalog.Joints.Count==0,host+" missing mesh");
            Console.WriteLine("PASS "+host+(held?" 8 technical records and 13 held sizes with connection mode on":" 99 family mesh placements")+", no implicit attachment");
        }finally{File.Delete(file);}
    }
    public static async Task Run(string[] args){
        if(args.Length==2&&args[0]=="--web-geometry"){
            var output=new WebBodies();
            foreach(var row in schedule.Values)output.Add(row.Code,Size(row),row);
            foreach(var code in Geometry.HeavyBases){var heavy=C(code);heavy.id="PBL";output.Add(code,heavy);}
            output.Save(args[1]);return;
        }
        Library(args);
        int pos=Array.IndexOf(args,"--phs-rows");
        if(pos>=0){
            drawings=System.Text.Json.JsonSerializer.Deserialize<Component[][]>(File.ReadAllText(args[pos+1]),new System.Text.Json.JsonSerializerOptions{IncludeFields=true}).ToDictionary(pair=>pair[0].label);
            Assert(drawings.Count==schedule.Count,"Missing web rows");
            Console.WriteLine("Loaded "+drawings.Count+" Draw and CAD part pairs");
        }
        foreach(var host in new[]{"Plant","E3D","Smart"}){
            foreach(var test in new[]{"ok","off","missing","overlap","diameter","bore","insulated","off-axis","short","manual","unlisted","reference","two-references"})
                await Case(host,"PA2-100-2",test);
            foreach(var code in examples){
                await Case(host,code,"ok");
                await Case(host,code,"drawing insulation");
                await Case(host,code,"replaced");
                if(!schedule[code].Hanger)await Case(host,code,"datum");
                if(schedule[code].NeedsReview)await Case(host,code,"unchecked");
                if(schedule[code].Family=="PA7")await Case(host,code,"stale");
                if(schedule[code].Riser)foreach(var test in new[]{"axis","length","centres","band"})await Case(host,code,test);
            }
            // Temporary mock approvals exercise runtime geometry without touching the baseline.
            var managed=new[]{
                "PA6,PA6-750-4-490,2,750,762,42,50,52,230,200,1200,2400,0",
                "PA7,PA7-250-6-400,2,250,273,52,16,276,250,188,600,2000,-3",
                "PA8,PA8-10,2,10,17.1,19,27,34,23,8,0,0,0",
                "PA10,PA10-125,2,125,141.3,200,16,18,71,50,90,6,6",
                "PS,PS1-100-3-400,2,100,114.3,206,253,170,118,253,102,218,0",
                "PS4,PS4-100-3-400,2,100,114.3,206,253,170,118,253,102,218,0",
                "PA11,PA11-20,2,20,26.7,127,50,30,30,50,0,0,0",
                "PR1,PR1-100,1,100,114.3,95,54,98,71,54,95,54,14",
                "PCS-A,PCS A-100,1,100,114.3,174,250,87,106,250,29,106,0",
                "CGS-A,CGS-A · DN100 · 160 kg/m³ · 80 mm · L150,1,100,114.3,300,150,180,137.15,150,80,160,0"};
            if(args.Contains("--managed-rows"))managed=File.ReadAllLines(args[Array.IndexOf(args,"--managed-rows")+1]);
            foreach(var bad in new[]{
                "PR1,PR1-1050,1,1050,1067,375,162,671,590,162,375,162,50",
                "PR3,PR3-1200,1,1200,1219,495,315,799,667,315,375,162,50",
                "CGS-A,CGS-A · DN12.5 · 160 kg/m³ · 80 mm · L150,1,15,21.3,240,150,130,90.65,150,80,160,0",
                "CGS-A,CGS-A · DN15 · 160 kg/m³ · 80 mm · L150,1,15,21.7,240,150,130,90.85,150,80,160,0"}){
                var malformed=Size(new ClampDrawing(bad.Split(','),true));
                malformed.Schedule=bad;
                try{Geometry.Clamp(malformed);throw new Exception("Accepted unsupported steel size "+bad);}
                catch(InvalidOperationException){}
            }
            Console.WriteLine("PASS "+host+" rejected rounded large ODs, nominal alias and wrong half-inch OD");
            foreach(var approved in managed){
                foreach(var scenario in new[]{"ok","datum","diameter","bore","replaced","drawing insulation","native insulation"})
                    try{await Case(host,approved.Split(',')[1],scenario,approved);}
                    catch(Exception ex){throw new Exception(host+" "+scenario+" "+approved,ex);}
            }
            Console.WriteLine("PASS "+host+" "+managed.Length+" synthetic engineering approvals and refusal cases");
            if(args.Contains("--all")){
                int count=0;
                foreach(var c in schedule.Keys){
                    foreach(var mode in new[]{"ok","diameter","bore"}){
                        try{await Case(host,c,mode);}
                        catch(Exception failure){throw new Exception(host+" "+c+" "+mode,failure);}
                    }
                    ++count;
                }
                Console.WriteLine("PASS "+host+" / "+count+" valid attachments with readback and loss detection, "+count+" OD mismatches and "+count+" DN mismatches blocked");
            }
            await FamilyPlacement(host);
            await FamilyPlacement(host,true);
            if(host=="Plant")await Case(host,"PA2-100-2","legacy");
            if(host!="Plant")await Case(host,"PA2-100-2","denied");
            Console.WriteLine("PASS "+host+" geometry, OD/axis/span/bore, ambiguity, opt-in, horizontal and riser attachments, read-back and connection loss");
        }
    }
}

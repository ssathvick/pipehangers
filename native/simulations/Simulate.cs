using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using PHS.PlantLink;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.ProcessPower.PnP3dObjects;
using Autodesk.ProcessPower.PlantInstance;

public record Vector(double X,double Y,double Z);
public record Property(string PropValue);
public class Element
{
    public string ObjectID=Guid.NewGuid().ToString();
    public Vector Position {get;set;}=new(0,0,0);
    public Dictionary<string,object> Fields=new();
    public double[] Metres;
    public List<Element> Children=new();
    public Element Parent;
    public string GetAsString(string key)=>key=="REFNO"?ObjectID:(string)Fields.GetValueOrDefault(key,"");
    public Vector GetPosition(string name)=>Position;
    public void SetAttribute(string name,object value){if(name=="POS")Position=(Vector)value;else Fields[name]=value;}
    public double GetDouble(string key)=>(double)Fields[key];
    public Element[] Members(string kind)=>Children.ToArray();
    public Element Create(int i,string type){
        if(type!="BOX")throw new Exception("Invalid shape");
        var child=new Element{Parent=this};Children.Add(child);return child;
    }
    public void Delete(){Parent.Children.Remove(this);}
    public Property GetPropertyValue(string schema,string field)=>new(GetAsString(schema+"/"+field));
    public void SetPropertyValue(string value,string schema,string field){Fields[schema+"/"+field]=value;}
}
public class Catalog:SimulatedProfile,ISmartCatalog
{
    public string ModelId{get;set;}="test-model";
    public bool Permit=true;
    public Action Saved;
    public Element Root=new();
    public IEnumerable Supports(string project)=>Root.Children.ToArray();
    public void Validate(object o,Component p){if(p!=null&&!Geometry.Available(p)&&p.id!="PA2"&&p.id!="PA3")throw new InvalidOperationException("No catalog profile");}
    public object PlaceSupport(Component p)=>Root.Create(0,"BOX");
    public double[] ReadSizeMetres(object o)=>((Element)o).Metres;
    public void SetSizeMetres(object o,double w,double h,double d){((Element)o).Metres=new[]{w,h,d};}
    public void DeleteSupport(object o)=>((Element)o).Delete();
    public bool CanCommit(string project)=>Permit;
    public void Commit(string text)=>Saved();
}
public class Endpoint:IChannel
{
    public readonly string Id=Guid.NewGuid().ToString();
    public int Revision=1;
    public List<Component> Model=new();
    public Action InFlight;
    public Revision Snapshot()=>new Revision{project=Id,revision=Revision,tag="QA",parts=Model.Select(Dimensions.Copy).ToArray()};
    public Task<Revision> Exchange(int revision,Edit edit){
        InFlight?.Invoke();InFlight=null;
        if(edit==null)return Task.FromResult(revision==Revision?new Revision{revision=Revision}:Snapshot());
        if(revision!=Revision)throw new InvalidOperationException("Conflict");
        foreach(var op in edit.ops){
            var existing=Model.Single(p=>p.uid==op.uid);
            if(op.action=="remove")Model.Remove(existing);
            else if(op.action=="copy")Model.Add(op.part);
            else Model[Model.IndexOf(existing)]=op.part;
        }
        return Task.FromResult(new Revision{revision=++Revision,saved=true});
    }
}
#if !PHS_BROWSER
public class Simulate
{
    static void Check(bool condition,string message){if(!condition)throw new Exception(message);}
    static Component Part()=>new Component{uid=Guid.NewGuid().ToString(),id="VS",label="QA-Support",material="QA",width=200,height=95,depth=50,x=12,y=-22,z=35};
    static async Task Reject(ManagedSync run){
        try{await run.Tick();}catch(InvalidOperationException){Check(!run.Live,"Failure did not stop");return;}
        throw new Exception("Unsafe operation accepted");
    }
    static async Task Run(string name,bool worker=false,double insulation=0,int dn=100,double od=114.3){
        var service=new Endpoint();
        var p=Part();
        var pipe=Part();pipe.id="pipe";
        service.Model.AddRange(new[]{p,pipe});
        var root=new Element();
        var catalog=new Catalog{Root=root};
        var foreign=root.Create(0,"BOX");
        var origin=new Point(1000,2000,3000);
        var opt=new JsonSerializerOptions{IncludeFields=true};
        string file=Path.GetTempFileName();
        try{
            bool fail=false;
            int saves=0;
            IAssemblyStore db=null;
            void Save(){
                if(fail)throw new InvalidOperationException("Injected save failure");
                var buffer=db.Read().Select(m=>m.Value).ToArray();
                File.WriteAllText(file,JsonSerializer.Serialize(buffer,opt));
                ++saves;
            }
            var doc=new Document{Name=file,OnSave=Save};
            var other=new Support();
            doc.Database.Space.AppendEntity(other);
            var project=PlantApplication.CurrentProject;
            project.ProjectParts["Piping"]=project;
            Application.DocumentManager.MdiActiveDocument=doc;
            catalog.Saved=Save;
            var wire=worker?new Wire():null;
            Revision initial=worker?await wire.Exchange(0,null):null;
            var token=worker?initial.project:service.Id;
            if(worker){
                // Independent model centerline of the test pipe, origin (1000,2000,3000).
                Autodesk.ProcessPower.P3dUI.UISettings.Selected=dn;
                catalog.Segments.Add(new Tube{Key="Test-"+dn,NominalBore=dn,OutsideDiameter=od,InsulationThickness=insulation,Allowed=true,
                    Start=new Point(1000,1700,1800),End=new Point(1000,2300,1800)});
                var demoPipe=new Pipe{OuterDiameter=od,InsulationDiameter=insulation==0?0:od+2*insulation,StartPoint=new(1000,1700,1800),EndPoint=new(1000,2300,1800)};
                demoPipe.ObjectId.Database=doc.Database;doc.Database.Space.AppendEntity(demoPipe);
            }
            IAssemblyStore Open()=>name switch{
                "Plant"=>new PlantStore(doc,project.DataLinksManager,()=>true,token),
                "E3D"=>new E3DStore(token,root,"BOX",key=>key,()=>true,Save,catalog,catalog),
                _=>new SmartStore(token,catalog)
            };
            db=Open();
            Support Native()=>doc.Database.Space.Contents.Where(i=>!i.IsErased&&i.Obj!=other).Select(i=>(Support)i.Obj).First();
            Element Child()=>root.Children.First(c=>c!=foreign);
            ManagedSync Start(bool erase=true,bool save=true)=>new ManagedSync(service,service.Snapshot(),db,origin,erase,save);
            void Reopen(int count){
                // Re-open the saved simulation snapshot, then rediscover managed objects with a fresh adapter.
                var restored=JsonSerializer.Deserialize<Component[]>(File.ReadAllText(file),opt);
                db=Open();
                var members=db.Read();
                Check(restored.Length==count&&members.Length==count&&restored.All(a=>members.Any(b=>Dimensions.Same(a,b.Value))),"Reopen");
            }
            if(worker){
                await wire.Exercise(db,initial);
                Reopen(2);
                Check(saves==6,"Expected one save per managed revision");
                return;
            }
            var sync=Start();
            await sync.Tick();Reopen(1);
            var first=db.Read().Single().Value;
            Check(first.x==1012&&first.y==1965&&first.z==3022,"Axes");
            if(name=="Plant"){
                var shape=doc.Database.Meshes[Native().Block];
                Check(shape.Count>5&&shape.Sum(x=>x.Faces.Length)>15000,"Plant detail");
                var pts=shape.SelectMany(s=>s.Points).ToArray();
                Check(Dimensions.Close(pts.Max(t=>t.X)-pts.Min(t=>t.X),200)&&Dimensions.Close(pts.Max(t=>t.Z)-pts.Min(t=>t.Z),95),"Mesh dimensions");
            }
            if(name=="Smart")Check(Child().Metres.SequenceEqual(new[]{.2,.095,.05}),"Smart metres");
            if(name=="E3D")Check(Child().GetDouble("ZLEN")==95&&Child().GetDouble("YLEN")==50,"E3D lengths");
            await sync.Tick();Check(saves==1,"Unnecessary save");
            sync.Stop();sync=Start();await sync.Tick();Check(saves==1,"Rebind duplicated an object");
            var extra=Part();extra.x=412;service.Model.Add(extra);p.width=307;service.Revision++;
            await sync.Tick();Reopen(2);
            Check(db.Read().Single(m=>m.Value.uid==p.uid).Value.width==307,"Cloud resize");
            service.Model.Remove(extra);service.Revision++;
            await sync.Tick();Reopen(1);
            await sync.Tick(sync.Panel("copy",p.uid));Reopen(2);
            string copy=service.Model.Last().uid;
            await sync.Tick(sync.Panel("update",copy,440,250,130));Reopen(2);
            Check(service.Model.Last().width==440,"Panel resize");
            await sync.Tick(sync.Panel("remove",copy));Reopen(1);
            Check(service.Model.Count==2&&service.Model.Contains(pipe),"Unmanaged cloud item");
            if(name=="E3D")Child().SetAttribute("XLEN",366d);
            else if(name=="Smart")Child().Metres[0]=.366;
            else Native().Position=new Autodesk.AutoCAD.Geometry.Point3d(1060,1965,3022);
            await sync.Tick();Reopen(1);
            Check(name=="Plant"?service.Model.First().x==60:service.Model.First().width==366,"Host to cloud");
            // With native auto-save off, changes stay in the open model.
            int manualCount=saves;
            sync.Stop();sync=Start(true,false);await sync.Tick();
            service.Model.First().depth=72;service.Revision++;
            await sync.Tick();Check(saves==manualCount&&db.Read().Single().Value.depth==72,"Manual save setting");
            service.Model.First().depth=50;service.Revision++;
            await sync.Tick();
            if(name=="Smart"){
                catalog.Permit=false;
                try{await db.Save(db.Read(),()=>true);throw new Exception("Unsafe Smart commit");}
                catch(InvalidOperationException){Check(saves==manualCount,"Unexpected Smart commit");}
                catalog.Permit=true;
            }
            int before=saves;
            sync.Stop();sync=Start(false);await sync.Tick();
            var original=service.Model[0];service.Model.Remove(original);service.Revision++;
            await Reject(sync);Check(db.Read().Length==1&&saves==before,"Disabled deletion");
            service.Model.Insert(0,original);service.Revision++;
            sync=Start();await sync.Tick();
            service.Model[0].height=311;service.Revision++;fail=true;
            await Reject(sync);Check(saves==before,"Failed save reported success");
            Check(JsonSerializer.Deserialize<Component[]>(File.ReadAllText(file),opt).Single().height==95,"Failed save replaced prior file");
            fail=false;sync=Start();await sync.Tick();
            if(name=="Plant"){
                Native().Connected=true;
                service.Model[0].width++;service.Revision++;
                await Reject(sync);Check(saves==before,"Connected Plant mutation");
                Native().Connected=false;service.Model[0].width--;service.Revision++;
                sync=Start();await sync.Tick();
                Native().Erase();await sync.Tick();Reopen(0);
                Check(service.Model.Count==1&&service.Model.Single().id=="pipe","Proven native erase");
            }else{
                service.InFlight=()=>Child().Position=new Vector(100,100,100);
                service.Model[0].height++;service.Revision++;
                await Reject(sync);Check(Child().Position.X==100,"In-flight overwrite");
                service.Model[0].height--;
                Child().Position=name=="Smart"?new Vector(1.012,1.965,3.022):new Vector(1012,1965,3022);
                sync=Start();await sync.Tick();Child().Delete();
                await Reject(sync);Check(service.Model.Count==2,"Unverified delete propagated");
            }
            Check(root.Children.Contains(foreign)&&!other.ObjectId.IsErased,"Unowned object removed");
            Console.WriteLine("PASS "+name+" / create, resize, copy, remove, native edit, save, reload, rebind, protected objects, save failure and safety stops");
        }finally{File.Delete(file);}
    }
    public static async Task Main(string[] args){
        Console.InputEncoding=new System.Text.UTF8Encoding(false);
        Console.OutputEncoding=new System.Text.UTF8Encoding(false);
        if(args.Length==2&&args[0]=="--assembly"){
            foreach(var command in File.ReadLines(args[1])) Console.WriteLine(await RunWorkspace.Handle(command));
            return;
        }
        if(args.Length==2&&args[0]=="--size-audit"){await DemoExercise.Audit(args[1]);return;}
        if(args.Length==2&&args[0]=="--demo"){await DemoExercise.Run(args[1]);return;}
        if(args.Length>=2&&args[0]=="--worker"){await Run(args[1],true,args.Length>=3?double.Parse(args[2],System.Globalization.CultureInfo.InvariantCulture):0,
            args.Length>=4?int.Parse(args[3]):100,args.Length>=5?double.Parse(args[4],System.Globalization.CultureInfo.InvariantCulture):114.3);return;}
        foreach(var name in new[]{"Plant","E3D","Smart"})await Run(name);
        await ConnectionsTest.Run(args);
        try{new SmartStore("test",null);throw new Exception("Missing catalog accepted");}catch(InvalidOperationException){}
        Console.WriteLine("PASS missing Smart 3D catalog blocked");
    }
}
#endif

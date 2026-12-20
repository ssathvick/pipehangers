using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.Geometry;
using Autodesk.AutoCAD.Runtime;
using Autodesk.ProcessPower.PnP3dObjects;
using Autodesk.ProcessPower.PnP3dDataLinks;
using Autodesk.ProcessPower.PnP3dPipeSupport;
using Autodesk.ProcessPower.PartsRepository;
using Autodesk.ProcessPower.DataLinks;
using Autodesk.ProcessPower.P3dUI;
using Autodesk.ProcessPower.ACPUtils;
using App=Autodesk.AutoCAD.ApplicationServices.Application;
using Plant=Autodesk.ProcessPower.PlantInstance.PlantApplication;

namespace PHS.PlantLink
{
    // Custom supports use reference meshes or a coordination envelope.
    // Only new, explicitly enabled associations may call the Plant support API.
    sealed partial class PlantStore : AssemblyStore
    {
        readonly Document doc;
        readonly DataLinksManager manager;
        readonly string project,path;
#if PHS_BROWSER || PHS_SIMULATION
        string nominal;
#else
        readonly string nominal;
#endif
        readonly Func<bool> idle;
        readonly Dictionary<string,ObjectId> seen=new Dictionary<string,ObjectId>();
        public override bool SupportsPipeConnections=>true;
        public override string Destination=>path+" / Plant nominal size "+nominal;
        public PlantStore(Document document,DataLinksManager data,Func<bool> ready,string token) {
            doc=document;manager=data;project=token;idle=ready;
            path=doc.Name;nominal=new UISettings().CurrentSize;
            Guard();
        }
        void Guard() {
            if(doc!=App.DocumentManager.MdiActiveDocument||doc.Name!=path||!Path.IsPathFullyQualified(path)||
               !File.Exists(path)||doc.IsReadOnly||doc.Database.Insunits!=UnitsValue.Millimeters||!doc.Database.TileMode||
               Plant.CurrentProject.ProjectParts["Piping"].DataLinksManager!=manager||
               String.IsNullOrWhiteSpace(nominal)||new UISettings().CurrentSize!=nominal)
                throw new InvalidOperationException("Open the original saved metric Plant DWG and restore its nominal size.");
        }
        protected override IHostBatch Open(bool write){
            Guard();
            if(!idle())throw new InvalidOperationException("Wait for Plant to finish the active command.");
            return new Batch(this);
        }
        public override bool ProvenErase(Member previous) {
            Guard();
            return seen.TryGetValue(previous.Key,out var id)&&id.IsValid&&id.Database==doc.Database&&id.IsErased;
        }
        public override async Task Save(Member[] expected,Func<bool> active){
            Guard();
            System.Exception failure=null;
            bool complete=false;
            await App.DocumentManager.ExecuteInCommandContextAsync(_=>{
                try {
                    Guard();
                    if(!active())throw new InvalidOperationException("Sync was stopped before QSAVE.");
                    using(var b=new Batch(this))Dimensions.RequireSame(expected,b.Scan());
                    var db=doc.Database;
                    void Saved(object sender,DatabaseIOEventArgs e){complete=true;}
                    db.SaveComplete+=Saved;
                    try{doc.Editor.Command("_.QSAVE");}finally{db.SaveComplete-=Saved;}
                    Guard();
                    if(!complete||new FileInfo(path).Length==0)throw new IOException("Plant did not confirm QSAVE.");
                }catch(System.Exception ex){failure=ex;}
                return Task.CompletedTask;
            },null);
            if(failure!=null)throw failure;
            if(!complete)throw new IOException("Drawing save was deferred.");
        }
        sealed partial class Batch : IHostBatch,IPipeBatch
        {
            const string Marker="PHS_MANAGED_V2";
            readonly PlantStore store;
            readonly Database db;
            readonly DocumentLock gate;
            readonly Transaction tx;
            readonly Dictionary<string,ObjectId> ids=new Dictionary<string,ObjectId>();
            public Batch(PlantStore source){
                store=source;db=source.doc.Database;
                gate=source.doc.LockDocument();
                try{tx=db.TransactionManager.StartTransaction();}catch{gate.Dispose();throw;}
            }
            public Member[] Scan(){
                ids.Clear();detailed.Clear();
                var list=new List<Member>();
                var space=(BlockTableRecord)tx.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(db),OpenMode.ForRead);
                foreach(ObjectId id in space){
                    if(id.IsErased||!id.ObjectClass.IsDerivedFrom(RXObject.GetClass(typeof(Support))))continue;
                    var s=(Support)tx.GetObject(id,OpenMode.ForRead);
                    if(s.ExtensionDictionary.IsNull)continue;
                    var dict=(DBDictionary)tx.GetObject(s.ExtensionDictionary,OpenMode.ForRead);
                    if(!dict.Contains(Marker))continue;
                    var rec=(Xrecord)tx.GetObject(dict.GetAt(Marker),OpenMode.ForRead);
                    using var raw=rec.Data;
                    var v=raw.AsArray();
                    if((string)v[0].Value!=store.project)continue;
                    if((v.Length!=10&&v.Length!=11)||(string)v[1].Value!=id.Handle.ToString()||
                        store.manager.FindAcPpRowId(id)!=(int)v[2].Value||(int)v[2].Value<=0)
                        throw new InvalidOperationException("Duplicate or disconnected Plant support marker.");
                    var p=s.Position;
                    var item=new Component{uid=(string)v[3].Value,id=(string)v[4].Value,
                        label=(string)v[5].Value,material=(string)v[6].Value,
                        width=(double)v[7].Value,height=(double)v[8].Value,depth=(double)v[9].Value,
                        x=p.X,y=p.Y,z=p.Z};
                    var key=id.Handle.ToString()+"/"+v[2].Value;
                    if(v.Length==11&&(string)v[10].Value=="PHS3D")detailed.Add(key);
                    ids.Add(key,id);store.seen[key]=id;
                    list.Add(new Member(key,item));
                }
                return list.ToArray();
            }
            readonly HashSet<string> detailed=new HashSet<string>();
            readonly Dictionary<string,ObjectId> pipes=new Dictionary<string,ObjectId>();
            public IEnumerable<Tube> Tubes(){
                pipes.Clear();
                var space=(BlockTableRecord)tx.GetObject(SymbolUtilityServices.GetBlockModelSpaceId(db),OpenMode.ForRead);
                foreach(ObjectId id in space){
                    if(id.IsErased||!id.ObjectClass.IsDerivedFrom(RXObject.GetClass(typeof(Pipe))))continue;
                    var pipe=(Pipe)tx.GetObject(id,OpenMode.ForRead);
                    var a=pipe.StartPoint;var b=pipe.EndPoint;
                    var size=pipe.PartSizeProperties.NominalDiameter;
                    var row=store.manager.FindAcPpRowId(id);
                    var key=id.Handle.ToString()+"/"+row;
                    pipes.Add(key,id);
                    var allowed=row>0&&(pipe.InsulationDiameter==0||pipe.InsulationDiameter>=pipe.OuterDiameter)&&
                        !size.IsNull&&size.Value==Math.Truncate((double)size.Value)&&String.Equals(size.Units,"mm",StringComparison.OrdinalIgnoreCase)&&
                        size.Equals(NominalDiameter.FromDisplayString(null,store.nominal));
                    yield return new Tube{Start=new Point(a.X,a.Y,a.Z),End=new Point(b.X,b.Y,b.Z),
                        Key=key,NominalBore=(int)size.Value,OutsideDiameter=pipe.OuterDiameter,
                        InsulationThickness=Math.Max(0,(pipe.InsulationDiameter-pipe.OuterDiameter)/2),Allowed=allowed};
                }
            }
            public string Attached(Member member){
                var id=ids[member.Key];
                var support=(Support)tx.GetObject(id,OpenMode.ForRead);
                var manager=new ConnectionManager();
                var peers=new HashSet<string>();
                foreach(Autodesk.ProcessPower.PnP3dObjects.Port port in support.GetPorts(PortType.All)){
                    var endpoint=new Pair{ObjectId=id,Port=port};
                    if(!manager.IsConnected(endpoint))continue;
                    var peer=manager.GetConnectedPairAt(endpoint).ObjectId;
                    peers.Add(peer.Handle.ToString()+"/"+store.manager.FindAcPpRowId(peer));
                }
                if(peers.Count>1)throw new InvalidOperationException("Multiple Plant connections require review.");
                return peers.SingleOrDefault();
            }
            public void Connect(Member item,Contact target){
                if(!detailed.Contains(item.Key))throw new InvalidOperationException("Old support envelope. Create a new detailed model first.");
                var id=ids[item.Key];
                var pipe=pipes[target.NativePipe];
                var support=(Support)tx.GetObject(id,OpenMode.ForWrite);
                if(!support.PartSizeProperties.NominalDiameter.Equals(((Pipe)tx.GetObject(pipe,OpenMode.ForRead)).PartSizeProperties.NominalDiameter))
                    throw new InvalidOperationException("Support nominal diameter does not match Plant pipe.");
                SupportHelper.ConnectSupport(id,pipe);
            }
            public void Check(Member previous,Component wanted){
                if(previous==null)return;
                var id=ids[previous.Key];
                var support=(Support)tx.GetObject(id,OpenMode.ForWrite);
                if(SupportHelper.FindAttachedGraphics(id)?.Length>0)
                    throw new InvalidOperationException("Detach extra graphics before editing a managed support.");
                var cm=new ConnectionManager();
                foreach(Autodesk.ProcessPower.PnP3dObjects.Port port in support.GetPorts(PortType.All))
                    if(cm.IsConnected(new Pair{ObjectId=id,Port=port}))
                        throw new InvalidOperationException("Refusing to change a connected support.");
            }
            void Stamp(Support s,Component p,bool hasDetail){
                int row=store.manager.FindAcPpRowId(s.ObjectId);
                if(row<=0)throw new InvalidOperationException("Plant did not assign a data row.");
                if(s.ExtensionDictionary.IsNull)s.CreateExtensionDictionary();
                var dict=(DBDictionary)tx.GetObject(s.ExtensionDictionary,OpenMode.ForWrite);
                Xrecord r;
                if(dict.Contains(Marker))r=(Xrecord)tx.GetObject(dict.GetAt(Marker),OpenMode.ForWrite);
                else{r=new Xrecord();dict.SetAt(Marker,r);tx.AddNewlyCreatedDBObject(r,true);}
                TypedValue Text(string x)=>new TypedValue((int)DxfCode.Text,x);
                TypedValue Size(double n)=>new TypedValue((int)DxfCode.Real,n);
                using var values=new ResultBuffer(Text(store.project),Text(s.Handle.ToString()),new TypedValue((int)DxfCode.Int32,row),
                    Text(p.uid),Text(p.id),Text(p.label),Text(p.material),Size(p.width),Size(p.height),Size(p.depth),Text(hasDetail?"PHS3D":"Envelope"));
                r.Data=values;
            }
            public void Create(Component p){
                var blocks=(BlockTable)tx.GetObject(db.BlockTableId,OpenMode.ForWrite);
                var name="PHS_ENV_"+Guid.NewGuid().ToString("N");
                var block=new BlockTableRecord{Name=name};
                blocks.Add(block);tx.AddNewlyCreatedDBObject(block,true);
                var bodies=Geometry.Build(p);
                if(bodies.Length==0){
                    var box=new Solid3d();
                    box.CreateBox(p.width,p.depth,p.height);
                    block.AppendEntity(box);tx.AddNewlyCreatedDBObject(box,true);
                }
                foreach(var body in bodies){
                    using var points=new Point3dCollection();
                    var faces=new Int32Collection();
                    for(int i=0;i<body.XYZ.Length;i+=3)
                        points.Add(new Point3d(body.XYZ[i],body.XYZ[i+1],body.XYZ[i+2]));
                    for(int i=0;i<body.Triangles.Length;i+=3){
                        faces.Add(3);faces.Add(body.Triangles[i]);faces.Add(body.Triangles[i+1]);faces.Add(body.Triangles[i+2]);
                    }
                    var mesh=new SubDMesh();
                    mesh.SetSubDMesh(points,faces,0);
                    mesh.ColorIndex=body.Finish==1?1:body.Finish==2?151:8;
                    if((p.Training||p.DemoFamily)&&body.Finish>=3&&body.Finish<=7)
                        mesh.ColorIndex=new[]{250,32,51,132,251}[body.Finish-3];
                    block.AppendEntity(mesh);tx.AddNewlyCreatedDBObject(mesh,true);
                }
                var info=new SupportInfo{Type=SupportType.eCustom};
                info.InitParameterList(NominalDiameter.FromDisplayString(null,store.nominal));
                PartSizeProperties data;
                using var s=SupportHelper.CreateSupportEntity(info,db,name,null,out data);
                if(s==null||data==null)throw new InvalidOperationException("Custom support creation failed.");
                s.Position=new Point3d(p.x,p.y,p.z);
                using(var add=new PipingObjectAdder(DataLinksManager3d.Get3dManager(store.manager),db)){
                    add.Add(data,s);tx.AddNewlyCreatedDBObject(s,true);
                }
                Stamp(s,p,bodies.Length!=0);
            }
            public void Change(Member old,Component p){
                if(!Dimensions.SameSize(old.Value,p)||old.Value.label!=p.label&&(Geometry.FixedBody(old.Value)||Geometry.FixedBody(p))){
                    // Custom block geometry has no parametric dimensions. Replace only
                    // a preflighted free support. The occurrence UID survives the resize.
                    Create(p);Remove(old);return;
                }
                var s=(Support)tx.GetObject(ids[old.Key],OpenMode.ForWrite);
                s.Position=new Point3d(p.x,p.y,p.z);Stamp(s,p,detailed.Contains(old.Key));
            }
            public void Remove(Member previous){tx.GetObject(ids[previous.Key],OpenMode.ForWrite).Erase();}
            public void Complete(){tx.Commit();}
            public void Dispose(){try{tx.Dispose();}finally{gate.Dispose();}}
        }
    }
}

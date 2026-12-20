using System;
using System.Linq;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using Autodesk.AutoCAD.Geometry;
using Autodesk.AutoCAD.Runtime;
using Autodesk.ProcessPower.PnP3dObjects;
using Autodesk.ProcessPower.DataLinks;
using App = Autodesk.AutoCAD.ApplicationServices.Application;
using Plant = Autodesk.ProcessPower.PlantInstance.PlantApplication;

[assembly: CommandClass(typeof(PHS.PlantLink.Commands))]
namespace PHS.PlantLink
{
    public sealed class Commands
    {
        static LinkWindow window;
        [CommandMethod("PHSPLANT",CommandFlags.Session|CommandFlags.UsePickSet)]
        public void Open() {
            if(window!=null&&!window.IsDisposed){window.Activate();return;}
            var doc=App.DocumentManager.MdiActiveDocument;
            if(doc==null)return;
            try {
                DataLinksManager manager=Plant.CurrentProject.ProjectParts["Piping"].DataLinksManager;
                bool Ready()=>App.DocumentManager.MdiActiveDocument==doc&&doc.Editor.IsQuiescent&&
                    doc.Database.Insunits==UnitsValue.Millimeters&&doc.Database.TileMode&&
                    Plant.CurrentProject.ProjectParts["Piping"].DataLinksManager==manager;
                window=new LinkWindow("AutoCAD Plant 3D 2026","Metric model space, WCS in mm.",
                    _=>new PlantTarget(doc,manager,Ready),Ready,true,project=>new PlantStore(doc,manager,Ready,project));
                DocumentCollectionEventHandler onClose=(sender,e)=>{if(e.Document==doc)window?.Close();};
                App.DocumentManager.DocumentToBeDestroyed+=onClose;
                window.FormClosed+=(sender,e)=>{App.DocumentManager.DocumentToBeDestroyed-=onClose;window=null;};
                App.ShowModelessDialog(window);
            } catch(System.Exception e) {doc.Editor.WriteMessage("\nOpen a Plant piping project. "+e.Message);}
        }
    }

    sealed class PlantTarget : ITarget
    {
        // Metadata belongs to this application, never the engineering specification.
        const string Record="PHS_PLANT_V1";
        readonly Document doc;
        readonly DataLinksManager manager;
        readonly ObjectId id;
        readonly int row;
        readonly Func<bool> ready;
        public string Key { get; }
        public PlantTarget(Document document,DataLinksManager dlm,Func<bool> canWrite) {
            doc=document;manager=dlm;ready=canWrite;
            using(doc.LockDocument()) {
                var pick=doc.Editor.SelectImplied();
                if(pick.Status!=PromptStatus.OK||pick.Value.Count!=1)
                    throw new InvalidOperationException("Select one native Plant support in model space.");
                id=pick.Value.GetObjectIds().Single();
                row=manager.FindAcPpRowId(id);
                if(row<=0)throw new InvalidOperationException("Support has no Plant data link.");
                Key="Support "+id.Handle+" / PnP "+row;
            }
        }
        public Point Read()=>Access(null,null);
        public void Write(Point expected,Point desired)=>Access(expected,desired);
        Point Access(Point expected,Point desired) {
            if(!ready()||id.IsNull||!id.IsValid||id.IsErased||id.Database!=doc.Database)
                throw new InvalidOperationException("Check the original Plant document, support and drawing units.");
            using(doc.LockDocument())
            using(var tr=doc.Database.TransactionManager.StartTransaction()) {
                var support=tr.GetObject(id,OpenMode.ForRead) as Support;
                if(support==null||support.OwnerId!=SymbolUtilityServices.GetBlockModelSpaceId(doc.Database)||
                   manager.FindAcPpRowId(id)!=row)
                    throw new InvalidOperationException("A data-linked Plant support in model space is required.");
                var p=support.Position;
                string mark="",grade="";
                DBDictionary dict=null;
                Xrecord data=null;
                if(!support.ExtensionDictionary.IsNull) {
                    dict=(DBDictionary)tr.GetObject(support.ExtensionDictionary,OpenMode.ForRead);
                    if(dict.Contains(Record)) {
                        data=(Xrecord)tr.GetObject(dict.GetAt(Record),OpenMode.ForRead);
                        using(var buf=data.Data) {
                            var values=buf.AsArray();
                            if(values.Length!=2||values.Any(v=>v.TypeCode!=(int)DxfCode.Text))
                                throw new InvalidOperationException("Unexpected PHS extension record.");
                            mark=(string)values[0].Value; grade=(string)values[1].Value;
                        }
                    }
                }
                var actual=new Point(p.X,p.Y,p.Z,mark,grade);
                if(desired!=null) {
                    if(!actual.Same(expected))throw new InvalidOperationException("Plant support changed during sync.");
                    tr.GetObject(id,OpenMode.ForWrite);
                    if(!actual.Near(desired))support.Position=new Point3d(desired.E,desired.N,desired.U);
                    if(desired.Mark!=mark||desired.Grade!=grade) {
                        if(dict==null) {
                            support.CreateExtensionDictionary();
                            dict=(DBDictionary)tr.GetObject(support.ExtensionDictionary,OpenMode.ForWrite);
                        }
                        if(data==null) {
                            tr.GetObject(support.ExtensionDictionary,OpenMode.ForWrite);
                            data=new Xrecord();
                            dict.SetAt(Record,data);
                            tr.AddNewlyCreatedDBObject(data,true);
                        } else tr.GetObject(data.ObjectId,OpenMode.ForWrite);
                        using(var buf=new ResultBuffer(new TypedValue((int)DxfCode.Text,desired.Mark),
                                                       new TypedValue((int)DxfCode.Text,desired.Grade)))
                            data.Data=buf;
                    }
                    if(!new Point(support.Position.X,support.Position.Y,support.Position.Z).Near(desired))
                        throw new InvalidOperationException("Constrained Plant support. Movement rolled back.");
                }
                tr.Commit();
                return actual;
            }
        }
    }
}

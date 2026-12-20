// Test-only in-memory API contracts. This directory is excluded from both plug-in builds.
// The actual PlantStore source is compiled against these minimal stand-ins for this test.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.ProcessPower.PnP3dObjects;
using Autodesk.ProcessPower.DataLinks;

namespace Autodesk.AutoCAD.Geometry { public record Point3d(double X,double Y,double Z); public class Point3dCollection:List<Point3d>,IDisposable{public void Dispose(){}} public class Int32Collection:List<int>{} }
namespace Autodesk.AutoCAD.Runtime {public class RXObject{public static Type GetClass(Type type)=>type;}}
namespace Autodesk.AutoCAD.ApplicationServices
{
    public class DocumentLock:IDisposable{public void Dispose(){}}
    public class Document{
        public Database Database=new Database();
        public string Name;
        public bool IsReadOnly{get;set;}
        public DocumentLock LockDocument()=>new DocumentLock();
        public Document Editor=>this;
        public Action OnSave;
        public void Command(string name){
            if(name!="_.QSAVE")throw new InvalidOperationException();
            OnSave();Database.Saved();
        }
    }
    public class Application{
        public static Application DocumentManager=new Application();
        public Document MdiActiveDocument;
        public Task ExecuteInCommandContextAsync(Func<object,Task> run,object context)=>run(context);
    }
}
namespace Autodesk.AutoCAD.DatabaseServices
{
    public enum OpenMode{ForRead,ForWrite}
    public enum UnitsValue{Millimeters}
    public enum DxfCode{Text,Real,Int32}
    public class DatabaseIOEventArgs:EventArgs{}
    public class Database{
        public UnitsValue Insunits=>UnitsValue.Millimeters;
        public bool TileMode=>true;
        public Database TransactionManager=>this;
        public BlockTableRecord Space=new BlockTableRecord();
        public ObjectId BlockTableId=new BlockTable().ObjectId;
        public event EventHandler<DatabaseIOEventArgs> SaveComplete;
        public void Saved()=>SaveComplete?.Invoke(this,new DatabaseIOEventArgs());
        public Transaction StartTransaction()=>new Transaction();
        public Dictionary<string,Solid3d> Blocks=new(); public Dictionary<string,List<SubDMesh>> Meshes=new();
    }
    public class Transaction:IDisposable{
        public DBObject GetObject(ObjectId id,OpenMode mode)=>id.Obj;
        public void Commit(){}
        public void Dispose(){}
        public void AddNewlyCreatedDBObject(DBObject o,bool add){}
    }
    public static class SymbolUtilityServices{public static ObjectId GetBlockModelSpaceId(Database db)=>db.Space.ObjectId;}
    public class ObjectId{
        public DBObject Obj;
        public bool IsErased;
        public Database Database;
        public bool IsValid=>Obj!=null;
        public bool IsNull=>Obj==null;
        public ObjectId ObjectClass=>this;
        public bool IsDerivedFrom(Type type)=>type.IsAssignableFrom(Obj.GetType());
        public int Handle=>Obj.Handle;
    }
    public class DBObject:IDisposable{
        static int next;
        public int Handle=++next;
        public ObjectId ObjectId;
        public DBObject(){ObjectId=new ObjectId{Obj=this};}
        public void Erase(){ObjectId.IsErased=true;}
        public void Dispose(){}
    }
    public class BlockTable:DBObject{
        public void Add(BlockTableRecord r){}
    }
    public class BlockTableRecord:DBObject,IEnumerable<ObjectId>{
        public string Name;
        public List<ObjectId> Contents=new();
        public void AppendEntity(DBObject entity){
            Contents.Add(entity.ObjectId);
            if(entity is SubDMesh mesh){
                var shapes=Autodesk.AutoCAD.ApplicationServices.Application.DocumentManager.MdiActiveDocument.Database.Meshes;
                if(!shapes.ContainsKey(Name))shapes[Name]=new List<SubDMesh>();
                shapes[Name].Add(mesh);
            }
            if(entity is Solid3d box) Autodesk.AutoCAD.ApplicationServices.Application.DocumentManager.MdiActiveDocument.Database.Blocks[Name]=box;
        }
        public IEnumerator<ObjectId> GetEnumerator()=>Contents.GetEnumerator();
        IEnumerator IEnumerable.GetEnumerator()=>GetEnumerator();
    }
    public class SubDMesh:DBObject{
        public int ColorIndex;
        public AutoCAD.Geometry.Point3d[] Points;
        public int[] Faces;
        public void SetSubDMesh(AutoCAD.Geometry.Point3dCollection v,AutoCAD.Geometry.Int32Collection f,int level){
            if(v.Count<3||f.Count<4||f.Count%4!=0||level!=0)throw new Exception("Invalid mesh");
            for(int n=0;n<f.Count;n++)if(n%4==0?f[n]!=3:f[n]<0||f[n]>=v.Count)throw new Exception("Invalid face");
            Points=v.ToArray();Faces=f.ToArray();
        }
    }
    public class Solid3d:DBObject{
        public double[] Size;
        public void CreateBox(double x,double y,double z){Size=new[]{x,y,z};}
    }
    public class DBDictionary:DBObject{
        readonly Dictionary<string,ObjectId> data=new();
        public void SetAt(string key,DBObject o){data.Add(key,o.ObjectId);}
        public ObjectId GetAt(string key)=>data[key];
        public bool Contains(string key)=>data.ContainsKey(key);
    }
    public class Xrecord:DBObject{public ResultBuffer Data;}
    public record TypedValue(int TypeCode,object Value);
    public class ResultBuffer:IDisposable{
        readonly TypedValue[] fields;
        public ResultBuffer(params TypedValue[] items){fields=items;}
        public TypedValue[] AsArray()=>fields;
        public void Dispose(){}
    }
}
namespace Autodesk.ProcessPower.PlantInstance{
    public class PlantApplication {
        public static PlantApplication CurrentProject=new();
        public Dictionary<string,PlantApplication> ProjectParts=new();
        public DataLinksManager DataLinksManager=new();
    }
}
namespace Autodesk.ProcessPower.DataLinks{
    public class DataLinksManager{public int FindAcPpRowId(ObjectId id)=>id.Handle+17;}
}
namespace Autodesk.ProcessPower.PnP3dDataLinks{
    public class DataLinksManager3d{public static DataLinksManager3d Get3dManager(DataLinksManager m)=>new();}
    public class PipingObjectAdder:IDisposable{
        readonly Database db;
        public PipingObjectAdder(DataLinksManager3d m,Database model){db=model;}
        public void Add(PartsRepository.PartSizeProperties p,Support support){
            support.ObjectId.Database=db;db.Space.AppendEntity(support);
        }
        public void Dispose(){}
    }
}
namespace Autodesk.ProcessPower.PnP3dObjects{
    public class Port{}
    public class Pair{public ObjectId ObjectId;public Port Port;}
    public enum PortType{All}
    public class ConnectionManager{
        public bool IsConnected(Pair p)=>((Support)p.ObjectId.Obj).Connected;
        public Pair GetConnectedPairAt(Pair p)=>new Pair{ObjectId=((Support)p.ObjectId.Obj).Linked??p.ObjectId};
    }
    public class Pipe:DBObject{
        public PartsRepository.PartSizeProperties PartSizeProperties=new();
        public AutoCAD.Geometry.Point3d StartPoint,EndPoint;
        public double OuterDiameter,InsulationDiameter;
    }
    public class Support:DBObject{
        public bool Connected;public ObjectId Linked;public PartsRepository.PartSizeProperties PartSizeProperties=new();
        public string Block;
        public AutoCAD.Geometry.Point3d Position;
        public ObjectId ExtensionDictionary=new ObjectId();
        public void CreateExtensionDictionary(){ExtensionDictionary=new DBDictionary().ObjectId;}
        public Port[] GetPorts(PortType t)=>new[]{new Port()};
    }
}
namespace Autodesk.ProcessPower.P3dUI {public class UISettings{public static int Selected=100;public string CurrentSize=>Selected.ToString();}}
namespace Autodesk.ProcessPower.ACPUtils { public record NominalDiameter(int Value=100){
        public string Units=>"mm";
        public bool IsNull=>false;
        public static NominalDiameter FromDisplayString(object o,string value)=>new NominalDiameter(int.Parse(value));
    }}
namespace Autodesk.ProcessPower.PartsRepository{public class PartSizeProperties{public ACPUtils.NominalDiameter NominalDiameter=new(P3dUI.UISettings.Selected);}}
namespace Autodesk.ProcessPower.PnP3dPipeSupport{
    public enum SupportType{eCustom}
    public class SupportInfo{public SupportType Type;public void InitParameterList(ACPUtils.NominalDiameter n){}}
    public class SupportHelper{
        public static void ConnectSupport(ObjectId id,ObjectId end){
            if(end.Obj is not Pipe)throw new InvalidOperationException("Not a pipe");
            var s=(Support)id.Obj;
            if(s.Connected)throw new InvalidOperationException("Already connected");
            s.Linked=end;s.Connected=true;
        }
        public static ObjectId[] FindAttachedGraphics(ObjectId id)=>Array.Empty<ObjectId>();
        public static Support CreateSupportEntity(SupportInfo info, Database db,string name,string path,out PartsRepository.PartSizeProperties data){
            if(!db.Blocks.ContainsKey(name)&&!db.Meshes.ContainsKey(name))throw new InvalidOperationException("Unknown block");
            data=new();return new Support{Block=name};
        }
    }
}

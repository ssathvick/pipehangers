using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace PHS.PlantLink
{
    public abstract class ObjectStore : AssemblyStore
    {
        protected readonly string Project;
        protected readonly IPipeProfile routes;
        protected readonly IMeshProfile detail;
        public override bool SupportsPipeConnections{get{return routes!=null&&detail!=null;}}
        protected ObjectStore(string project,IPipeProfile pipes,IMeshProfile shapes){Project=project;routes=pipes;detail=shapes;}
        protected abstract void Guard();
        protected abstract IEnumerable Objects();
        protected abstract string Key(object item);
        protected abstract string Get(object item,string field);
        protected abstract void Set(object item,string field,string value);
        protected abstract PositionAdapter Position(object item);
        protected abstract double[] Size(object item);
        protected abstract void Resize(object item,Component p);
        protected abstract void CanEdit(object item,Component p);
        protected abstract object Add(Component p);
        protected abstract void Erase(object item);
        protected abstract void Persist();
        protected override IHostBatch Open(bool write){Guard();return new Batch(this);}
        public override Task Save(Member[] expected,Func<bool> active){
            Guard();
            Dimensions.RequireSame(expected,Read());
            if(!active())throw new InvalidOperationException("Disconnected before model save.");
            Persist();
            return Task.FromResult(true);
        }
        sealed class Batch:IHostBatch,IPipeBatch
        {
            readonly ObjectStore db;
            readonly Dictionary<string,object> found=new Dictionary<string,object>();
            public Batch(ObjectStore owner){db=owner;}
            public Member[] Scan(){
                db.Guard();found.Clear();
                var result=new List<Member>();
                foreach(object item in db.Objects()){
                    if(db.Get(item,"Project")!=db.Project)continue;
                    string key=db.Key(item);
                    if(key!=db.Get(item,"Ref"))throw new InvalidOperationException("Copied or replaced support marker.");
                    var pt=db.Position(item).Read();
                    var dims=db.Size(item);
                    var part=new Component {uid=db.Get(item,"Uid"),id=db.Get(item,"Family"),
                        label=db.Get(item,"Part"),material=db.Get(item,"Grade"),
                        x=pt.E,y=pt.N,z=pt.U,width=dims[0],height=dims[1],depth=dims[2]};
                    found.Add(key,item);
                    result.Add(new Member(key,part));
                }
                return result.ToArray();
            }
            public IEnumerable<Tube> Tubes(){return db.routes.Tubes();}
            public string Attached(Member m){return db.routes.Attached(Owned(m));}
            public void Connect(Member m,Contact joint){db.routes.Connect(Owned(m),joint);}
            public void Check(Member m,Component p){db.CanEdit(m==null?null:found[m.Key],p);}
            void Place(object item,Component part,bool size){
                if(size)db.Resize(item,part);
                var pos=db.Position(item);
                pos.Write(pos.Read(),new Point(part.x,part.y,part.z));
                db.Set(item,"Part",part.label);db.Set(item,"Grade",part.material);
                if(db.detail!=null){
                    var bodies=Geometry.Build(part);
                    if(bodies.Length>0)db.detail.SetGeometry(item,part,bodies);
                    else db.detail.RemoveGeometry(item);
                }
            }
            public void Create(Component p){
                db.Guard();
                var item=db.Add(p);
                if(item==null||found.ContainsKey(db.Key(item)))throw new InvalidOperationException("A new support is required.");
                db.Set(item,"Ref",db.Key(item));db.Set(item,"Uid",p.uid);db.Set(item,"Family",p.id);
                Place(item,p,true);
                db.Set(item,"Project",db.Project);
            }
            object Owned(Member m){
                db.Guard();
                var item=found[m.Key];
                if(db.Key(item)!=m.Key||db.Get(item,"Uid")!=m.Value.uid||db.Get(item,"Project")!=db.Project)
                    throw new InvalidOperationException("Lost ownership.");
                return item;
            }
            public void Change(Member m,Component p){Place(Owned(m),p,!Dimensions.SameSize(m.Value,p));}
            public void Remove(Member m){
                var item=Owned(m);
                if(db.detail!=null)db.detail.RemoveGeometry(item);
                db.Erase(item);
            }
            public void Complete(){}
            public void Dispose(){}
        }
    }

    // The CAF entry point passes the release's actual DbAttribute and DbElementType
    // instances. This also permits deterministic in-process vendor API simulations.
    public sealed class E3DStore:ObjectStore
    {
        readonly dynamic owner,box;
        readonly Func<string,object> lookup;
        readonly Func<bool> pinned;
        readonly Action saveWork;
        readonly string key;
        public E3DStore(string project,object equipment,object boxType,Func<string,object> attribute,Func<bool> current,Action save,IPipeProfile pipes=null,IMeshProfile shapes=null)
            :base(project,pipes,shapes){
            owner=equipment;box=boxType;lookup=attribute;pinned=current;saveWork=save;
            key=Key(equipment);
            Guard();
            foreach(var field in new[]{"Project","Ref","Family","Uid","Part","Grade"})
                if(lookup(":PHS"+field.ToUpperInvariant())==null)throw new InvalidOperationException("Missing PHS UDA.");
        }
        public override string Destination {get{return "E3D BOX envelopes under "+key+" / Save Work affects the MDB";}}
        dynamic Attr(string name){return lookup(name);}
        protected override void Guard(){
            if(!pinned()||String.IsNullOrWhiteSpace(key)||Key(owner)!=key)
                throw new InvalidOperationException("Return to the dedicated E3D owner and MDB.");
        }
        protected override IEnumerable Objects(){return owner.Members(box);}
        protected override string Key(object item){return ((dynamic)item).GetAsString(Attr("REFNO"));}
        protected override string Get(object item,string field){return ((dynamic)item).GetAsString(Attr(":PHS"+field.ToUpperInvariant()));}
        protected override void Set(object item,string field,string value){((dynamic)item).SetAttribute(Attr(":PHS"+field.ToUpperInvariant()),value);}
        protected override PositionAdapter Position(object item){
            dynamic el=item;
            return new PositionAdapter(()=>Key(item),()=>el.GetPosition(Attr("POS")),v=>el.SetAttribute(Attr("POS"),(dynamic)v),1,null,null);
        }
        protected override double[] Size(object item){
            dynamic el=item;
            return new double[]{el.GetDouble(Attr("XLEN")),el.GetDouble(Attr("ZLEN")),el.GetDouble(Attr("YLEN"))};
        }
        protected override void Resize(object item,Component p){
            dynamic el=item;
            el.SetAttribute(Attr("XLEN"),p.width);el.SetAttribute(Attr("YLEN"),p.depth);el.SetAttribute(Attr("ZLEN"),p.height);
        }
        protected override void CanEdit(object item,Component p){
            Guard();
            if(item!=null&&Get(item,"Ref")!=Key(item))throw new InvalidOperationException("Invalid box reference.");
        }
        protected override object Add(Component p){return owner.Create(0,box);}
        protected override void Erase(object item){((dynamic)item).Delete();}
        protected override void Persist(){saveWork();}
    }

    // Site code owns catalog lookup, routing associations, permitted dimensions and
    // transaction isolation. No generic placement recipe is safe across Smart 3D catalogs.
    public interface ISmartCatalog
    {
        string ModelId {get;}
        IEnumerable Supports(string project);
        void Validate(object supportOrNull,Component desiredOrNull);
        object PlaceSupport(Component desired);
        double[] ReadSizeMetres(object support);
        void SetSizeMetres(object support,double width,double height,double depth);
        void DeleteSupport(object support);
        bool CanCommit(string project);
        void Commit(string description);
    }
    public sealed class SmartStore:ObjectStore
    {
        const string Schema="IJUAPHSLink";
        readonly ISmartCatalog catalog;
        readonly string model;
        public SmartStore(string project,ISmartCatalog profile):base(project,profile as IPipeProfile,profile as IMeshProfile){
            if(profile==null)throw new InvalidOperationException("A site-approved Smart 3D catalog and transaction profile is required.");
            catalog=profile;model=profile.ModelId;Guard();
        }
        public override string Destination {get{return "Smart 3D "+model+" / approved catalog";}}
        protected override void Guard(){
            if(String.IsNullOrWhiteSpace(model)||catalog.ModelId!=model)
                throw new InvalidOperationException("Smart 3D model changed.");
        }
        protected override IEnumerable Objects(){return catalog.Supports(Project);}
        protected override string Key(object item){return Convert.ToString((object)((dynamic)item).ObjectID);}
        protected override string Get(object item,string field){
            return (string)((dynamic)item).GetPropertyValue(Schema,"PHS"+field).PropValue;
        }
        protected override void Set(object item,string field,string value){
            ((dynamic)item).SetPropertyValue(value,Schema,"PHS"+field);
        }
        protected override PositionAdapter Position(object item){
            var point=new[]{"Position","Origin","Location"}.Select(n=>item.GetType().GetProperty(n))
                .FirstOrDefault(p=>p!=null&&p.GetGetMethod()!=null&&p.GetSetMethod()!=null);
            if(point==null)throw new InvalidOperationException("No approved writable position.");
            return new PositionAdapter(()=>Key(item),()=>point.GetValue(item,null),v=>point.SetValue(item,v,null),1000,null,null);
        }
        protected override double[] Size(object item){return catalog.ReadSizeMetres(item).Select(n=>n*1000).ToArray();}
        protected override void Resize(object item,Component p){catalog.SetSizeMetres(item,p.width/1000,p.height/1000,p.depth/1000);}
        protected override void CanEdit(object item,Component p){catalog.Validate(item,p);}
        protected override object Add(Component p){return catalog.PlaceSupport(p);}
        protected override void Erase(object item){catalog.DeleteSupport(item);}
        protected override void Persist(){
            if(!catalog.CanCommit(Project))throw new InvalidOperationException("Commit denied. Review the transaction in Smart 3D.");
            catalog.Commit("PHS Plant Link managed supports");
        }
    }
}

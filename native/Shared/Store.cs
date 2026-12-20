using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;

namespace PHS.PlantLink
{
    // Native transactions implement this boundary. All scans must be complete,
    // scoped by the immutable project marker, and confined to the pinned owner.
    public interface IHostBatch : IDisposable
    {
        Member[] Scan();
        void Check(Member previous,Component wanted);
        void Create(Component part);
        void Change(Member previous,Component part);
        void Remove(Member previous);
        void Complete();
    }
    public abstract partial class AssemblyStore : IAssemblyStore
    {
        readonly Dictionary<string,string> verified=new Dictionary<string,string>();
        public virtual bool SupportsPipeConnections {get{return false;}}
        public void CheckConnections(Member[] members,Contact[] plan){
            if(plan.Length==0)return;
            using(var batch=Open(false)){
                var api=batch as IPipeBatch;
                Dimensions.RequireSame(members,batch.Scan());
                var index=Dimensions.Index(members);
                Attachments.Resolve(api,plan,index,verified);
                foreach(var c in plan){
                    Member item;
                    if(!index.TryGetValue(c.Support.uid,out item)||!Dimensions.Same(c.Support,item.Value)||
                        api.Attached(item)!=c.NativePipe)
                        throw new InvalidOperationException("A connected clamp moved, disappeared or was detached. Check the native model.");
                }
            }
        }
        public abstract string Destination {get;}
        protected abstract IHostBatch Open(bool write);
        public virtual bool ProvenErase(Member previous){return false;}
        public abstract Task Save(Member[] expected,Func<bool> active);
        public Member[] Read() {
            using(var batch=Open(false)){
                var result=batch.Scan();
                Dimensions.Index(result);
                return result;
            }
        }
        public void Apply(Member[] expected,Component[] desired) {
            ApplyManaged(expected,desired,new Contact[0]);
        }
        public bool ApplyManaged(Member[] expected,Component[] desired,Contact[] plan){
            bool attached=false;
            var old=Dimensions.Index(expected);
            foreach(var p in desired)Dimensions.Validate(p);
            var next=desired.ToDictionary(p=>p.uid);
            if(next.Count>150)throw new InvalidOperationException("Assembly limit exceeded.");
            using(var batch=Open(true)){
                Dimensions.RequireSame(expected,batch.Scan());
                var api=batch as IPipeBatch;
                Attachments.Resolve(api,plan,old,verified);
                var changed=desired.Where(p=>old.ContainsKey(p.uid)&&!Dimensions.Same(old[p.uid].Value,p)).ToArray();
                var missing=expected.Where(m=>!next.ContainsKey(m.Value.uid)).ToArray();
                var added=desired.Where(p=>!old.ContainsKey(p.uid)).ToArray();
                if(api!=null&&SupportsPipeConnections){
                    foreach(var m in changed.Select(p=>old[p.uid]).Concat(missing))
                        if(!String.IsNullOrEmpty(api.Attached(m)))throw new InvalidOperationException("A connected support must be reviewed in the host before resizing, moving or removal.");
                }
                foreach(var p in changed){
                    if(old[p.uid].Value.id!=p.id)throw new InvalidOperationException("Family mismatch.");
                    batch.Check(old[p.uid],p);
                }
                foreach(var m in missing)batch.Check(m,null);
                foreach(var p in added)batch.Check(null,p);
                foreach(var p in added)batch.Create(p);
                foreach(var p in changed)batch.Change(old[p.uid],p);
                foreach(var m in missing)batch.Remove(m);
                var result=Dimensions.Index(batch.Scan());
                if(result.Count!=desired.Length||desired.Any(p=>!result.ContainsKey(p.uid)||!Dimensions.Same(result[p.uid].Value,p)))
                    throw new InvalidOperationException("Native dimensions or placement failed verification. Check the open transaction.");
                foreach(var joint in plan){
                    var m=result[joint.Support.uid];
                    if(String.IsNullOrEmpty(api.Attached(m))){
                        api.Connect(m,joint);
                        attached=true;
                    }
                    if(api.Attached(m)!=joint.NativePipe)throw new InvalidOperationException("The native host did not confirm the target pipe.");
                }
                batch.Complete();
                foreach(var joint in plan)verified[joint.Support.uid]=joint.NativePipe;
                return attached;
            }
        }
    }
}

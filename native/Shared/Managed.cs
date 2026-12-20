using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Runtime.Serialization;
using System.Threading.Tasks;

namespace PHS.PlantLink
{
    [DataContract]
    public sealed class Operation
    {
        [DataMember] public string action;
        [DataMember] public string uid;
        [DataMember(EmitDefaultValue=false)] public Component part;
    }
    // A host snapshot is scoped to a single project and a pinned document/owner.
    // Component X,Y,Z on this boundary are absolute east,north,up in millimetres.
    public sealed class Member
    {
        public string Key;
        public Component Value;
        public Member(string key,Component value){Key=key;Value=value;}
    }
    public interface IAssemblyStore
    {
        string Destination {get;}
        Member[] Read();
        bool ProvenErase(Member previous);
        // Revalidate ownership under the native lock before applying a batch.
        void Apply(Member[] expected, Component[] desired);
        Task Save(Member[] expected,Func<bool> active);
    }
    public static class Dimensions
    {
        public static bool Eligible(Component p) {
            return !new[]{"pipe","beam","column","brace","channel","angle","plate"}.Contains(p.id)
                &&!String.IsNullOrWhiteSpace(p.label)&&!p.label.StartsWith("On hold",StringComparison.OrdinalIgnoreCase)
                &&!p.label.StartsWith("Unsized",StringComparison.OrdinalIgnoreCase);
        }
        public static Component Copy(Component p) {
            return new Component {Schedule=p.Schedule,DemoMount=p.DemoMount,DemoFamily=p.DemoFamily,Training=p.Training,Fit=p.Fit,uid=p.uid,id=p.id,label=p.label,material=p.material,insulated=p.insulated,x=p.x,y=p.y,z=p.z,
                width=p.width,height=p.height,depth=p.depth,angle=p.angle};
        }
        public static bool Close(double x,double y){return Math.Abs(x-y)<0.00001;}
        public static bool SameSize(Component a,Component b){
            return Close(a.width,b.width)&&Close(a.height,b.height)&&Close(a.depth,b.depth)&&Close(a.angle,b.angle);
        }
        public static bool Same(Component a,Component b){
            return a.uid==b.uid&&a.id==b.id&&a.material==b.material&&a.label==b.label&&
                SameSize(a,b)&&Close(a.x,b.x)&&Close(a.y,b.y)&&Close(a.z,b.z);
        }
        public static void Validate(Component p) {
            Guid uid;
            if(p==null||!Guid.TryParseExact(p.uid,"D",out uid)||String.IsNullOrWhiteSpace(p.id)||
                !Eligible(p)||p.material==null||p.label.Length>96||p.material.Length>96||
                (p.label+p.material).Any(Char.IsControl)||
                !new[]{p.x,p.y,p.z}.All(n=>Math.Abs(n)<=1e10)||
                !new[]{p.width,p.height,p.depth}.All(n=>n>=0.001&&n<=1e7)||
                p.angle!=0)
                throw new InvalidOperationException("Check support identity, size, coordinates and grade. Only unrotated supports can be managed.");
        }
        public static Dictionary<string,Member> Index(Member[] members) {
            if(members==null||members.Length>150||members.Any(m=>String.IsNullOrWhiteSpace(m.Key))||
               members.Select(m=>m.Key).Distinct().Count()!=members.Length)
                throw new InvalidOperationException("Invalid host identities.");
            foreach(var m in members)Validate(m.Value);
            return members.ToDictionary(m=>m.Value.uid);
        }
        public static void RequireSame(Member[] a,Member[] b) {
            var map=Index(b);
            if(a.Length!=b.Length||a.Any(m=>!map.ContainsKey(m.Value.uid)||map[m.Value.uid].Key!=m.Key||
                !Same(m.Value,map[m.Value.uid].Value)))
                throw new InvalidOperationException("Native objects changed. Review both versions before reconnecting.");
        }
    }

    public sealed class ManagedSync
    {
        readonly IChannel cloud;
        readonly IAssemblyStore host;
        readonly Point origin;
        readonly bool erase,save,connect;
        Contact[] attached=new Contact[0];
        public int ConnectionCount{get{return attached.Length;}}
        Member[] last;
        bool stopped,working;
        public Revision Current {get;private set;}
        public bool Live {get{return !stopped&&last!=null;}}
        public ManagedSync(IChannel channel,Revision initial,IAssemblyStore model,Point zero,bool followDeletes,bool autoSave,bool autoConnect=false) {
            connect=autoConnect;
            if(connect&&(!(model is AssemblyStore)||!((AssemblyStore)model).SupportsPipeConnections))
                throw new InvalidOperationException("This host requires an approved pipe profile.");
            cloud=channel;Current=initial;host=model;origin=zero;erase=followDeletes;save=autoSave;
            if(initial.revision<=0||String.IsNullOrWhiteSpace(initial.project)||String.IsNullOrWhiteSpace(initial.tag))
                throw new InvalidOperationException("Invalid project.");
        }
        public void Stop(){stopped=true;}
        Component Host(Component p) {
            var h=Dimensions.Copy(p);
            h.x=origin.E+p.x;h.y=origin.N-p.z;h.z=origin.U-p.y-Attachments.SymbolOffset(p);
            Dimensions.Validate(h);return h;
        }
        Component Drawing(Component h) {
            var p=Dimensions.Copy(h);
            p.x=h.x-origin.E;p.y=origin.U-h.z-Attachments.SymbolOffset(h);p.z=origin.N-h.y;
            return p;
        }
        public bool Connected(string uid){return attached.Any(c=>c.Support.uid==uid);}
        public Operation Panel(string action,string uid,double width=0,double height=0,double depth=0) {
            if(!Live||working)throw new InvalidOperationException("Start managed sync first.");
            var part=Dimensions.Copy(Current.parts.Single(p=>p.uid==uid&&Dimensions.Eligible(p)));
            if(Connected(uid))throw new InvalidOperationException("Disconnect and review the native pipe relationship before editing a connected clamp.");
            if(action=="update"&&Geometry.FixedBody(part))throw new InvalidOperationException("Select the new component size by catalog code in PHS.");
            if(action=="remove")return new Operation{action=action,uid=uid};
            if(action=="copy"){part.uid=Guid.NewGuid().ToString();part.x+=part.width+25;}
            else if(action=="update"){part.width=width;part.height=height;part.depth=depth;}
            else throw new ArgumentException("Unknown edit.");
            Dimensions.Validate(part);
            return new Operation {action=action,uid=uid,part=part};
        }
        Operation[] Detect(Member[] before) {
            var map=Dimensions.Index(before);
            var changes=new List<Operation>();
            foreach(var old in last){
                var uid=old.Value.uid;
                Member item;
                if(!map.TryGetValue(uid,out item)){
                    if(!erase||!host.ProvenErase(old))
                        throw new InvalidOperationException("Missing object without a confirmed native erase. No cloud deletion.");
                    changes.Add(new Operation{action="remove",uid=uid});
                    continue;
                }
                map.Remove(uid);
                if(old.Key!=item.Key||old.Value.id!=item.Value.id)
                    throw new InvalidOperationException("Native identity changed. Review and rebind.");
                if(!Dimensions.Same(old.Value,item.Value))
                    changes.Add(new Operation{action="update",uid=uid,part=Drawing(item.Value)});
            }
            if(map.Count!=0)throw new InvalidOperationException("Unknown managed object. Use Copy support for a fresh identity.");
            return changes.ToArray();
        }
        async Task<Revision> Exchange(Edit edit) {
            try{return await cloud.Exchange(Current.revision,edit);}
            catch(Exception e){
                if(stopped||edit==null||!(e is HttpRequestException||e is TaskCanceledException))throw;
            }
            return await cloud.Exchange(Current.revision,edit);
        }
        void Active(){if(stopped)throw new InvalidOperationException("Session ended.");}
        public async Task<string> Tick(Operation panel=null) {
            if(working||stopped)throw new InvalidOperationException("Session stopped or already running.");
            working=true;
            try{
                var before=host.Read();
                var local=Dimensions.Index(before);
                if(connect&&last!=null)((AssemblyStore)host).CheckConnections(before,attached);
                var changes=last==null?new Operation[0]:Detect(before);
                if(panel!=null){
                    if(last==null||changes.Length!=0)throw new InvalidOperationException("Local change during panel edit. Review the model.");
                    if(panel.action=="remove"&&!erase)throw new InvalidOperationException("Removal is disabled.");
                    changes=new[]{panel};
                }
                var edit=changes.Length==0?null:new Edit{revision=Current.revision,ops=changes};
                var reply=await Exchange(edit);
                Active();
                if(edit!=null){
                    if(!reply.saved||reply.revision!=Current.revision+1)
                        throw new InvalidOperationException("Unconfirmed cloud revision.");
                    reply=await cloud.Exchange(0,null);
                    Active();
                    if(reply.revision!=Current.revision+1)throw new InvalidOperationException("Another edit followed the save.");
                }
                bool updated=reply.revision!=Current.revision;
                if(last!=null&&!updated)return save?"In sync":"In sync / save the native model manually";
                if(updated&&(last==null||reply.project!=Current.project||reply.tag!=Current.tag||
                    reply.revision<=Current.revision||reply.parts==null))
                    throw new InvalidOperationException("Cloud identity or revision changed before binding.");
                var next=updated?reply:Current;
                var desired=next.parts.Where(Dimensions.Eligible).Select(Host).ToArray();
                var map=desired.ToDictionary(p=>p.uid);
                if(desired.Length>150||next.parts.Length==0)throw new InvalidOperationException("Check the assembly size.");
                var missing=before.Where(m=>!map.ContainsKey(m.Value.uid)).ToArray();
                if(missing.Any(m=>next.parts.Any(p=>p.uid==m.Value.uid))||
                    (missing.Length>0&&(!erase||last==null)))
                    throw new InvalidOperationException("Removal requires a live owned mapping and explicit permission.");
                if(before.Any(m=>map.ContainsKey(m.Value.uid)&&map[m.Value.uid].id!=m.Value.id))
                    throw new InvalidOperationException("Support family changed. Review its specification.");
                // Never overwrite differing persisted work on re-pair.
                if(last==null&&before.Any(m=>!Dimensions.Same(m.Value,map[m.Value.uid])))
                    throw new InvalidOperationException("Existing managed model differs. Reconcile it before starting.");
                Dimensions.RequireSame(before,host.Read());
                bool write=missing.Length!=0||desired.Any(p=>!local.ContainsKey(p.uid)||!Dimensions.Same(local[p.uid].Value,p));
                var plan=connect?Attachments.Plan(next.parts,desired,origin):new Contact[0];
                if(attached.Any(old=>!plan.Any(n=>n.Support.uid==old.Support.uid&&n.DrawingPipe==old.DrawingPipe)))
                    throw new InvalidOperationException("The linked drawing pipe was removed or replaced. Review the connection before rebinding.");
                if(plan.Length!=0)write=((AssemblyStore)host).ApplyManaged(before,desired,plan)||write;
                else if(write)host.Apply(before,desired);
                attached=plan;
                var after=host.Read();
                var check=Dimensions.Index(after);
                if(check.Count!=desired.Length||desired.Any(p=>!check.ContainsKey(p.uid)||!Dimensions.Same(check[p.uid].Value,p)))
                    throw new InvalidOperationException("Native read-back failed. Inspect the model before saving.");
                if(connect)((AssemblyStore)host).CheckConnections(after,attached);
                bool dirty=write||changes.Length>0;
                if(save&&dirty){
                    await host.Save(after,()=>!stopped);
                    Active();
                    Dimensions.RequireSame(after,host.Read());
                    if(connect)((AssemblyStore)host).CheckConnections(after,attached);
                }
                last=after;Current=next;
                return dirty?(save?"Native save confirmed":"Save the native model"):"In sync";
            }catch{Stop();throw;}
            finally{working=false;}
        }
    }
}

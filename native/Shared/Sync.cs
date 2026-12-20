using System;
using System.Collections.Generic;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;

namespace PHS.PlantLink
{
    // World or owner-aligned coordinates in mm. Null text means panel-only metadata.
    public sealed class Point
    {
        public readonly double E,N,U;
        public readonly string Mark,Grade;
        public Point(double e,double n,double u,string mark=null,string grade=null) {
            if (!(Math.Abs(e)<1e11 && Math.Abs(n)<1e11 && Math.Abs(u)<1e11))
                throw new InvalidOperationException("Invalid host point or units.");
            E=e; N=n; U=u; Mark=mark; Grade=grade;
        }
        public bool Near(Point p) {
            return Math.Abs(p.E-E)<0.00001 && Math.Abs(p.N-N)<0.00001 && Math.Abs(p.U-U)<0.00001;
        }
        public bool Same(Point p) {return Near(p) && Mark==p.Mark && Grade==p.Grade;}
    }
    public interface ITarget
    {
        string Key {get;}
        Point Read();
        // Compare under the host lock before writing. No autonomous database/file saves.
        void Write(Point expected,Point desired);
    }
    public sealed class Binding
    {
        public readonly ITarget Target;
        internal readonly Component Origin;
        internal readonly Point Anchor;
        internal Point Last;
        internal string Mark,Grade;
        readonly double c,s;
        public Component Part {get;internal set;}
        public Binding(Component p,ITarget target,double degrees) {
            if (!(Math.Abs(degrees)<=360) || p.id=="pipe" || String.IsNullOrWhiteSpace(p.label))
                throw new InvalidOperationException("Check component and plan angle.");
            Target=target;
            Part=Origin=p;
            Last=Anchor=target.Read();
            c=Math.Cos(degrees*Math.PI/180); s=Math.Sin(degrees*Math.PI/180);
        }
        internal Point Project(Change p) {
            double x=p.x-Origin.x, z=p.z-Origin.z;
            return new Point(Anchor.E+c*x+s*z,Anchor.N+s*x-c*z,Anchor.U-(p.y-Origin.y),
                Anchor.Mark==null?null:p.label, Anchor.Grade==null?null:p.material);
        }
        internal Change Diff(Point current) {
            if(Last.Same(current)&&Mark==null) return null;
            if(Mark!=null && (Last.Mark!=current.Mark || Last.Grade!=current.Grade))
                throw new InvalidOperationException("Both the host and panel edited the part. Review the values.");
            double e=current.E-Anchor.E,n=current.N-Anchor.N;
            bool moved=!current.Near(Last);
            var p=new Change {uid=Part.uid, label=Mark??current.Mark??Part.label,
                material=Grade??current.Grade??Part.material,
                x=moved?Origin.x+c*e+s*n:Part.x, z=moved?Origin.z+s*e-c*n:Part.z,
                y=moved?Origin.y-(current.U-Anchor.U):Part.y};
            if (String.IsNullOrWhiteSpace(p.label)||p.label.Length>96||p.material==null||p.material.Length>96||
                (p.label+p.material).Any(Char.IsControl)||p.label!=p.label.Trim())
                throw new InvalidOperationException("Check part and material text (96 characters).");
            return p;
        }
        internal void Check(Component p) {
            if (p==null || p.id!=Part.id || p.width!=Part.width || p.height!=Part.height ||
                p.depth!=Part.depth || p.angle!=Part.angle)
                throw new InvalidOperationException("Mapped component removed, resized, replaced or rotated. Review and rebind.");
        }
        internal void Accept(Component p,Point expected) {
            var desired=Project(p);
            if(!expected.Same(desired)) Target.Write(expected,desired);
            var observed=Target.Read();
            if(!observed.Same(desired))
                throw new InvalidOperationException("Host read-back differs. Check constraints and review the model.");
            Last=observed; Part=p; Mark=Grade=null;
        }
        public override string ToString() {return Part+"  /  "+Target.Key;}
    }
    public sealed class Sync
    {
        readonly IChannel channel;
        readonly List<Binding> links=new List<Binding>();
        public Revision Snapshot {get; private set;}
        public bool Live {get;private set;}
        bool busy,closed;
        public Sync(IChannel channel, Revision initial) {
            if(initial.revision<1 || String.IsNullOrEmpty(initial.project) || initial.parts==null)
                throw new InvalidOperationException("Missing project details.");
            this.channel=channel;
            Snapshot=initial;
        }
        public Binding Bind(Component p,ITarget target,double degrees) {
            if(Live||closed||busy||!Snapshot.parts.Contains(p)||
               links.Any(b=>b.Part.uid==p.uid || b.Target.Key==target.Key))
                throw new InvalidOperationException("Each component and object may be bound only once.");
            var binding=new Binding(p,target,degrees);
            links.Add(binding);
            return binding;
        }
        public void Stage(Binding b,string label,string material) {
            if(!Live||busy||!links.Contains(b)||String.IsNullOrWhiteSpace(label)) throw new InvalidOperationException("Select a live mapping first.");
            b.Mark=label.Trim(); b.Grade=material.Trim();
        }
        public void End() {closed=true; Live=false;}
        async Task<Revision> Send(Edit edit) {
            try { return await channel.Exchange(Snapshot.revision,edit); }
            catch(Exception ex) {
                if(closed || edit==null || !(ex is TaskCanceledException || ex is HttpRequestException)) throw;
            }
            // Retry this exact operation once. The server remembers its receipt.
            return await channel.Exchange(Snapshot.revision,edit);
        }
        public async Task<string> Tick() {
            if(closed||busy||links.Count==0) throw new InvalidOperationException("Map a support first or reconnect.");
            busy=true;
            try {
                var before=links.ToDictionary(b=>b,b=>b.Target.Read());
                if(!Live&&links.Any(b=>!b.Last.Same(before[b])))
                    throw new InvalidOperationException("Object changed before start. Rebind.");
                var patch=links.Select(b=>b.Diff(before[b])).Where(p=>p!=null).ToArray();
                var edit=patch.Length==0?null:new Edit {revision=Snapshot.revision,parts=patch};
                var response=await Send(edit);
                if(closed) return "Disconnected";
                bool incoming=response.revision!=Snapshot.revision;
                if(edit!=null) {
                    if(!response.saved || response.revision!=Snapshot.revision+1)
                        throw new InvalidOperationException("Unexpected revision after save. Review the project.");
                    // Pull canonical BOM grades and identities. Do not echo optimistic values.
                    var ack=response.revision;
                    response=await channel.Exchange(0,null);
                    if(closed) return "Disconnected";
                    if(response.revision!=ack) throw new InvalidOperationException("Another edit followed this save. Review both versions.");
                }
                if(incoming) {
                    if(!Live||response.project!=Snapshot.project||response.revision<Snapshot.revision||
                        response.parts==null || response.tag!=Snapshot.tag)
                        throw new InvalidOperationException("Cloud project changed. Confirm the latest tag and remap.");
                    foreach(var b in links) b.Check(response.parts.SingleOrDefault(p=>p.uid==b.Part.uid));
                }
                if(incoming||!Live) {
                    var next=incoming?response:Snapshot;
                    foreach(var b in links) if(!before[b].Same(b.Target.Read()))
                        throw new InvalidOperationException("Host changed during exchange. Compare versions before reconnecting.");
                    foreach(var b in links) b.Accept(next.parts.Single(p=>p.uid==b.Part.uid),before[b]);
                    Snapshot=next;
                }
                Live=true;
                return edit!=null?"Saved to PHS":incoming?"Updated from PHS":"In sync";
            } catch {End();throw;}
            finally {busy=false;}
        }
    }
}

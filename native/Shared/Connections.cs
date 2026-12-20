using System;
using System.Collections.Generic;
using System.Linq;

namespace PHS.PlantLink
{
    // End points, diameter and all tolerances are millimetres in the same frame.
    // A route profile must return every nearby straight segment, including blocked ones.
    public sealed class Tube
    {
        public string Key;
        public Point Start,End;
        public double OutsideDiameter,InsulationThickness;
        public int NominalBore;
        public bool Allowed;
    }
    public sealed class Contact
    {
        public Component Support;
        public ClampDrawing Drawing;
        public string DrawingPipe,NativePipe;
    }
    public interface IPipeBatch
    {
        IEnumerable<Tube> Tubes();
        string Attached(Member support);
        void Connect(Member support,Contact joint);
    }
    // Host-specific, approved native symbol/association APIs. Never send a
    // candidate list, site pipe ID or model path to the cloud.
    public interface IPipeProfile
    {
        IEnumerable<Tube> Tubes();
        string Attached(object support);
        void Connect(object support,Contact joint);
    }
    public interface IMeshProfile
    {
        void SetGeometry(object support,Component component,Body[] localBodies);
        void RemoveGeometry(object support);
    }
    public static class Attachments
    {
        public static double SymbolOffset(Component p) {
            var c=Geometry.Clamp(p);
            return c!=null&&c.Hanger&&c.MatchesLayout(p)?c.OD*.1:0;
        }
        public static Tube Single(IEnumerable<Tube> pipes,Component p,ClampDrawing row,string layer){
            var candidates=new List<Tube>();
            if(pipes==null)throw new InvalidOperationException("No "+layer+" pipe provider.");
            foreach(var t in pipes){
                if(t==null||t.Start==null||t.End==null||String.IsNullOrWhiteSpace(t.Key))
                    throw new InvalidOperationException("Incomplete pipe data.");
                var a=t.Start;var b=t.End;
                if(!new[]{a.E,a.N,a.U,b.E,b.N,b.U}.All(v=>Math.Abs(v)<=1e10))
                    throw new InvalidOperationException("Invalid pipe coordinates.");
                double start=row.Riser?a.U:a.N,end=row.Riser?b.U:b.N,along=row.Riser?p.z:p.y;
                double cross=row.Riser?a.N:a.U,other=row.Riser?b.N:b.U,center=row.Riser?p.y:p.z;
                if(Math.Abs(a.E-b.E)>.001||Math.Abs(cross-other)>.001||
                    Math.Abs(a.E-p.x)>.05||Math.Abs(cross-center)>.05)continue;
                if(along-row.Span(p)/2<Math.Min(start,end)||along+row.Span(p)/2>Math.Max(start,end))continue;
                candidates.Add(t);
            }
            if(candidates.Count!=1)throw new InvalidOperationException("Expected exactly one aligned "+layer+" pipe spanning "+p.label+". Found "+candidates.Count+".");
            var hit=candidates[0];
            if(!hit.Allowed||!(Math.Abs(hit.OutsideDiameter-row.OD)<.05)||(layer=="native"&&(hit.NominalBore!=row.Bore||
                !(hit.InsulationThickness>=0&&Math.Abs(hit.InsulationThickness-row.Insulation)<.05))))
                throw new InvalidOperationException("Check "+layer+" pipe OD, insulation thickness, nominal bore and permissions for "+p.label+".");
            return hit;
        }
        public static Contact[] Plan(Component[] drawing,Component[] desired,Point origin){
            var contacts=new List<Contact>();
            foreach(var p in desired.Where(v=>v.Training||v.Schedule!=null||Geometry.PipeFamily(v.id))){
                if(p.id=="PA8"&&p.label.StartsWith("PA9-",StringComparison.Ordinal))continue;
                var row=Geometry.Clamp(p);
                if(row==null||!row.MatchesLayout(p))
                    throw new InvalidOperationException("A verified attachment code and matching PHS layout are required. Check dimensions and riser settings.");
                var tubes=drawing.Where(v=>v.id=="pipe").Select(t=>{
                    bool vertical=t.label!=null&&t.label.StartsWith("PHS riser DN",StringComparison.Ordinal);
                    double dy=vertical?0:t.depth/2,dz=vertical?t.height/2:0;
                    string spec=row.PipeReference(p);
                    return new Tube{
                        Key=t.uid,Start=new Point(origin.E+t.x,origin.N-t.z-dy,origin.U-t.y-dz),
                        End=new Point(origin.E+t.x,origin.N-t.z+dy,origin.U-t.y+dz),
                        OutsideDiameter=t.width,
                        Allowed=t.insulated==(row.Insulation>0)&&vertical==row.Riser&&t.angle==0&&t.depth>0&&t.height>0&&
                            Dimensions.Close(vertical?t.depth:t.height,t.width)&&(row.Hanger||t.label==spec)
                    };
                });
                var pipe=Single(tubes,p,row,"PHS");
                contacts.Add(new Contact{Support=p,Drawing=row,DrawingPipe=pipe.Key});
            }
            return contacts.ToArray();
        }
        public static void Resolve(IPipeBatch api,Contact[] contacts,Dictionary<string,Member> before,Dictionary<string,string> confirmed){
            if(contacts.Length==0)return;
            if(api==null)throw new InvalidOperationException("Install the site's native pipe profile first.");
            var pipes=api.Tubes().ToArray();
            foreach(var joint in contacts){
                var p=joint.Support;
                joint.NativePipe=Single(pipes,p,joint.Drawing,"native").Key;
                Member original;string pinned;
                if(confirmed.TryGetValue(p.uid,out pinned)&&pinned!=joint.NativePipe)
                    throw new InvalidOperationException("The original native pipe changed.");
                if(!before.TryGetValue(p.uid,out original))continue;
                var attached=api.Attached(original);
                if((!String.IsNullOrEmpty(attached)&&attached!=joint.NativePipe)||(pinned!=null&&attached!=pinned))
                    throw new InvalidOperationException("Connection changed. No automatic reassignment.");
            }
        }
    }
}

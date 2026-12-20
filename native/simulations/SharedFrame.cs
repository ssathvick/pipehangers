using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace PHS.PlantLink {
 // Simulation only. Each orientation owns one real route in each host.
 // Fittings are meshes in their station's managed block, with individual BOM
 // identities. Keep their faces out of the product-to-pipe contact test.
 internal sealed partial class RunModel {
    internal readonly Dictionary<string,RunModel> FrameStations=new();
    internal readonly string[] Fittings=Array.Empty<string>();
    internal readonly double Pitch,RequestedPitch;
    internal bool Framed=>FrameStations.Count>0;
    internal static IEnumerable<RunModel> Frames(JsonElement d,JsonElement[] elements){
        Require(d.GetProperty("stage").GetString()=="Simulation only"&&elements.Length<=754&&
            elements.Select(e=>Read(e).uid).Distinct().Count()==elements.Length,"Invalid demo frame membership.");
        var groups=new List<List<JsonElement>>();
        foreach(var e in elements){
            if(Read(e).id=="pipe")groups.Add(new List<JsonElement>());
            Require(groups.Count>0,"Missing shared pipe.");
            groups.Last().Add(e);
        }
        Require(groups.Count>=1&&groups.Count<=2,"Check the number of shared pipes.");
        var axes=new HashSet<string>();
        foreach(var g in groups){
            var model=new RunModel(d,g.ToArray());
            Require(axes.Add(model.Target),"Duplicate shared pipe axis.");
            yield return model;
        }
    }
    RunModel(JsonElement d,JsonElement[] group){
        DesignId=d.GetProperty("uid").GetString();
        var settings=d.GetProperty("s");
        bool edition=settings.TryGetProperty("mountEdition",out var version);
        Require(!edition||version.GetString()=="PHS-1","Unknown demo mounting table.");
        DN=int.Parse(settings.GetProperty("nb").GetString());
        OD=d.GetProperty("od").GetDouble();Lag=d.GetProperty("insulation").GetDouble();
        Pitch=d.GetProperty("spacing").GetDouble();
        RequestedPitch=double.Parse(settings.GetProperty("framePitch").GetString(),System.Globalization.CultureInfo.InvariantCulture);
        Require(RequestedPitch>=200&&RequestedPitch<=10000&&Pitch>=RequestedPitch&&DN>0,"Check bore and station spacing.");
        Pipe=Read(group[0]);
        Vertical=Pipe.label.StartsWith("PHS riser DN",StringComparison.Ordinal);
        Target=Vertical?"frame-V":"frame-H";
        double length=Vertical?Pipe.height:Pipe.depth;
        Require(Pipe.width==OD&&(Vertical?Pipe.depth:Pipe.height)==OD&&Pipe.angle==0&&Pipe.y==0&&Pipe.z==0,"Stale pipe geometry.");
        Pipe.depth=length;
        int count=group.Count(e=>e.TryGetProperty("training",out _));
        Require(count>=1&&count<=150&&Near(length,Pitch*count+300),"Check station count and pipe length.");
        var parts=new List<Component>();var contacts=new List<Contact>();var hardware=new List<string>();
        var stamp=new List<string>{Target,Pipe.uid};
        double start=-length/2;
        int jacket=1+4*count;
        void Sleeve(double end){
            if(Lag==0)return;
            Require(jacket<group.Length&&end>start,"Missing insulation segment.");
            var e=group[jacket++];var q=Read(e);
            Require(q.id=="demo-insulation"&&q.angle==0&&Near(q.x,Pipe.x)&&Near(Vertical?q.z:q.y,0)&&
              Near(q.width,OD+2*Lag)&&Near(q.height,q.width)&&Near(e.GetProperty("innerOD").GetDouble(),OD)&&
              Near(q.depth,end-start)&&Near(Vertical?q.y:q.z,(start+end)/2),"Insulation does not match the shared run.");
        }
        for(int i=0;i<count;i++){
            var n=1+4*i;
            var child=new RunModel(d,group[n]);
            var support=child.Parts[0];var position=(i-(count-1)*.5)*Pitch;
            Require(child.Vertical==Vertical&&child.OD==OD&&child.Lag==Lag&&child.DN==DN&&
              Math.Abs(child.Pipe.x-Pipe.x)<.03&&Math.Abs(child.Pipe.y-(Vertical?position:0))<.03&&
              Math.Abs(child.Pipe.z-(Vertical?0:position))<.03,"Misaligned shared station "+support.id+".");
            var product=Read(group[n]);
            var plate=Read(group[n+1]);var rod=Read(group[n+2]);var beam=Read(group[n+3]);
            var width=Vertical?product.height:product.width;
            var mount=new Fixture(group[n],product,child,width,edition);
            Require(plate.id=="plate"&&rod.id=="rod"&&beam.id=="beam"&&plate.label==mount.Plate&&beam.label==mount.Beam,"Missing frame hardware.");
            var dir=Vertical||product.y>0?1:-1;
            var face=Vertical?product.x+product.width/2:product.y+dir*product.height/2;
            var diameter=mount.Diameter;
            var gauge=mount.Thickness;
            var drop=Math.Max(180,Math.Ceiling((OD+2*Lag)*.75));
            Require(rod.label==mount.Rod&&Near(rod.width,diameter)&&Near(rod.depth,diameter)&&Near(rod.height,drop)&&
                Near(plate.height,gauge)&&Near(plate.width,mount.PlateW)&&Near(plate.depth,mount.PlateD)&&
                Near(beam.height,64)&&Near(beam.width,mount.BeamW)&&Near(beam.depth,135),"Stale frame dimensions.");
            if(!Vertical&&(mount.Hole>0||mount.Plate=="SIM pad · PHS footprint"))
                Require(plate.depth+2*Math.Abs(plate.z-position)+59.99<=Pitch,"Increase spacing for the mounting footprint.");
            void Verify(Component q,double reach){
                Require(q.angle==(Vertical?90:0)&&Near(q.z,product.z)&&Near(Vertical?q.y:q.x,Vertical?product.y:product.x)&&
                  Near(Vertical?q.x:q.y,face+dir*reach),"Check the rod end, plate and beam interfaces.");
                hardware.Add(q.uid);
            }
            Verify(plate,gauge*.5);Verify(rod,gauge+drop*.5);Verify(beam,gauge+drop+32);
            Require((Vertical?product.height:product.depth)+2*Math.Abs((Vertical?product.y:product.z)-position)+59.99<=Pitch,"Insufficient axial spacing.");
            if(Lag>0&&support.id is ("TR" or "PTB" or "LUG")){
                var half=(Vertical?product.height:product.depth)/2+10;
                var center=Vertical?product.y:product.z;
                Sleeve(center-half);start=center+half;
            }
            support.x=Pipe.x;support.y=Vertical?0:-position;support.z=Vertical?-position:0;
            var bodies=new List<Body>(support.RunBodies);
            void Box(Component q,double w,double h,double b,double offset=0){
                double x=q.x-support.x,y=-q.z-support.y,z=-q.y-support.z;
                if(Vertical){(w,h)=(h,w);x+=offset;}else z+=offset;
                var xyz=new List<double>();
                foreach(int mask in new[]{0,1,3,2,4,5,7,6})xyz.AddRange(new[]{x+((mask&1)>0?.5:-.5)*w,y+((mask&2)>0?.5:-.5)*b,z+((mask&4)>0?.5:-.5)*h});
                bodies.Add(new Body(2,xyz.ToArray(),new[]{0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7}));
            }
            if(mount.Hole>0)bodies.Add(mount.DrilledPlate(plate,support));
            else Box(plate,plate.width,plate.height,plate.depth);
            Box(beam,beam.width,8,beam.depth,28);Box(beam,beam.width,8,beam.depth,-28);Box(beam,8,48,beam.depth);
            var vertices=new List<double>();var triangles=new List<int>();
            for(int j=0;j<24;j++){
                var a=j*Math.PI/12;var u=diameter*.5*Math.Cos(a);var v=diameter*.5*Math.Sin(a);
                foreach(var t in new[]{-drop*.5,drop*.5})vertices.AddRange(new[]{rod.x-support.x+(Vertical?t:u),-rod.z-support.y+v,-rod.y-support.z+(Vertical?u:t)});
                var m=2*j;var k=(m+2)%48;triangles.AddRange(new[]{m,k,k+1,m,k+1,m+1});
            }
            bodies.Add(new Body(0,vertices.ToArray(),triangles.ToArray()));
            support.RunBodies=bodies.ToArray();
            FrameStations.Add(support.uid,child);
            stamp.Add(support.id+support.uid+plate.uid+rod.uid+beam.uid);
            parts.Add(support);
            contacts.Add(new Contact{Support=support,Drawing=child.Seats[0].Drawing,DrawingPipe=Pipe.uid});
        }
        Sleeve(length/2);
        Require(jacket==group.Length,"Unexpected frame component.");
        Parts=parts.ToArray();Seats=contacts.ToArray();Stamp=string.Join("/",stamp);Fittings=hardware.ToArray();
        Load=FrameStations.Values.First().Load;
        Simulated=true;Allowance=FrameStations.Values.Max(s=>s.Allowance);
        foreach(var c in Seats)Attachments.Single(new[]{Route()},c.Support,c.Drawing,"PHS");
    }
 }
}

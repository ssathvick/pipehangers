using System;
using System.Collections.Generic;
using System.Text.Json;

namespace PHS.PlantLink {
 internal sealed partial class RunModel {
    // Recompute the shared demo interfaces independently of the browser bill.
    static readonly Lazy<Dictionary<string,JsonElement>> Mounts=new(()=>{
        using var stream=typeof(RunModel).Assembly.GetManifestResourceStream("PHS.frame-mounts.json");
        using var doc=JsonDocument.Parse(stream);
        var table=new Dictionary<string,JsonElement>(StringComparer.Ordinal);
        foreach(var entry in doc.RootElement.EnumerateObject())table.Add(entry.Name,entry.Value.Clone());
        return table;
    });
    private sealed class Fixture {
        internal double Diameter,Thickness,PlateW,PlateD,BeamW,Hole,Centres;
        internal string Rod,Plate="SIM bearing plate",Beam="SIM I-beam";
        internal Fixture(JsonElement e,Component product,RunModel child,double width,bool edition){
            Diameter=child.Load<=5?12:child.Load<=20?16:24;
            Thickness=Diameter==12?8:12;
            Rod="SIM rod Ø"+N(Diameter);
            PlateW=width+20;PlateD=product.depth+20;BeamW=Math.Max(240,width+60);
            var t=e.GetProperty("training");var demand=t.GetProperty("demand");
            if(!edition||child.Simulated||t.GetProperty("rev").GetInt32()!=0||t.TryGetProperty("geometry",out _))return;
            var code=demand.GetProperty("code").GetString();
            var key=code=="PA21"?product.label.Split(" · ")[0]:product.label;
            if(!Mounts.Value.TryGetValue(key,out var r))return;
            var family=r.GetProperty("code").GetString();
            if(family!=code&&!(code=="PCS"&&family.StartsWith("PCS-",StringComparison.Ordinal)))return;
            if(r.TryGetProperty("rod",out var thread)){
                int nominal=thread.GetInt32();
                if(e.TryGetProperty("thread",out var actual)&&actual.GetInt32()!=nominal)return;
                if(child.Load<=r.GetProperty("limit").GetDouble()&&(!r.TryGetProperty("radius",out var radius)||child.OD<=2*radius.GetDouble())){
                    Diameter=nominal;Rod="M"+nominal+" rod · SIM length";
                    if(r.TryGetProperty("plate",out var plate)){
                        PlateW=PlateD=plate[0].GetDouble();Thickness=plate[1].GetDouble();
                        Centres=plate[2].GetDouble();Hole=plate[3].GetDouble();
                        Plate="UA5M"+nominal.ToString("00",System.Globalization.CultureInfo.InvariantCulture)+" · demo pair";
                    }
                }
            }
            if(r.TryGetProperty("foot",out var foot)){
                PlateW=foot[0].GetDouble();PlateD=foot[1].GetDouble();
                Plate="SIM pad · PHS footprint";
            }
            if(r.TryGetProperty("flange",out var flange)&&demand.GetProperty("c").TryGetProperty("factors",out var factors)){
                var x=factors.GetProperty("x").GetDouble();
                if(x>=63&&x<=flange[1].GetDouble()){BeamW=x;Beam="SIM I-beam · flange "+N(x)+" mm";}
            }
        }
        // Four rectangular quadrants around the UA5 hole centres. Trace rays to
        // every corner so the outer edges and the face between holes stay flat.
        internal Body DrilledPlate(Component q,Component support){
            var xyz=new List<double>();var faces=new List<int>();
            double half=PlateW/2,ctr=Centres/2;
            for(int i=-1;i<=1;i+=2)for(int j=-1;j<=1;j+=2){
                var angles=new SortedSet<double>();
                for(int k=0;k<32;k++)angles.Add(k*Math.PI/16);
                foreach(var x in new[]{-ctr,half-ctr})foreach(var y in new[]{-ctr,half-ctr})
                    angles.Add((Math.Atan2(y,x)+2*Math.PI)%(2*Math.PI));
                int start=xyz.Count/3;
                foreach(var a in angles){
                    double x=Math.Cos(a),y=Math.Sin(a);
                    double edge=Math.Min((x<0?ctr:half-ctr)/Math.Abs(x),(y<0?ctr:half-ctr)/Math.Abs(y));
                    foreach(var z in new[]{-Thickness/2,Thickness/2})foreach(var r in new[]{Hole/2,edge})
                        xyz.AddRange(new[]{q.x-support.x+i*(ctr+r*x),-q.z-support.y+j*(ctr+r*y),-q.y-support.z+z});
                }
                for(int k=0;k<angles.Count;k++){
                    int a=start+4*k,b=start+4*((k+1)%angles.Count);
                    void Quad(int l,int m,int n,int o){
                        faces.AddRange(i*j>0?new[]{l,m,n,l,n,o}:new[]{l,n,m,l,o,n});
                    }
                    Quad(a,b,b+1,a+1);Quad(a+2,a+3,b+3,b+2);Quad(a,a+2,b+2,b);
                    int idx=3*(a+1),idx2=3*(b+1);
                    if(Math.Abs(xyz[idx]-q.x+support.x)>1e-7||Math.Abs(xyz[idx2]-q.x+support.x)>1e-7)
                        if(Math.Abs(xyz[idx+1]+q.z+support.y)>1e-7||Math.Abs(xyz[idx2+1]+q.z+support.y)>1e-7)
                            Quad(a+1,b+1,b+3,a+3);
                }
            }
            return new Body(2,xyz.ToArray(),faces.ToArray());
        }
    }
 }
}

using System;
using System.Collections.Generic;
using System.Linq;
using System.Text.Json;

namespace PHS.PlantLink {
 internal sealed partial class RunModel {
    internal readonly string Target="";
    internal readonly bool Vertical,Simulated,Wrapped,HotRequested;
    internal readonly double Margin;
    internal readonly string ProfileId="";
    internal readonly int ProfileRevision;
    internal readonly double ProfileSpan,ProfileAccess;
    internal readonly double Seat,Allowance=.01,ExpectedGap;
    internal readonly bool Mounted;
    internal readonly int[] BearingParts=Array.Empty<int>();
    // Catalogue insertions own separate reference pipes. A drawing with a
    // physical shared pipe still runs through the station/rod solver instead.
    internal static IEnumerable<RunModel> Models(JsonElement d){
        var parts=d.GetProperty("custom").EnumerateArray().ToArray();
        if(d.GetProperty("s").TryGetProperty("sharedFrame",out var marker)&&marker.GetString()=="1"){
            foreach(var frame in Frames(d,parts))yield return frame;
            yield break;
        }
        if(parts.Length==0||!parts.All(e=>e.TryGetProperty("training",out _))){
            yield return new RunModel(d);
            yield break;
        }
        string Id(JsonElement e)=>e.GetProperty("uid").GetString();
        Require(parts.Length<=150&&parts.Select(Id).Distinct().Count()==parts.Length,"Check catalogue occurrence IDs.");
        foreach(var part in parts.OrderBy(Id,StringComparer.Ordinal))yield return new RunModel(d,part);
    }
    RunModel(JsonElement d,JsonElement item){
        DesignId=d.GetProperty("uid").GetString();
        var p=Read(item);
        Target=p.uid;
        var training=item.GetProperty("training");
        var demand=training.GetProperty("demand");
        Simulated=training.TryGetProperty("reference",out var sourceFit);
        bool hasProfile=training.TryGetProperty("geometry",out var profile);
        if(hasProfile){
            ProfileId=profile.GetProperty("id").GetString();
            ProfileRevision=profile.GetProperty("revision").GetInt32();
            ProfileSpan=profile.GetProperty("span").GetDouble();
            ProfileAccess=profile.GetProperty("access").GetDouble();
            Require(Simulated&&ProfileId.Length==4&&ProfileId[0]=='G'&&int.TryParse(ProfileId.Substring(1),out var n)&&n>=1&&n<=222&&
                ProfileRevision>=0&&ProfileSpan>=1&&ProfileSpan<=5000&&ProfileAccess>=0&&ProfileAccess<=5000,"Check the demonstration schedule.");
        }
        bool reviewed=ProfileRevision>0;
        Require(Simulated==(reviewed||p.label.StartsWith("SIM FIT · ",StringComparison.Ordinal)),"Check the simulated fit label.");
        var fit=demand.GetProperty("fit");
        var code=demand.GetProperty("code").GetString();
        Require(code==p.id||code=="PCS"&&p.id.StartsWith("PCS-",StringComparison.Ordinal),"Unexpected product substitution.");
        p.id=code;
        OD=fit.GetProperty("od").GetDouble();Lag=fit.GetProperty("insulation").GetDouble();Load=fit.GetProperty("load").GetDouble();
        if(Simulated){
            double od=sourceFit.GetProperty("od").GetDouble(),lag=sourceFit.GetProperty("insulation").GetDouble();
            Require(od>=20&&od<=1220&&lag>=0&&lag<=200&&(od!=OD||lag!=Lag)&&
                (reviewed?p.label.StartsWith("DEMO · ",StringComparison.Ordinal)&&p.label.EndsWith(" · "+ProfileId+" R"+ProfileRevision,StringComparison.Ordinal):
                p.label=="SIM FIT · "+code+" · "+N(OD)+" / "+N(Lag)+" mm"),"Check the simulation reference and requested dimensions.");
        }
        Require(Load>0&&p.angle==0,"Check the training load and reset rotation before connecting.");
        Stamp=code+"/"+p.uid+"/"+N(p.x)+"/"+N(p.y)+"/"+N(p.z);
        DN=Geometry.Drawings.FirstOrDefault(r=>r.Hanger&&r.OD==OD)?.Bore??0;
        HotRequested=demand.TryGetProperty("wrap",out var hot)&&hot.GetBoolean();
        Wrapped=training.TryGetProperty("drawing",out var drawing);
        var sample=Dimensions.Copy(p);
        sample.Training=true;sample.label="Demo "+code;
        // Public tour fixtures only. These dimensions are never order data.
        sample.DemoMount=code switch{
            "HS"=>new double[]{445},
            "STRUT-RISER" or "STRUT-SS"=>new double[]{12,13},
            "STRUT-INCLINED"=>new double[]{20,20,20,12,13},
            "STRUT-DOUBLE"=>new double[]{20,12,13},
            "COUNTERWEIGHT"=>new double[]{20,20},
            "TR"=>new double[]{88,8,150},
            "PTB"=>new double[]{310,250,15,88,7},
            _=>null
        };
        var basis=Geometry.Clamp(sample)??throw new InvalidOperationException("No training model for "+code);
        Vertical=basis.Riser;
        bool cut=code is "TR" or "PTB" or "LUG";
        double jacket=OD+2*Lag;
        Seat=cut?OD:jacket;
        double radial=Seat/(basis.OD+(cut?0:2*basis.Insulation));
        double axial=Math.Pow(radial,.85)*Math.Pow((Load+2)/7,.18)*(cut?1+.5*Lag/jacket:1);
        double span=Math.Max(1400*axial,Math.Max(10*jacket,1400*Math.Pow(radial,.7)));
        var ruler=new Component{width=OD,height=Vertical?span:OD,depth=Vertical?OD:span,insulated=Lag>0};
        sample.Fit=new TourFit(sample,ruler,DN,OD,Lag,Load);
        Body[] reference;
        JsonElement placement=default;
        Mounted=hasProfile&&profile.TryGetProperty("mount",out placement);
        if(Mounted){
            Require(!Wrapped&&reviewed,"Mounting needs a reviewed workbook.");
            var d17=placement.EnumerateArray().Select(v=>v.GetDouble()).ToArray();
            reference=p.RunBodies=Geometry.MountBodies(code,OD,d17);
            Seat=profile.GetProperty("seat").GetDouble();
            Require(Seat==d17[3]&&ProfileSpan==d17[4]&&Lag==d17[5]&&ProfileAccess==d17[11],
                "Stale mounting dimensions.");
            ExpectedGap=d17[10];
        }else if(Wrapped){
            var row=Geometry.Clamp(p);
            Require(!Simulated&&HotRequested&&drawing.GetString()==p.label&&row!=null&&
                row.Bore==DN&&row.OD==OD&&row.Riser==Vertical&&DN is 80 or 100 or 125 or 150 or 200&&
                code is "PA3" or "PA4" or "PA6" or "RY3" or "RY4" or "RP5","Unknown steel-seat clamp.");
            bool dynamicClamp=code.StartsWith("R",StringComparison.Ordinal);
            Require(p.label==code+"-"+DN+(dynamicClamp?"-1-400":"-0-400")&&
                (!dynamicClamp||Load<=423*9.80665/1000),"Check clamp load group and rating.");
            double spacing=Vertical?Math.Min(row.G,Math.Max(row.F,Math.Ceiling(OD+2*(Lag+row.A+50)))):0;
            Margin=(Vertical?spacing/2:row.C)-row.A-OD/2-Lag;
            Require(Margin>=25-1e-7,"Insufficient clearance at pin or rod.");
            // Recheck the component table independently in the simulation host.
            var temp=demand.GetProperty("c").GetProperty("temp").GetInt32();
            Require(temp>=0&&temp<=400,"Check service temperature.");
            var bare=Dimensions.Copy(sample);
            bare.Fit=null;bare.label="Demo "+p.label;
            var length=Math.Max(3000,10*OD);
            var pipe=new Component{width=OD,height=Vertical?length:OD,depth=Vertical?OD:length};
            var selected=new TourFit(bare,pipe,DN,OD,0,Load,p.label,temp,training.GetProperty("rowLimit").GetDouble());
            bare.Fit=selected;
            var box=Geometry.Clamp(bare);
            bare.width=box.A;bare.depth=box.B;bare.height=box.C;
            Seat=OD;
            if(Vertical){
                var riser=Dimensions.Copy(p);
                riser.width=spacing;riser.height=row.E;riser.depth=OD+2*row.A;
                Require(row.MatchesLayout(riser),"Riser travel outside the drawing.");
                p.RunBodies=reference=Geometry.Build(riser);
            }else p.RunBodies=reference=Geometry.Build(bare);
        }else{
            reference=Geometry.DemoReference(sample);
            if(hasProfile)reference=Geometry.SeatProfile(code,ProfileId,reference,out BearingParts);
            p.RunBodies=sample.Fit.Resize(reference,Vertical);
        }
        // For insulated shoes the original shell contributes to the editor
        // bounding box, but the new jacket is owned by the reference pipe.
        if(sample.Fit.JacketModel){
            var shell=reference[0].XYZ;
            for(int i=0;i<shell.Length;i++)shell[i]*=i%3==1?axial:radial;
        }
        if(hasProfile&&!Mounted){
            // Keep the bore centred while changing axial extent about the connection datum.
            // The pre-resized bodies include the shell for the editor bounds only.
            var previous=Seat;
            Seat=profile.GetProperty("seat").GetDouble();
            Require(!Wrapped&&Math.Abs(Seat-((HotRequested||cut)?OD:jacket))<.00001,"Wrong profile contact surface.");
            int alongIndex=Vertical?2:1;
            double min=double.PositiveInfinity,max=double.NegativeInfinity;
            foreach(var b in reference)for(int i=alongIndex;i<b.XYZ.Length;i+=3){
                min=Math.Min(min,b.XYZ[i]);max=Math.Max(max,b.XYZ[i]);
            }
            Require(max>min,"Empty axial envelope.");
            var stretch=ProfileSpan/(max-min);
            foreach(var b in reference)for(int i=0;i<b.XYZ.Length;i++)
                b.XYZ[i]*=i%3==alongIndex?stretch:Seat/previous;
            radial*=Seat/previous;
        }
        // The scheduled demo fits all use the standard 0.01 mm check.
        if(!hasProfile && code is ("PA7" or "PA8" or "PA20" or "PCL" or "PA22"))Allowance=3*radial;
        // Meshes are defined about the connection datum. The editors store
        // the box centre. Recover the datum, preserving the occurrence anchor.
        double[] lo={double.PositiveInfinity,double.PositiveInfinity,double.PositiveInfinity};
        var hi=lo.Select(v=>-v).ToArray();
        foreach(var body in reference)for(int k=0;k<body.XYZ.Length;k++){
            lo[k%3]=Math.Min(lo[k%3],body.XYZ[k]);hi[k%3]=Math.Max(hi[k%3],body.XYZ[k]);
        }
        var dims=new[]{p.width,p.depth,p.height};
        for(int i=0;i<3;i++)Require(Math.Abs(hi[i]-lo[i]-dims[i])<.025,"Stale training mesh for "+code+".");
        double Mid(int axis)=>(lo[axis]+hi[axis])/2;
        var along=Vertical?2:1;
        double reach=2*Math.Max(Math.Abs(lo[along]),Math.Abs(hi[along]));
        Pipe=new Component{uid=p.uid+"/reference",x=p.x-Mid(0),y=p.y+Mid(2),z=p.z+Mid(1),depth=Math.Max(span,reach+20)};
        p.x=Pipe.x;p.y=-Pipe.z;p.z=-Pipe.y;
        Dimensions.Validate(p);
        var mount=new ClampDrawing(new[]{Vertical?"DEMO-V":"DEMO",p.label,"1",DN.ToString(),N(OD),N(p.width),N(p.depth),N(p.height),N(jacket),N(reach),N(Lag),"0","0"},true);
        Parts=new[]{p};Seats=new[]{new Contact{Support=p,Drawing=mount,DrawingPipe=Pipe.uid}};
        Attachments.Single(new[]{Route()},p,mount,"PHS");
    }
 }
}

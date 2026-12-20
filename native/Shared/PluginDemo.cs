using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Runtime.Serialization.Json;
using System.Runtime.Serialization;

namespace PHS.PlantLink {
    // Offline preview only. No host object, cloud channel or project store can be
    // passed to this model. The exercise file cannot grant a live approval.
    public static class PluginDemo {
        sealed class Preview : IPipeBatch {
            public Tube Line;
            string connected;
            public IEnumerable<Tube> Tubes(){yield return Line;}
            public string Attached(Member m){return connected;}
            public void Connect(Member m,Contact joint){
                if(connected!=null||joint.Support.uid!=m.Value.uid||joint.NativePipe!=Line.Key)
                    throw new InvalidDataException("Demo association failed.");
                connected=joint.NativePipe;
            }
        }
        [DataContract]
        sealed class Exercise {
            [DataMember] public string project {get;set;}
            [DataMember] public string tag {get;set;}
            [DataMember] public int revision {get;set;}
            [DataMember] public Component[] parts {get;set;}
            [DataMember] public double[] mount {get;set;}
            [DataMember] public int? nb {get;set;}
            [DataMember] public double? od {get;set;}
            [DataMember] public string size {get;set;}
            [DataMember] public double? temp {get;set;}
            [DataMember] public double? limit {get;set;}
            [DataMember] public double[] inputs {get;set;}
            [DataMember] public bool listed {get;set;}
            [DataMember] public double? load {get;set;}
            [DataMember] public double? insulation {get;set;}
        }
        static string Check(Exercise input) {
            bool pick=input.project=="PHS-PICK-V1";
            bool fitted=pick||input.project=="PHS-FIT-V1";
            bool tour=fitted||input.project=="PHS-TOUR-V1";
            if(input.parts==null||input.parts.Length!=2||!tour&&(input.project!="PHS-DEMO-V1"||
               !System.Text.RegularExpressions.Regex.IsMatch(input.tag??"",@"^(S(0[1-9]|1[0-3])|T0[1-8]|F22-[A-Z0-9-]+)$")))
                throw new InvalidDataException("Use a PHS demo input file.");
            var part=input.parts.Single(v=>v.id!="pipe");
            var pipe=input.parts.Single(v=>v.id=="pipe");
            Dimensions.Validate(part);
            part.Training=tour;
            if((tour?part.Schedule!=null||input.tag!="C-"+part.id:part.Schedule==null)||pipe.Schedule!=null||part.uid==pipe.uid||part.angle!=0||
                new[]{part,pipe}.Any(p=>p.x!=0||p.y!=0||p.z!=0))throw new InvalidDataException("Unexpected demo layout.");
            if(fitted)part.Fit=new TourFit(part,pipe,input.nb??-1,input.od??-1,input.insulation??-1,input.load??-1,
                pick?input.size??"":null,input.temp??-999,input.limit??-1,input.listed,input.inputs);
            var spec=Geometry.Clamp(part);
            if(!tour&&spec!=null&&(spec.FamilyCase!=(input.tag=="F22-"+part.id)))throw new InvalidDataException("Invalid family case.");
            if(spec!=null&&spec.FamilyCase)part.DemoFamily=true;
            if(spec!=null&&spec.Special)part.DemoMount=input.mount??new double[0];
            if(spec==null||spec.Approval!=input.revision||!spec.Envelope||Geometry.Build(part).Length<2)
                throw new InvalidDataException("Check the demo revision and geometry.");
            var line=new Preview{Line=new Tube{
                Key="Simulated pipe "+input.tag,Allowed=true,OutsideDiameter=pipe.width,NominalBore=spec.Bore,
                InsulationThickness=spec.Insulation,
                Start=spec.Riser?new Point(0,0,-pipe.height/2):new Point(0,-pipe.depth/2,0),
                End=spec.Riser?new Point(0,0,pipe.height/2):new Point(0,pipe.depth/2,0)
            }};
            var plan=Attachments.Plan(input.parts,new[]{part},new Point(0,0,0));
            var item=new Member("demo",part);
            var current=new Dictionary<string,Member>{{part.uid,item}};
            Attachments.Resolve(line,plan,current,new Dictionary<string,string>());
            line.Connect(item,plan.Single());
            Attachments.Resolve(line,plan,current,new Dictionary<string,string>{{part.uid,line.Line.Key}});
            string size=spec.Bore>0?"DN "+spec.Bore:"Custom";
            if(fitted)size+=String.Format(System.Globalization.CultureInfo.InvariantCulture,
                "   OD {0:0.##} mm   Insulation {1:0.##} mm   Demo load {2:0.##} kN",spec.OD,spec.Insulation,input.load);
            return input.tag+"    "+part.label+(pick?"    Catalogue screen":"    R"+spec.Approval)+"    "+size+"    Connected";
        }
        public static string[] Run(string file){
            using(var stream=File.OpenRead(file)){
                if(stream.Length>262144)throw new InvalidDataException("Demo inputs exceed 256 KB.");
                var rows=(Exercise[])new DataContractJsonSerializer(typeof(Exercise[])).ReadObject(stream);
                if(rows==null||rows.Length<1||rows.Length>99||rows.Select(r=>r.tag).Distinct().Count()!=rows.Length)
                    throw new InvalidDataException("Expected between 1 and 99 unique demo records.");
                return rows.Select(Check).ToArray();
            }
        }
    }
}

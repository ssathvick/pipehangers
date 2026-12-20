using System;
using System.IO;
using System.Linq;
using System.Text.Json;
using System.Threading.Tasks;
using PHS.PlantLink;

// Same runner in the standalone .NET harness and in WebAssembly. It only receives
// server-built support/pipe pairs. There is no user session, device or live model.
public static class DemoExercise
{
    public static readonly string[] Hosts={"Plant","E3D","Smart"};
    static readonly string[] Refusals={"datum","diameter","bore","drawing insulation","native insulation",
        "missing","overlap","off-axis","insufficient span","manual","two-references","replaced"};
    // Cross-section test on the host's actual saved triangles. Check projected
    // edges as well as interiors, so a chord crossing the pipe cannot pass merely
    // because its vertices are outside. This concerns the bare run, not lagging.
    static void CheckMount(ClampDrawing spec,Tube pipe,Body[] model,bool tour=false,TourFit fit=null){
        if((!tour&&spec.Mounting==null&&model.Length<8)||Math.Abs(pipe.OutsideDiameter-spec.OD)>.001)
            throw new InvalidDataException("Missing mounted support geometry.");
        double closest=double.PositiveInfinity;
        int across=spec.Riser?1:2;
        foreach(var body in model){
            var xyz=body.XYZ;
            var indices=body.Triangles;
            for(int t=0;t<indices.Length;t+=3){
                int sign=0;
                for(int k=0;k<3;k++){
                    int i=indices[t+k]*3,j=indices[t+(k+1)%3]*3;
                    double x=xyz[i],y=xyz[i+across],dx=xyz[j]-x,dy=xyz[j+across]-y;
                    double length=dx*dx+dy*dy;
                    double u=length==0?0:Math.Clamp(-(x*dx+y*dy)/length,0,1);
                    double d=(x+u*dx)*(x+u*dx)+(y+u*dy)*(y+u*dy);
                    closest=Math.Min(d,closest);
                    double cross=x*dy-y*dx;
                    if(Math.Abs(cross)>1e-7)sign+=Math.Sign(cross);
                }
                if(Math.Abs(sign)==3)throw new InvalidDataException("A face crosses the pipe centreline.");
            }
        }
        if(fit!=null&&Math.Abs(pipe.InsulationThickness-fit.Lag)>.001)throw new InvalidDataException("Wrong insulation on host readback.");
        double seat=spec.FamilyCase&&spec.Family!="TR"&&spec.Family!="PTB"?spec.D:spec.OD;
        double gap=Math.Sqrt(closest)-(fit?.Seat??seat)/2;
        if(spec.Mounting!=null)gap=Math.Sqrt(closest)-spec.D/2-spec.Mounting[10];
        double allowance=tour&&(spec.Code=="Demo PA7"||spec.Code=="Demo PA8"||spec.Code=="Demo PA20"||
                spec.Code=="Demo PCL"||spec.Code=="Demo PA22")?3*(fit?.Radial??1):.01;
        if(fit!=null&&fit.Pick!=null)allowance=Math.Max(.01,fit.AllowedGap);
        if(!(gap>=-.01&&gap<=allowance))throw new InvalidDataException("Mount clearance at pipe surface "+gap.ToString("F3")+" mm.");
    }
    static Component ReadPart(JsonElement e){
        string Text(string k)=>e.GetProperty(k).GetString();
        double Number(string k)=>e.GetProperty(k).GetDouble();
        return new Component{uid=Text("uid"),label=Text("label"),id=Text("id"),material=Text("material"),
            x=Number("x"),y=Number("y"),z=Number("z"),width=Number("width"),height=Number("height"),
            depth=Number("depth"),angle=Number("angle"),insulated=e.TryGetProperty("insulated",out var lag)&&lag.GetBoolean(),
            Schedule=e.TryGetProperty("approvedSchedule",out var value)?value.GetString():null};
    }
    public static async Task<int> Check(string host,JsonElement packet,Action<Component,Tube,Body[]> capture=null){
        if(!Hosts.Contains(host))throw new ArgumentException("Unknown simulator.");
        var row=new Revision{parts=packet.GetProperty("parts").EnumerateArray().Select(ReadPart).ToArray()};
        var support=row.parts.Single(v=>v.id!="pipe");
        string project=packet.GetProperty("project").GetString();
        bool pick=project=="PHS-PICK-V1";
        support.Training=pick||project=="PHS-TOUR-V1"||project=="PHS-FIT-V1";
        if(support.Training){
            if(row.parts.Length!=2||row.parts.Any(v=>v.Schedule!=null||v.x!=0||v.y!=0||v.z!=0)||support.id!=packet.GetProperty("code").GetString()||
               packet.GetProperty("tag").GetString()!="C-"+support.id)throw new InvalidDataException("Invalid gallery pair.");
        }else if(row.parts.Length!=2||String.IsNullOrEmpty(support.Schedule)||support.Schedule.Split(',')[1]!=support.label)
            throw new InvalidDataException("Expected one approved demo support and one pipe.");
        if(!support.Training&&project!="PHS-DEMO-V1")throw new InvalidDataException("Expected an isolated exercise.");
        if(pick||project=="PHS-FIT-V1"){
            support.Fit=new TourFit(support,row.parts.Single(v=>v.id=="pipe"),packet.GetProperty("nb").GetInt32(),
                packet.GetProperty("od").GetDouble(),packet.GetProperty("insulation").GetDouble(),packet.GetProperty("load").GetDouble(),
                pick?packet.GetProperty("size").GetString()??"":null,pick?packet.GetProperty("temp").GetDouble():0,
                pick?packet.GetProperty("limit").GetDouble():0,pick&&packet.GetProperty("listed").GetBoolean(),
                pick&&packet.TryGetProperty("inputs",out var flags)?flags.EnumerateArray().Select(v=>v.GetDouble()).ToArray():null);
        }
        var spec=Geometry.Clamp(support);
        if(!support.Training&&spec.FamilyCase){
            if(Geometry.Build(support).Length!=2||packet.GetProperty("tag").GetString()!="F22-"+support.id||
               packet.GetProperty("code").GetString()!=support.id||packet.GetProperty("revision").GetInt32()!=spec.Approval||
               !support.label.StartsWith("F22 "+support.id+" "+packet.GetProperty("size").GetString()+" #",StringComparison.Ordinal)||
               packet.GetProperty("vertical").GetBoolean()!=spec.Riser||packet.GetProperty("nb").GetInt32()!=spec.Bore||
               !Dimensions.Close(packet.GetProperty("od").GetDouble(),spec.OD)||
               !Dimensions.Close(packet.GetProperty("insulation").GetDouble(),spec.Insulation))
                throw new InvalidDataException("Mismatched family selection or live geometry.");
            support.DemoFamily=true;
        }
        if(spec.Special){
            if(!support.Training&&Geometry.Build(support).Length!=2)throw new InvalidDataException("Unexpected live interface change.");
            support.DemoMount=packet.GetProperty("mount").EnumerateArray().Select(n=>n.GetDouble()).ToArray();
        }
        void Inspect(Component owner,Tube pipe,Body[] model){
            if(spec.Mounting!=null)CheckMount(spec,pipe,model,false);
            if(support.Training){
                if(model.Length<2||model.Any(b=>b.XYZ.Length<9||b.XYZ.Any(x=>!double.IsFinite(x))||b.Triangles.Length<3))
                    throw new InvalidDataException("Missing model geometry.");
                CheckMount(spec,pipe,model,true,support.Fit);
            }else if(spec.Special)CheckMount(spec,pipe,model);
            else if(spec.FamilyCase){
                // The host readback is a fresh component, without in-process flags.
                if(!support.DemoFamily||model.Length<3||model.Any(b=>b.XYZ.Length<9||b.XYZ.Any(x=>!double.IsFinite(x))||b.Triangles.Length<3))
                    throw new InvalidDataException("Missing approved demo model.");
                int axis=spec.Riser?2:1;
                double limit=(spec.Riser?spec.C:spec.B)/2+.01;
                foreach(var body in model)for(int k=axis;k<body.XYZ.Length;k+=3)
                    if(Math.Abs(body.XYZ[k])>limit)throw new InvalidDataException("Demo body exceeds axial clearance.");
                CheckMount(spec,pipe,model,true);
            }
            // Host readback has geometry and placement but drops the transient
            // training flags. Carry only the validated display context forward.
            if(support.Training){
                owner=Dimensions.Copy(owner);
                owner.Training=true;owner.Fit=support.Fit;owner.DemoMount=support.DemoMount;
            }
            capture?.Invoke(owner,pipe,model);
        }
        foreach(var scenario in new[]{"ok"}.Concat(Refusals)){
            try{await ConnectionsTest.Case(host,support.label,scenario,support.Schedule,row,scenario=="ok"?Inspect:null);}
            catch(Exception ex){throw new Exception(host+" "+support.label+" / "+scenario+": "+ex.Message,ex);}
        }
        return Refusals.Length;
    }
#if !PHS_BROWSER
    public static async Task Audit(string file){
        using var doc=JsonDocument.Parse(File.ReadAllBytes(file));
        var rows=doc.RootElement.EnumerateArray().ToArray();
        int errors=0;
        foreach(var host in Hosts){
            int checks=0;
            foreach(var row in rows){
                try{checks+=await Check(host,row);}
                catch(Exception e){errors++;Console.WriteLine("FAIL "+host+" "+row.GetProperty("size").GetString()+" "+e.Message);}
            }
            Console.WriteLine("TOTAL "+host+" "+checks/Refusals.Length+" connected "+checks+" refused");
        }
        if(errors>0)throw new InvalidDataException(errors+" failed connections");
    }
#endif
    public static async Task Run(string file){
        using var doc=JsonDocument.Parse(File.ReadAllBytes(file));
        var rows=doc.RootElement.EnumerateArray().ToArray();
        if(rows.Length<1||rows.Length>99||rows.Select(x=>x.GetProperty("tag").GetString()).Distinct().Count()!=rows.Length)
            throw new InvalidDataException("Expected 1 to 99 distinct exercise records.");
        foreach(var host in Hosts){
            int checks=0;
            foreach(var row in rows){
                int count=await Check(host,row);
                checks+=count;
                Console.WriteLine("PASS "+host+" "+row.GetProperty("tag").GetString()+" association, geometry, save, readback and "+count+" refusal checks");
            }
            Console.WriteLine("TOTAL "+host+" "+rows.Length+" connected "+checks+" refused");
        }
    }
}

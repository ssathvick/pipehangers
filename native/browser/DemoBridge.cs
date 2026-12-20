using System;
using System.IO;
using System.Text.Json;
using System.Threading.Tasks;
using System.Runtime.InteropServices.JavaScript;
using System.Runtime.Versioning;
using PHS.PlantLink;

[SupportedOSPlatform("browser")]
public static partial class DemoBridge
{
    public static void Main(){}
    // Keep the simulated association in host millimetres. The optional catalogue
    // illustration uses its own aspect ratio and never enters the contact solver.
    static void Meshes(BinaryWriter binary,Body[] bodies){
        binary.Write(bodies.Length);
        foreach(var body in bodies){
            binary.Write(body.Finish);binary.Write(body.XYZ.Length);binary.Write(body.Triangles.Length);
            foreach(double v in body.XYZ)binary.Write((float)v);
            foreach(int v in body.Triangles)binary.Write(v);
        }
    }
    static string Capture(Component support,Tube pipe,Body[] bodies){
        using var stream=new MemoryStream();
        using var writer=new BinaryWriter(stream);
        writer.Write(1);
        foreach(var v in new[]{support.x,support.y,support.z,pipe.Start.E,pipe.Start.N,pipe.Start.U,
            pipe.End.E,pipe.End.N,pipe.End.U,pipe.OutsideDiameter,pipe.InsulationThickness})writer.Write((float)v);
        Meshes(writer,bodies);
        if(support.Training){
            Meshes(writer,support.Fit!=null&&support.Fit.Pick!=null?Geometry.DemoReference(support):bodies);
            return Convert.ToBase64String(stream.ToArray());
        }
        var shape=Dimensions.Copy(support);
        shape.Schedule=null;
        shape.Training=false;
        shape.label="Catalogue illustration";
        using var raw=typeof(DemoBridge).Assembly.GetManifestResourceStream("PHS.illustrations.json");
        using var library=JsonDocument.Parse(raw);
        if(!library.RootElement.TryGetProperty(shape.id,out var template)){
            // PA2 and PA3 are drawn parametrically, including their original fasteners.
            Meshes(writer,bodies);
            return Convert.ToBase64String(stream.ToArray());
        }
        var extent=template.GetProperty("extent");
        shape.width=extent[0].GetDouble()*100;
        shape.depth=extent[1].GetDouble()*100;
        shape.height=extent[2].GetDouble()*100;
        Meshes(writer,Geometry.Build(shape));
        return Convert.ToBase64String(stream.ToArray());
    }
    [JSExport]
    public static Task<string> AssemblyRun(string command) => RunWorkspace.Handle(command);
    [JSExport]
    public static async Task<string> Check(string host,string packet){
        using var doc=JsonDocument.Parse(packet);
        try{
            string scene=null;
            var checks=await DemoExercise.Check(host,doc.RootElement,(support,pipe,bodies)=>scene=Capture(support,pipe,bodies));
            if(scene==null)throw new InvalidDataException("No host readback.");
            return checks+"|"+scene;
        }
        catch(Exception ex){return ex.Message;}
    }
}

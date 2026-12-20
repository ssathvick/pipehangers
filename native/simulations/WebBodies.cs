using System;
using System.Linq;
using System.IO;
using System.IO.Compression;
using System.Collections.Generic;
using System.Text.Json;
using PHS.PlantLink;

// Serialize the actual plug-in surfaces for the Three.js assembly viewer.
// Reuse normalized topology and store each body's affine bounds. Riser E and F
// affect only up and east respectively. Verify the midpoint and both limits.
public sealed class WebBodies {
    readonly List<int[]> shapes=new(),arrays=new();
    readonly Dictionary<string,int> columns=new();
    int Index(int[] data){
        string k=Convert.ToBase64String(System.Runtime.InteropServices.MemoryMarshal.AsBytes(data.AsSpan()));
        if(!columns.TryGetValue(k,out int i)){
            i=arrays.Count;columns.Add(k,i);arrays.Add(data);
        }
        return i;
    }
    readonly Dictionary<string,int> keys=new();
    readonly Dictionary<string,object> models=new();
    static double[] Bounds(Body b){
        var min=new[]{double.PositiveInfinity,double.PositiveInfinity,double.PositiveInfinity};
        var max=new[]{double.NegativeInfinity,double.NegativeInfinity,double.NegativeInfinity};
        for(int i=0;i<b.XYZ.Length;i++){
            int j=i%3;min[j]=Math.Min(min[j],b.XYZ[i]);max[j]=Math.Max(max[j],b.XYZ[i]);
        }
        return min.Concat(max.Zip(min,(a,c)=>a-c)).ToArray();
    }
    double[] Instance(Body b,Body end,Body mid){
        var lo=Bounds(b);
        var hi=end==null?lo:Bounds(end);
        var vertices=new int[b.XYZ.Length];
        for(int i=0;i<b.XYZ.Length;i++){
            int j=i%3;
            double fraction=lo[j+3]==0?0:(b.XYZ[i]-lo[j])/lo[j+3];
            vertices[i]=(int)Math.Floor(fraction*1000000+.50001);
            double actual=vertices[i]/1000000.0;
            double low=lo[j]+actual*lo[j+3],high=hi[j]+actual*hi[j+3];
            if(Math.Abs(low-b.XYZ[i])>.003||end!=null&&
               (Math.Abs(high-end.XYZ[i])>.003||Math.Abs((low+high)/2-mid.XYZ[i])>.003))
                throw new Exception("Riser transform or vertex precision mismatch");
        }
        var shape=new int[4];
        for(int j=0;j<3;j++){
            var axis=new int[vertices.Length/3];
            for(int i=0;i<axis.Length;i++)axis[i]=vertices[i*3+j];
            shape[j]=Index(axis);
        }
        shape[3]=Index(b.Triangles);
        string key=String.Join(",",shape);
        if(!keys.TryGetValue(key,out int n)){n=shapes.Count;keys.Add(key,n);shapes.Add(shape);}
        return new double[]{n,b.Finish}.Concat(lo).Concat(end==null?Array.Empty<double>():hi).Select(v=>Math.Round(v,7)).ToArray();
    }
    public void Add(string code,Component p,ClampDrawing row=null){
        var model=Geometry.Build(p);
        Body[] large=null,middle=null;
        if(row!=null&&row.Riser){
            var copy=Dimensions.Copy(p);
            copy.width=row.G;copy.height=row.D;large=Geometry.Build(copy);
            copy.width=(row.F+row.G)/2;copy.height=(row.E+row.D)/2;middle=Geometry.Build(copy);
        }
        var parts=model.Select((shape,i)=>Instance(shape,large?[i],middle?[i])).ToArray();
        models.Add(code,new {id=p.id,offset=Attachments.SymbolOffset(p),box=new[]{p.width,p.height,p.depth},
          max=large!=null?new[]{row.G,row.D}:null,parts});
    }
    public void Save(string path){
        if(models.Count!=4962)throw new Exception("Incomplete assembly library");
        using var stream=new GZipStream(File.Create(path),CompressionLevel.SmallestSize);
        JsonSerializer.Serialize(stream,new {shapes,arrays,models});
        Console.WriteLine("PASS "+models.Count+" web models, "+shapes.Count+" reusable shapes, vertices within 0.003 mm of native graphics");
    }
}

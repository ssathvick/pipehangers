using System;
using System.IO;
using System.Linq;
using System.Text.Json;

namespace PHS.PlantLink {
    // Available only to the workbook simulation. Never changes catalogue
    // selections, native connection eligibility, or the source Blender art.
    public static partial class Geometry {
        static class DemoSeats {
            internal static readonly JsonElement Library=Load();
            static JsonElement Load(){
                using var stream=Data("demo-seats.json");
                using var json=JsonDocument.Parse(stream);
                return json.RootElement.Clone();
            }
        }
        internal static Body[] SeatProfile(string code,string id,Body[] original,out int[] contacts){
            contacts=Array.Empty<int>();
            if(!DemoSeats.Library.TryGetProperty(code,out var layer))return original;
            if(!layer.GetProperty("cases").EnumerateArray().Any(k=>k.GetString()==id)||
               layer.GetProperty("count").GetInt32()!=original.Length)
                throw new InvalidDataException("Unexpected workbook seat or Blender assembly.");
            var moves=layer.GetProperty("moves").EnumerateArray().Select(z=>z.GetDouble()).ToArray();
            if(code=="PA8"){
                if(moves.Length!=original.Length)throw new InvalidDataException("Check grip hardware.");
                var result=original.Select(CloneArt).ToArray();
                for(int j=0;j<moves.Length;j++){
                    var v=result[j].XYZ;
                    for(int k=2;k<v.Length;k+=3)v[k]+=moves[j];
                }
                contacts=new[]{0,9}; // crown and backing plate
                return result;
            }
            var liners=layer.GetProperty("inserts").EnumerateArray().Select(insert=>{
                var part=original[insert.GetProperty("part").GetInt32()];
                var v=insert.GetProperty("vertices").EnumerateArray().Select(x=>x.GetDouble()).ToArray();
                if(v.Length!=part.XYZ.Length)throw new InvalidDataException("Check liner topology.");
                return new Body(6,v,(int[])part.Triangles.Clone());
            }).ToArray();
            if(liners.Length!=(code=="PCL"?4:2))throw new InvalidDataException("Missing split liner.");
            contacts=Enumerable.Range(original.Length,liners.Length).ToArray();
            return original.Concat(liners).ToArray();
        }
    }
}

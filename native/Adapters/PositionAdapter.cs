using System;
using System.Linq;
using System.Reflection;

namespace PHS.PlantLink
{
    // Only allow a readable coordinate triple and a factory for a detached value.
    // Mutating a live Position instance could bypass the host's setter and validation.
    public sealed class PositionAdapter : ITarget
    {
        readonly Func<string> identity;
        readonly Func<object> read;
        readonly Action<object> write;
        readonly Func<string[]> fields;
        readonly Action<string,string> set;
        readonly PropertyInfo[] axes;
        readonly Func<double[],object> create;
        readonly double scale;
        public string Key {get;private set;}
        public PositionAdapter(Func<string> objectKey, Func<object> position, Action<object> store, double mmPerUnit,
            Func<string[]> metadata,Action<string,string> update) {
            Key=objectKey();identity=objectKey;read=position;write=store;
            scale=mmPerUnit;fields=metadata;set=update;
            if(String.IsNullOrWhiteSpace(Key)||!(scale==1||scale==1000)||((metadata==null)!=(update==null)))
                throw new InvalidOperationException("Check object identity, units and field profile.");
            var type=read().GetType();
            var triples=new []{new[]{"X","Y","Z"},new[]{"East","North","Up"},new[]{"Easting","Northing","Elevation"}};
            axes=triples.Select(row=>row.Select(n=>type.GetProperty(n)).ToArray())
                .FirstOrDefault(row=>row.All(a=>a!=null&&a.CanRead&&a.PropertyType==typeof(double)));
            var signature=new[]{typeof(double),typeof(double),typeof(double)};
            var ctor=type.GetConstructor(signature);
            var factory=type.GetMethod("Create",BindingFlags.Static|BindingFlags.Public,null,signature,null);
            if(axes==null||(ctor==null&&(factory==null||factory.ReturnType!=type)))
                throw new InvalidOperationException("This host position type requires a site adapter. No model changes.");
            create=v=>ctor!=null?ctor.Invoke(v.Cast<object>().ToArray()):factory.Invoke(null,v.Cast<object>().ToArray());
            var test=Coordinates(create(new[]{0.31,0.72,-0.59}));
            if(!test.Near(new Point(0.31*scale,0.72*scale,-0.59*scale)))
                throw new InvalidOperationException("Position construction changed the coordinate order.");
        }
        Point Coordinates(object value) {
            var v=axes.Select(p=>(double)p.GetValue(value,null)*scale).ToArray();
            return new Point(v[0],v[1],v[2]);
        }
        public Point Read() {
            if(Key!=identity())throw new InvalidOperationException("Object identity changed.");
            var p=Coordinates(read());
            if(fields==null)return p;
            var f=fields();
            if(f==null||f.Length!=2||f.Any(x=>x==null))
                throw new InvalidOperationException("The project needs two writable PHS text properties.");
            return new Point(p.E,p.N,p.U,f[0],f[1]);
        }
        public void Write(Point expected,Point desired) {
            if(!Read().Same(expected))throw new InvalidOperationException("Native object changed during exchange.");
            if(!expected.Near(desired)) {
                var value=create(new[]{desired.E/scale,desired.N/scale,desired.U/scale});
                if(!Coordinates(value).Near(desired))throw new InvalidOperationException("Unexpected host position conversion.");
                write(value);
            }
            if(fields!=null&&(expected.Mark!=desired.Mark||expected.Grade!=desired.Grade))
                set(desired.Mark,desired.Grade);
        }
    }
}

using System;
using System.Collections;
using System.Linq;
using Ingr.SP3D.Common.Client;
using Ingr.SP3D.Common.Client.Services;
using Ingr.SP3D.Common.Middle;
using Ingr.SP3D.Common.Middle.Services;
using PHS.PlantLink;

namespace PHS.Smart3D
{
    public sealed class LinkCommand : BaseModalCommand
    {
        static LinkWindow window;
        // Configure from the site's approved Smart 3D startup extension.
        public static Func<ISmartCatalog> Profile {get;set;}
        public override void OnStart(int instanceId,object argument) {
            if(window!=null&&!window.IsDisposed){window.Activate();return;}
            window=new LinkWindow("Smart 3D","Native positions in metres. Review and commit staged writes in the host.",Select,()=>true,false,project=>new SmartStore(project,Profile==null?null:Profile()));
            window.Show();
        }
        const string Schema="IJUAPHSLink";
        static ITarget Select(bool mapped) {
            var objects=((IEnumerable)ClientServiceProvider.SelectSet.SelectedObjects).Cast<BusinessObject>().ToArray();
            if(objects.Length!=1) throw new InvalidOperationException("Select one existing Smart 3D support.");
            var part=objects[0];
            var point=new[]{"Position","Origin","Location"}.Select(n=>part.GetType().GetProperty(n))
                .FirstOrDefault(p=>p!=null&&p.GetGetMethod()!=null&&p.GetSetMethod()!=null);
            if(point==null) throw new InvalidOperationException("Select a support with a writable Position, Origin or Location. Constrained objects are excluded.");
            dynamic target=part;
            Func<string> identity=()=>Convert.ToString(target.ObjectID);
            Func<string[]> read=null;
            Action<string,string> write=null;
            if(mapped) {
                read=()=>new string[]{target.GetPropertyValue(Schema,"PHSPart").PropValue,
                                      target.GetPropertyValue(Schema,"PHSGrade").PropValue};
                write=(a,b)=>{
                    target.SetPropertyValue(a,Schema,"PHSPart");
                    target.SetPropertyValue(b,Schema,"PHSGrade");
                };
            }
            // Do not commit or abort the editor's shared transaction. User reviews pending
            // changes before the site-specific compute and commit step.
            return new PositionAdapter(identity,()=>point.GetValue(part,null),
                value=>point.SetValue(part,value,null),1000,read,write);
        }
    }
}

using System;
using System.Windows.Forms;
using Aveva.ApplicationFramework;
using Aveva.ApplicationFramework.Presentation;
using Aveva.Core.Presentation;
using Aveva.Core.Database;
using PHS.PlantLink;

namespace PHS.E3D
{
    public sealed class Addin : IAddin
    {
        public string Name {get{return "PHS Plant Link";}}
        public string Description {get{return "Map current MODEL elements to a PHS Draw or CAD project";}}
        // Assign the approved site adapters from the MODEL startup extension.
        public static Func<DbElement,IPipeProfile> PipeProfile {get;set;}
        public static Func<DbElement,IMeshProfile> MeshProfile {get;set;}
        LinkWindow window;
        public void Start(ServiceManager serviceManager) {
            window=new LinkWindow("AVEVA E3D","Owner POS in mm. Only use an aligned, fixed owner.",Select,()=>true,false,OpenAssembly);
            window.FormClosing+=Minimize;
            window.Show();
        }
        void Minimize(object sender,FormClosingEventArgs e) {
            if(e.CloseReason==CloseReason.UserClosing) {e.Cancel=true;window.WindowState=FormWindowState.Minimized;}
        }
        public void Stop() {
            if(window!=null) {window.FormClosing-=Minimize;window.Close();window=null;}
        }
        static IAssemblyStore OpenAssembly(string project) {
            var owner=CurrentElement.Element;
            if(owner.ElementType!=DbElementTypeInstance.EQUIPMENT)
                throw new InvalidOperationException("Select a dedicated aligned EQUI owner for the coordination boxes.");
            var mdb=MDB.CurrentMDB;
            return new E3DStore(project,owner,DbElementTypeInstance.BOX,
                name=>DbAttribute.GetDbAttribute(name),()=>Object.Equals(MDB.CurrentMDB,mdb),
                ()=>mdb.SaveWork("PHS Plant Link managed supports"),
                PipeProfile==null?null:PipeProfile(owner),MeshProfile==null?null:MeshProfile(owner));
        }
        static ITarget Select(bool mapped) {
            DbElement element=CurrentElement.Element;
            // Capture the element once. A later current-element change cannot redirect writes.
            dynamic target=element;
            var pos=DbAttributeInstance.POS;
            var reference=DbAttribute.GetDbAttribute("REFNO");
            var owner=DbAttribute.GetDbAttribute("OWNER");
            Func<string> identity=()=>element.GetAsString(reference)+" / "+element.GetAsString(owner);
            Func<string[]> read=null;
            Action<string,string> write=null;
            if(mapped) {
                var label=DbAttribute.GetDbAttribute(":PHSPART");
                var grade=DbAttribute.GetDbAttribute(":PHSGRADE");
                read=()=>new string[]{element.GetAsString(label),element.GetAsString(grade)};
                write=(a,b)=>{element.SetAttribute(label,a);element.SetAttribute(grade,b);};
            }
            return new PositionAdapter(identity,()=>target.GetPosition(pos),
                value=>target.SetAttribute(pos,(dynamic)value),1,read,write);
        }
    }
}

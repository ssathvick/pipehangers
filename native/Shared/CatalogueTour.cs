using System;
using System.Linq;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Collections.Generic;
using System.Globalization;

namespace PHS.PlantLink {
    // Lives only on a simulation reader's in-memory components. This is a
    // display transformation, never a capacity, rating or live schedule.
    internal sealed class TourFit {
        internal readonly double Radial,Axial,Seat,OD,Lag,Span;
        internal readonly int DN;
        internal readonly bool JacketModel;
        internal readonly string Pick;
        internal readonly double[] Shape;
        internal readonly double AllowedGap;
        // Isolated from the project transport. All three adapters and the offline
        // preview recheck the published row before building a selected size.
        static class Selection {
            internal static readonly Dictionary<string,string[]> Rows=Load();
            static Dictionary<string,string[]> Load(){
                var rows=new Dictionary<string,string[]>(StringComparer.Ordinal);
                using(var data=typeof(Geometry).Assembly.GetManifestResourceStream("PHS.demo-sizes.csv"))
                using(var input=new StreamReader(data)){
                    string line;
                    while((line=input.ReadLine())!=null){
                        var cells=line.Split(',');
                        rows.Add(cells[0],cells);
                    }
                }
                return rows;
            }
        }
        internal readonly bool Item;
        static double[] CheckItem(string[] cell,double[] inputs,int dn,double od,double lag,double load,double temp,double limit){
            if(inputs==null||inputs.Length!=4||inputs.Any(v=>!InRange(v,0,10000))||
               (inputs[3]!=0&&inputs[3]!=1)||!InRange(temp,-196,600)||temp!=Math.Round(temp)||
               (Number(cell[3])!=0&&(Number(cell[3])!=dn||Number(cell[4])!=od))||
               lag>Number(cell[5])||temp<Number(cell[6])||temp>Number(cell[7])||
               (inputs[2]!=0&&inputs[2]!=Number(cell[9])))
                throw new InvalidDataException("Outside the PHS component schedule.");
            double x=inputs[0],y=inputs[1],cap=Number(cell[8]);
            var box=cell.Skip(11).Take(3).Select(Number).ToArray();
            var a=cell.Skip(14).Select(Number).ToArray();
            bool valid=load>0;
            switch(cell[10]){
                case "basic": break;
                case "height":case "span":case "radius":case "clevis":valid&=x==a[0];break;
                case "length":valid&=x>a[0];box[1]=x;break;
                case "flange":valid&=x>=63&&x<=a[0];box[0]=x;break;
                case "spring":
                    double delta=a[1]*x/1000,cold=load+(inputs[3]>0?-delta:delta);
                    valid&=x<=a[2]&&y<=100&&load>=a[0]&&cold>=a[0]-1e-10&&cold<=cap+1e-10&&delta<=load*y/100+1e-10;
                    break;
                case "constant":
                    int i=Math.Max(0,(int)Math.Ceiling((x+Math.Max(25,x/10))/10)-4);
                    if(i>=a.Length||a[i]<load)throw new InvalidDataException("Insufficient constant travel.");
                    while(i+1<a.Length&&a[i+1]>=load)i++;
                    cap=a[i];break;
                case "strut":
                    int col=1+(int)Math.Ceiling(x/1000);
                    valid&=x>=a[0]&&x<=a[1]&&col>=2&&col<a.Length;
                    cap=valid?a[col]:0;box[1]=x;break;
                case "short":valid&=x>=a[0]&&x<=a[1];box[1]=x;break;
                case "brace":valid&=x<=70&&1000*load>=a[0]&&a[0]+x*a[1]<=cap*1000+1e-8;break;
                case "slide":
                    valid&=load>=a[0]&&Math.Max(x,y)<=37.5;
                    box[0]+=25*Math.Max(0,Math.Ceiling(x/12.5)-1);
                    box[2]+=25*Math.Max(0,Math.Ceiling(y/12.5)-1);break;
                default:throw new InvalidDataException("Unknown component rule.");
            }
            if(!valid||Math.Abs(limit-cap)>1e-9||!(limit>0&&load<=cap))
                throw new InvalidDataException("PHS component rating or input mismatch.");
            return box;
        }
        static double Number(string s){return double.Parse(s,CultureInfo.InvariantCulture);}
        internal TourFit(Component support,Component pipe,int dn,double od,double lag,double load,string pick=null,double temp=0,double limit=0,bool listed=false,double[] inputs=null){
            if(!support.Training||support.Schedule!=null||!InRange(od,20,1220)||
               !InRange(lag,0,200)||!InRange(load,0,250))
                throw new InvalidDataException("Invalid diameter, insulation or training load.");
            var original=Geometry.Clamp(support);
            var nominal=Geometry.Drawings.FirstOrDefault(d=>d.Hanger&&d.OD==od);
            bool largeRoller=pick!=null&&(support.id=="PR1"||support.id=="PR3")&&
                ((dn==1050&&od==1066.8)||(dn==1200&&od==1219.2));
            if(!largeRoller&&dn!=(nominal==null?0:nominal.Bore))throw new InvalidDataException("Unexpected demo bore.");
            DN=dn;OD=od;Lag=lag;
            var id=support.id;
            bool cut=id=="TR"||id=="PTB"||id=="LUG";
            JacketModel=id.StartsWith("PCS",StringComparison.Ordinal)||id.StartsWith("CGS",StringComparison.Ordinal);
            double jacket=od+2*lag;
            Seat=cut?od:jacket;
            Radial=Seat/(original.OD+(cut?0:2*original.Insulation));
            Axial=Math.Pow(Radial,.85)*Math.Pow((load+2)/7,.18)*(cut?1+.5*lag/jacket:1);
            Span=Math.Max(1400*Axial,Math.Max(10*jacket,1400*Math.Pow(Radial,.7)));
            if(pick!=null){
                string[] cells;
                if(!Selection.Rows.TryGetValue(pick,out cells)||cells[1]!=id||
                   !(load>0)||support.label!="Demo "+pick||pipe.Schedule!=null)
                    throw new InvalidDataException("Unknown or incompatible PHS selection.");
                Pick=pick;
                Item=cells[2]=="item";
                if(Item){
                    if(dn<=0||largeRoller||listed)throw new InvalidDataException("Unexpected component pipe size.");
                    Shape=CheckItem(cells,inputs,dn,od,lag,load,temp,limit);
                }else{
                if(inputs!=null||Number(cells[2])!=dn||Number(cells[3])!=od||
                   !(temp>=Number(cells[4])&&temp<=Number(cells[5])&&temp==Math.Round(temp)))
                    throw new InvalidDataException("Incompatible PHS selection.");
                var caps=cells[8].Split('/').Select(Number).ToArray();
                int column=caps.Length==1?0:Array.FindIndex(new[]{350,400,490,530,560,580,600},v=>v>=temp);
                bool cryo=id.StartsWith("CGS-",StringComparison.Ordinal);
                if(column<0||column>=caps.Length||limit!=caps[column]||load>caps[column]||
                   (listed&&!id.StartsWith("PCS-",StringComparison.Ordinal))||
                   (cryo?!new double[]{80,100,130,150,180,200}.Contains(lag):lag!=Number(cells[listed?7:6])))
                    throw new InvalidDataException("PHS selection exceeds the catalogue or has different insulation.");
                Shape=cells.Skip(9).Select(Number).ToArray();
                }
                Radial=Axial=1;Span=Math.Max(3000,10*Seat);
                if(id=="PA7"||id=="PA8"||id=="PA20"||id=="PCL"){
                    var d=Geometry.Drawings.Single(v=>v.Code==pick);
                    AllowedGap=Math.Max(.01,((id=="PA8"?d.A:id=="PA7"?d.C:d.D)-od)*.5+.15);
                }
            }
            if(!Dimensions.Close(pipe.width,OD)||!Dimensions.Close(pipe.height,original.Riser?Span:OD)||
               !Dimensions.Close(pipe.depth,original.Riser?OD:Span)||pipe.insulated!=(lag>0))
                throw new InvalidDataException("Pipe does not match the fitted demonstration.");
        }
        static bool InRange(double v,double low,double high){
            return v>=low&&v<=high&&Math.Abs(v*100-Math.Round(v*100))<1e-7;
        }
        static string Num(double n){return n.ToString("R",CultureInfo.InvariantCulture);}
        internal ClampDrawing Row(ClampDrawing original){
            return new ClampDrawing(new[]{original.Family,Pick==null?original.Code:"Demo "+Pick,"1",DN.ToString(),Num(OD),
                Num(original.A*Radial),Num(original.B*(original.Riser?Radial:Axial)),
                Num(original.C*(original.Riser?Axial:Radial)),Num(OD+2*Lag),Num(original.E*Axial),Num(Lag),"0","0"},true);
        }
        internal Body[] Resize(Body[] original,bool riser){
            // Transform every piece about the same connection datum. The tube
            // carries the requested insulation, replacing any old sample shell.
            var bodies=JacketModel?original.Skip(1).ToArray():original;
            foreach(var b in bodies){
                var v=b.XYZ;
                for(int j=0;j<v.Length;j+=3){
                    v[j]*=Radial;
                    v[j+1]*=riser?Radial:Axial;
                    v[j+2]*=riser?Axial:Radial;
                }
            }
            return bodies;
        }
    }
    // Fixed visual exercises, never a sizing table. All positions are local
    // ENU millimetres. Only the offline and simulation readers set Training.
    public static partial class Geometry {
        static readonly Dictionary<string,string> tourDrawings=new Dictionary<string,string>{
            {"PA2","PA2-100-2"},{"PA3","PA3-100-2-400"},{"PA4","PA4-100-0-400"},
            {"PA6","PA6-150-0-400"},{"PA7","PA7-250-0-400"},{"PA8","PA8-100"},
            {"PA10","PA10-100"},{"PA20","PA20-100"},{"PA22","PA22-100"},{"PCL","PCL-100"},
            {"RY3","RY3-100-1-400"},{"RY4","RY4-100-1-400"},{"RP5","RP5-100-1-400"}
        };
        static ClampDrawing TourRow(Component p){
            string id=p.id;
            if(p.Schedule!=null||id=="BOLT"||(!templates.ContainsKey(id)&&id!="PA2"&&id!="PA3"))
                throw new InvalidOperationException("Invalid catalogue demonstration.");
            int dn=id=="PA6"?150:id=="PA7"?250:100;
            double od=dn==150?168.3:dn==250?273:114.3;
            int lag=id=="TR"?45:id.StartsWith("CGS-")?65:id=="PCS"||id=="PCS-A"?25:
                id=="PCS-B"?40:id=="PCS-C"?50:id=="PCS-D"?65:id=="PCS-E"?80:id=="PCS-F"?100:0;
            bool vertical=id=="PA4"||id=="PA6"||id=="PA7";
            string family=id.StartsWith("STRUT-")||id=="HS"||id=="COUNTERWEIGHT"||id=="PTB"||id=="TR"?
                id:vertical?"DEMO-V":"DEMO";
            var sample=new ClampDrawing(new[]{family,"Demo "+id,"1",dn.ToString(),od.ToString(CultureInfo.InvariantCulture),
                "350","240","800",(od+2*lag).ToString(CultureInfo.InvariantCulture),"1000",lag.ToString(),"0","0"},true);
            return p.Fit==null?sample:p.Fit.Row(sample);
        }
        // Additional Blender assets have their own resource, outside the live library.
        static class TourParts {
            public static readonly Dictionary<string,Body> Fittings=new Dictionary<string,Body>();
            static TourParts(){
                using(var f=new BinaryReader(new GZipStream(Data("tour.bin.gz"),CompressionMode.Decompress))){
                    if(Encoding.ASCII.GetString(f.ReadBytes(7))!="PHSFIT1")throw new InvalidDataException("Expected fittings.");
                    int count=f.ReadByte();
                    for(int i=0;i<count;i++){
                        var code=Encoding.ASCII.GetString(f.ReadBytes(f.ReadByte()));
                        double[] xyz=new double[3*f.ReadUInt16()];
                        int[] indices=new int[3*f.ReadInt32()];
                        for(int j=0;j<xyz.Length;j++)xyz[j]=f.ReadInt16()/64000.0;
                        for(int j=0;j<indices.Length;j++)indices[j]=f.ReadUInt16();
                        Fittings.Add(code,new Body(2,xyz,indices));
                    }
                }
            }
        }
        static void Model(List<Body> list,string id,double w,double d,double h,double z,int axis=0,double x=0,double y=0,int finish=-1){
            Body source;
            if(TourParts.Fittings.TryGetValue(id,out source)){
                var v=(double[])source.XYZ.Clone();
                for(int j=0;j<v.Length;j+=3){v[j]*=w;v[j+1]*=d;v[j+2]*=h;}
                list.Add(Turn(new Body(finish<0?2:finish,v,(int[])source.Triangles.Clone()),axis,x,y,z));
                return;
            }
            foreach(var b in Scale(id,w,d,h,0))
                list.Add(Turn(finish<0?b:new Body(finish,b.XYZ,b.Triangles),axis,x,y,z));
        }
        // Only the component is screened. Its carrier is a training example.
        static Body[] ComponentExample(Component p){
            var a=new List<Body>();
            string id=p.id;
            double r=p.Fit.Seat/2,w=p.Fit.Shape[0],h=p.Fit.Shape[1],d=p.Fit.Shape[2];
            if(id.StartsWith("PA1",StringComparison.Ordinal)){
                double width=Math.Max(12,d),gauge=6,leg=Math.Max(r+14,h);
                a.Add(Band(r,gauge,width,0,Math.PI,2));
                foreach(int s in signs)a.Add(Plate(s*(r+gauge/2),0,-leg/2,gauge,width,leg));
                a.Add(Plate(0,0,-leg-6,Math.Max(w,2*r+70),width+44,12,0));
                return a.ToArray();
            }
            if(id=="PR5"||id=="PR6"){
                TourRoller(a,TourRow(p),id);
                return a.ToArray();
            }
            if(id=="LUG"){
                a.Add(Band(r,6,w,Math.PI*.25,Math.PI*.75));
                a.Add(Plate(0,0,r+6+h/2,d,w,h));
                return a.ToArray();
            }
            bool lower=id=="PBL"||id=="PA21"||id=="VSF"||id=="VSH"||id=="HFMT"||id=="VUB"||
                id.StartsWith("SL",StringComparison.Ordinal)||id.StartsWith("TB",StringComparison.Ordinal);
            bool side=id=="RS"||id=="RSA"||id=="RWC"||id=="SWB";
            if(lower){
                ShoePad(a,r,Math.Max(d,75));
                a.Add(Plate(0,0,-r-14,Math.Max(w,105),Math.Max(d,90),12,0));
            }else{
                TopClamp(a,r);
                Rod(a,r+14,r+70);
            }
            int start=a.Count;
            Model(a,id,w,d,h,0);
            if(a.Count==start)throw new InvalidDataException("Missing component model.");
            var z=a.Skip(start).SelectMany(b=>b.XYZ).Where((n,i)=>i%3==2).ToArray();
            double shift=lower?-r-20-z.Max():r+70-z.Min();
            foreach(var body in a.Skip(start))for(int i=2;i<body.XYZ.Length;i+=3)body.XYZ[i]+=shift;
            if(lower)a.Add(Plate(0,0,-r-26-(z.Max()-z.Min()),Math.Max(w+34,100),Math.Max(d+34,96),12,0));
            if(side)foreach(var body in a)Turn(body,1);
            return a.ToArray();
        }
        static Body[] SelectedGeometry(Component p){
            var fit=p.Fit;
            if(fit.Item)return ComponentExample(p);
            var key=fit.Pick;
            ClampDrawing d;
            if(clamps.TryGetValue(key,out d)){
                if(d.Family!=p.id||d.Bore!=fit.DN||d.OD!=fit.OD||d.Riser!=TourRow(p).Riser)
                    throw new InvalidDataException("Inconsistent PHS drawing.");
                var part=Dimensions.Copy(p);
                part.Training=false;part.Fit=null;part.label=key;
                if(d.Riser){part.width=d.F;part.height=d.E;part.depth=d.OD+2*d.A;}
                return Build(part);
            }
            var shape=fit.Shape;
            if(p.id.StartsWith("PR",StringComparison.Ordinal)&&shape.Length==8){
                var record=new[]{p.id,key,"1",fit.DN.ToString(),fit.OD.ToString("R",CultureInfo.InvariantCulture)}
                    .Concat(shape.Select(v=>v.ToString("R",CultureInfo.InvariantCulture))).ToArray();
                return ServiceBodies(new ClampDrawing(record,true));
            }
            var bodies=new List<Body>();
            if(p.id.StartsWith("PCS-",StringComparison.Ordinal)&&shape.Length==1){
                double outer=fit.Seat/2,skin=shape[0]-outer;
                if(!(skin>0))throw new InvalidDataException("No saddle clearance.");
                // A is the published outer radius. Length and webs are illustrative.
                ShoePad(bodies,outer,220,skin);
                foreach(int side in signs)bodies.Add(Plate(0,side*66,-shape[0]-8,outer*1.4,12,16,0));
                bodies.Add(Plate(0,0,-shape[0]-20,outer*1.8,180,8));
                return bodies.ToArray();
            }
            if(p.id.StartsWith("CGS-",StringComparison.Ordinal)&&shape.Length==1){
                TourShoe(bodies,TourRow(p),p.id);
                bodies.RemoveAt(0);
                // Retain illustrative hardware but use the selected axial length.
                foreach(var b in bodies)for(int i=1;i<b.XYZ.Length;i+=3)b.XYZ[i]*=shape[0]/346;
                return bodies.ToArray();
            }
            throw new InvalidDataException("No drawing for the selected size.");
        }
        // Only the training adapters request this layer. Original, indexed
        // host surfaces stay at full precision. The Blender file describes
        // which of those parts to keep and which detail meshes to insert.
        static Body[] ReadBlenderParts(BinaryReader f,Body[] bodies){
            for(int p=0;p<bodies.Length;p++){
                int finish=f.ReadByte(),nv=f.ReadUInt16(),nf=f.ReadInt32();
                if(finish>7||nv<3||nf<1||nf>200000)throw new InvalidDataException("Invalid Blender part.");
                double[] v=new double[3*nv];int[] t=new int[3*nf];
                for(int k=0;k<v.Length;k++){
                    v[k]=f.ReadSingle();
                    if(!(Math.Abs(v[k])<1300))throw new InvalidDataException("Invalid Blender coordinate.");
                }
                for(int k=0;k<t.Length;k++){
                    t[k]=f.ReadUInt16();
                    if(t[k]>=nv)throw new InvalidDataException("Invalid Blender face.");
                }
                bodies[p]=new Body(finish,v,t);
            }
            return bodies;
        }
        static Body CloneArt(Body b){
            return new Body(b.Finish,(double[])b.XYZ.Clone(),(int[])b.Triangles.Clone());
        }
        static class CatalogueArt {
            sealed class Layer {
                internal int Count;
                internal byte[] Removed;
                internal Body[] Added;
            }
            static readonly Dictionary<string,Layer> layers=new Dictionary<string,Layer>(StringComparer.Ordinal);
            static CatalogueArt(){
                using(var f=new BinaryReader(new GZipStream(Data("catalogue-art.bin.gz"),CompressionMode.Decompress))){
                    if(Encoding.ASCII.GetString(f.ReadBytes(8))!="PHSCAT01"||f.ReadByte()!=85)
                        throw new InvalidDataException("Unknown catalogue Blender data.");
                    for(int i=0;i<85;i++){
                        string key=Encoding.ASCII.GetString(f.ReadBytes(f.ReadByte()));
                        int n=f.ReadByte(),drop=f.ReadByte();
                        byte[] removed=f.ReadBytes(drop);
                        if(removed.Length!=drop||removed.Distinct().Count()!=drop||removed.Any(p=>p>=n))
                            throw new InvalidDataException("Inconsistent Blender part index.");
                        layers.Add(key,new Layer {Count=n,Removed=removed,Added=ReadBlenderParts(f,new Body[f.ReadByte()])});
                    }
                }
            }
            internal static Body[] Apply(string id,Body[] basis){
                Layer layer;
                if(!layers.TryGetValue(id,out layer)||basis.Length!=layer.Count)
                    throw new InvalidDataException("The Blender scene does not match this demo assembly: "+id);
                return basis.Where((part,i)=>Array.IndexOf(layer.Removed,(byte)i)<0)
                    .Concat(layer.Added.Select(CloneArt)).ToArray();
            }
        }
        // The 14 shared models also drive the isolated family approvals.
        static class FamilyArt {
            static readonly Dictionary<string,Body[]> source=new Dictionary<string,Body[]>(StringComparer.Ordinal);
            static FamilyArt(){
                using(var f=new BinaryReader(new GZipStream(Data("family-art.bin.gz"),CompressionMode.Decompress))){
                    if(Encoding.ASCII.GetString(f.ReadBytes(8))!="PHSFAM01"||f.ReadByte()!=14)
                        throw new InvalidDataException("Unknown Blender training library.");
                    for(int i=0;i<14;i++){
                        string key=Encoding.ASCII.GetString(f.ReadBytes(f.ReadByte()));
                        var bodies=new Body[f.ReadByte()];
                        if(bodies.Length<8)throw new InvalidDataException("Incomplete Blender assembly.");
                        ReadBlenderParts(f,bodies);
                        source.Add(key,bodies);
                    }
                }
            }
            internal static List<Body> Copy(string id){
                Body[] parts;
                return !source.TryGetValue(id,out parts)?null:parts.Select(CloneArt).ToList();
            }
        }
        // Only the in-memory exercise readers set DemoFamily. The schedule and
        // attachment still come from the signed-off family row, never the gallery.
        static Body[] FamilyAssembly(ClampDrawing approval,Component input){
            var id=approval.Family;
            if(!approval.FamilyCase||input.Training||input.id!=id||!approval.MatchesLayout(input))
                throw new InvalidDataException("Mismatched family and demo dimensions.");
            var art=FamilyArt.Copy(id);
            if(art!=null)return FitFamily(approval,art,114.3,false);
            var example=Dimensions.Copy(input);
            example.Schedule=null;example.Training=true;example.DemoFamily=false;example.Fit=null;
            // These fixtures describe only a demonstration. Never reinterpret the
            // envelope dimensions as a bore, pin centre, lever length or wall gauge.
            switch(id){
                case "HS":example.DemoMount=new double[]{445};break;
                case "STRUT-RISER":case "STRUT-SS":example.DemoMount=new double[]{12,13};break;
                case "STRUT-DOUBLE":example.DemoMount=new double[]{54,12,13};break;
                case "STRUT-INCLINED":example.DemoMount=new double[]{45,45,0,12,13};break;
                case "VSG":case "PS":case "RA4":break;
                default:throw new InvalidDataException("No matching demo family.");
            }
            var original=TourRow(example);
            example.label=original.Code;example.width=original.A;example.depth=original.B;example.height=original.C;
            double r=original.OD/2;
            // Only the approved PS1 exercise uses this single shoe. Other
            // layouts, including PS2/3/4 and the public tour, stay independent.
            var bodies=id=="PS"&&approval.Code.StartsWith("F22 PS PS1-",StringComparison.Ordinal)
                ?DemoPS1Shoe(r):TourBasis(original,example).ToList();
            return FitFamily(approval,bodies,original.OD,original.Riser);
        }
        static Body[] FitFamily(ClampDrawing approval,List<Body> bodies,double sourceOD,bool vertical){
            if(approval.Riser!=vertical)
                foreach(var body in bodies)Turn(body,3);
            // Follow the approved seat for insulated runs, except at bare-pipe cutouts.
            string id=approval.Family;
            double radial=(id=="TR"||id=="PTB"?approval.OD:approval.D)/sourceOD;
            int axis=approval.Riser?2:1;
            double half=0;
            foreach(var body in bodies)
                for(int k=axis;k<body.XYZ.Length;k+=3)half=Math.Max(half,Math.Abs(body.XYZ[k]));
            if(!(half>0))throw new InvalidDataException("Missing demo body extent.");
            double length=approval.Riser?approval.C:approval.B;
            double axial=Math.Min(length/(2*half),length/(approval.Riser?350:320));
            foreach(var body in bodies){
                var v=body.XYZ;
                for(int j=0;j<v.Length;j++)v[j]*=j%3==axis?axial:radial;
            }
            return bodies.ToArray();
        }
        static Body[] TourGeometry(ClampDrawing c,Component p){
            if(!c.MatchesLayout(p))throw new InvalidOperationException("Demo dimensions changed.");
            if(p.Fit!=null){
                if(p.Fit.Pick!=null)return SelectedGeometry(p);
                var source=Dimensions.Copy(p);
                source.Fit=null;
                var sample=TourRow(source);
                source.width=sample.A;source.depth=sample.B;source.height=sample.C;
                return p.Fit.Resize(TourGeometry(sample,source),c.Riser);
            }
            var approved=FamilyArt.Copy(p.id);
            if(approved!=null){
                if(c.Special)DemoAssembly(c,p.DemoMount??new double[0]); // retain the mount checks
                return approved.ToArray();
            }
            var basis=p.id=="PS"?DemoPS1Shoe(c.OD/2).ToArray():TourBasis(c,p);
            return CatalogueArt.Apply(p.id,basis);
        }
        // The catalogue tab can show the baseline assembly when the connection
        // tab is displaying a different, dimensioned order from a selection.
        public static Body[] DemoReference(Component support){
            if(!support.Training||support.Schedule!=null)
                throw new InvalidDataException("A catalogue training row is required.");
            var sample=Dimensions.Copy(support);
            sample.Fit=null;
            var c=TourRow(sample);
            sample.label=c.Code;sample.width=c.A;sample.depth=c.B;sample.height=c.C;
            return TourGeometry(c,sample);
        }
        static Body[] TourBasis(ClampDrawing c,Component p){
            if(c.Special)return DemoAssembly(c,p.DemoMount??new double[0]);
            string id=p.id,code;
            if(tourDrawings.TryGetValue(id,out code)){
                var refPart=Dimensions.Copy(p);
                refPart.Training=false;refPart.label=code;
                var spec=clamps[code];
                if(!Dimensions.Close(spec.OD,c.OD))throw new InvalidDataException("Wrong reference pipe.");
                if(spec.Riser){refPart.width=spec.F;refPart.height=spec.E;refPart.depth=spec.OD+2*spec.A;}
                return Build(refPart);
            }
            var a=new List<Body>();
            if(id.StartsWith("PCS")||id.StartsWith("CGS"))TourShoe(a,c,id);
            else if(id.StartsWith("PR"))TourRoller(a,c,id);
            else if(id.StartsWith("PA")||id.StartsWith("PS")||id=="PBL"||id=="LUG")TourSeat(a,c,id);
            else if(id.StartsWith("SL")||id.StartsWith("TB")||id=="ANCHOR"||id=="HST"||id=="HUC"||id=="HVA"||id=="HSL-TZ")TourStructure(a,c,id);
            else if(id.StartsWith("RA")||id.StartsWith("UA"))TourHardware(a,c,id);
            else TourHanger(a,c,id);
            return a.ToArray();
        }
        static void ShoePad(List<Body> a,double radius,double depth,double t=8){
            a.Add(Band(radius,t,depth,Math.PI*1.17,Math.PI*1.83,2));
        }
        static void TourShoe(List<Body> a,ClampDrawing c,string id){
            double r=c.OD/2,lag=c.F,outer=r+lag;
            bool cryo=id.StartsWith("CGS");
            double width=cryo?300:id=="PCS"?160:220;
            // A reversible insulation section under the jacket. The two halves
            // of each cryogenic clamp, guide cheeks and stops are separate bodies.
            a.Add(Band(r,lag,width,0,2*Math.PI,0));
            if(!cryo){
                ShoePad(a,outer,width,5);
                double z=-outer-5;
                a.Add(Plate(0,0,z-5,outer*1.7,width*.7,10,0));
                foreach(int s in signs)a.Add(Plate(0,s*width*.30,z-20,outer*1.7,12,20,2));
                a.Add(Plate(0,0,z-35,outer*1.85,width*.85,10,0));
                return;
            }
            foreach(int s in signs)DemoCollar(a,outer,s*width*.31,62,10,2);
            double baseZ=-outer-65;
            foreach(int s in signs)a.Add(Plate(0,s*width*.31,baseZ+28,14,62,56,0));
            a.Add(Plate(0,0,baseZ-6,194,320,12,2));
            a.Add(Plate(0,0,baseZ-20,310,346,16,0));
            if(id=="CGS-A")return;
            foreach(int s in signs){
                a.Add(Plate(s*116,0,baseZ+9,18,230,42,1));
                if(id=="CGS-B"||id=="CGS-D")a.Add(Plate(s*102,0,baseZ+23,48,230,14,2));
                if(id=="CGS-C"||id=="CGS-D")a.Add(Plate(s*104,0,baseZ+11,7,220,46,0));
            }
        }
        static void TourRoller(List<Body> a,ClampDrawing c,string id){
            int n=id[2]-'0';
            double r=c.OD/2,w=n==1?144:n==4?195:232,roller=n==4?24:34;
            double z=-r-roller,shaft=10;
            a.Add(Turn(Band(.2,shaft-.2,w+68,0,Math.PI*2,0),2,0,0,z));
            // Stepped, tangent rolling profile around the transverse shaft.
            double step=w/40;
            for(int j=-20;j<20;j++){
                double x=Math.Min(Math.Abs(j),Math.Abs(j+1))*step;
                double outR=roller+Math.Min(n==4?9:23,r-Math.Sqrt(Math.Max(0,r*r-x*x)));
                a.Add(Turn(Band(shaft,outR-shaft/Math.Cos(Math.PI/64),step,0,2*Math.PI,2),2,(j+.5)*step,0,z));
            }
            double low=z-(n==2?254:n==5?183:n==6?210:83);
            foreach(int s in signs){
                double x=s*(w/2+14);
                a.Add(Turn(Band(shaft,9,23,0,Math.PI*2,0),2,x,0,z));
                if(n==1||n==4)continue;
                a.Add(Plate(x,0,(z+low)/2,16,72,z-low,2));
                if(n==2||n==5){
                    a.Add(Plate(x,0,low+61,29,93,122,0));
                    foreach(int j in signs)DemoBolt(a,x,0,low+82+j*20,60,12,0);
                }
                if(n==6)foreach(int j in signs)a.Add(Plate(x,j*34,low+86,45,9,172,0));
            }
            if(n==1||n==4)return;
            a.Add(Plate(0,0,low-9,w+85,150,18,0));
            if(n==5||n==6)foreach(int j in signs)a.Add(Plate(0,j*44,low+16,w+38,12,32,1));
        }
        // pipe_base_holder.blend contains a folded shoe and two lower saddles.
        // Its internal mesh key is PBL. Reuse only the geometry in this PS1
        // illustration, never a catalogue identity, rating or production fit.
        static List<Body> DemoPS1Shoe(double r){
            var bodies=new List<Body>();
            double span=224,width=4.8*r,height=3.25*r;
            var shoe=Scale("PBL",width,span,height,0).ToArray();
            double drop=SaddleReach(shoe,r);
            foreach(var shell in shoe)bodies.Add(Turn(new Body(2,shell.XYZ,shell.Triangles),0,0,0,-drop));
            // The original two saddles occupy the outer 11.43% at each end.
            // Complete each with a simulated cap and the Blender bolt pairs.
            double band=span*.1143,t=height*.0335,seam=height/2-drop;
            double wing=width/2-r;
            foreach(int end in signs){
                double y=end*(span-band)/2;
                bodies.Add(Turn(Band(r,t,band,0,Math.PI,2),0,0,y));
                foreach(int side in signs){
                    bodies.Add(Plate(side*(r+wing/2),y,(t+seam)/2,wing,band,t-seam,2));
                    DemoBolt(bodies,side*(r+.56*wing),y,seam/2,5*t,band*.4,1);
                }
            }
            return bodies;
        }
        // Translate each original saddle until a projected edge first meets
        // the pipe. The maximum along a sloping edge can lie between vertices.
        static double SaddleReach(Body[] bodies,double radius){
            double reach=double.NegativeInfinity;
            foreach(var b in bodies){
                var f=b.Triangles;var v=b.XYZ;
                for(int i=0;i<f.Length;i++){
                    int start=f[i]*3,end=f[i%3==2?i-2:i+1]*3;
                    double x=v[start],dx=v[end]-x,z=v[start+2],dz=v[end+2]-z;
                    if(Math.Abs(x)<=radius)reach=Math.Max(reach,z+Math.Sqrt(radius*radius-x*x));
                    if(Math.Abs(dx)<1e-8)continue;
                    double slope=dz/dx,mid=radius*slope/Math.Sqrt(1+slope*slope);
                    double u=(mid-x)/dx;
                    if(u>0&&u<1)reach=Math.Max(reach,z+u*dz+Math.Sqrt(radius*radius-mid*mid));
                }
            }
            return reach;
        }
        static void SeatOriginal(List<Body> a,string id,double radius){
            bool basePlate=id=="PBL";
            var bodies=Scale(id,basePlate?263:143,basePlate?174:129,basePlate?183:295,0).ToArray();
            double reach=SaddleReach(bodies,radius);
            foreach(var b in bodies)a.Add(Turn(new Body(2,b.XYZ,b.Triangles),0,0,0,-reach));
            if(basePlate)a.Add(Plate(0,0,-reach-98.5,166,214,14,0));
        }
        static void TourSeat(List<Body> a,ClampDrawing c,string id){
            double r=c.OD/2;
            if(id=="LUG"){
                a.Add(Band(r,7,94,Math.PI*.24,Math.PI*.76));
                Model(a,id,21,13,103,r+55,0,0,0,2);
                return;
            }
            if(id=="PA21"||id=="PBL"){
                SeatOriginal(a,id,r);
                return;
            }
            if(id=="PS"||id=="PS4"||id=="PAL"){
                bool guide=id!="PS";
                foreach(int s in signs)DemoCollar(a,r,s*61,38,7,2);
                double underside=-r-7;
                foreach(int j in signs)a.Add(Plate(0,j*61,underside-32,18,38,65,0));
                a.Add(Plate(0,0,underside-70,145,198,12,2));
                a.Add(Plate(0,0,underside-84,guide?240:195,222,16,0));
                if(guide)foreach(int s in signs){
                    a.Add(Plate(s*89,0,underside-45,18,198,62,1));
                    if(id=="PS4")a.Add(Plate(s*77,0,underside-27,43,190,12,2));
                    else a.Add(Plate(s*78,0,underside-7,10,124,126,0));
                }
                return;
            }
            // Separate formed straps with different illustrative return legs.
            int n=Array.IndexOf(new[]{"PA11","PA13","PA15","PA16-STRAP","PA17","PA18"},id);
            if(n<0)throw new InvalidDataException("Unknown strap.");
            double t=6+n*.65,width=37+n*4,leg=r+10+n*7;
            a.Add(Band(r,t,width,0,Math.PI));
            foreach(int s in signs){
                a.Add(Plate(s*(r+t*.5),0,-leg/2,t,width,leg,2));
                if(n!=0&&n!=4)a.Add(Plate(s*(r+19),0,-leg+t/2,38,width,t,2));
                if(n==2||n==5)a.Add(Plate(s*(r+34),0,-leg+13,8,width,26,0));
            }
            if(n==4||n==5)a.Add(Plate(0,0,-(r+leg)/2,2*r,width,leg-r,0));
            a.Add(Plate(0,0,-leg-7,2*r+114,width+83,14,0));
        }
        static void TourStructure(List<Body> a,ClampDrawing c,string id){
            double r=c.OD/2,z=-r-8;
            ShoePad(a,r,135);
            if(id.StartsWith("SL")){
                a.Add(Plate(0,0,z-7,133,136,14,0));
                double thick=id=="SL07DS"?55:id=="SL07"?48:37;
                Model(a,id,190,128,thick,z-14-thick*.5,0,0,0,id=="SLIDE-GRAPHITE"?0:2);
                a.Add(Plate(0,0,z-24-thick,245,159,20,0));
                if(id=="SLIDE-GRAPHITE"||id=="SLIDE-BRONZE")
                    a.Add(Plate(0,0,z-14,202,130,2,id=="SLIDE-GRAPHITE"?1:0));
                return;
            }
            if(id.StartsWith("TB")){
                a.Add(Plate(0,0,z-10,145,142,20,0));
                string beam=id=="TB8"?"TB7":id;
                Model(a,beam,475,136,108,z-74,0,0,0,id=="TB8"?0:2);
                if(id=="TB8")foreach(int s in signs)Model(a,"TB8",84,146,12,z-24,0,s*121,0,2);
                foreach(int s in signs){
                    a.Add(Post(s*199,0,z-154,z+217,10,9.8,0));
                    Model(a,"RA4",38,34,17,z-138,0,s*199,0,1);
                }
                return;
            }
            a.Add(Plate(0,0,z-51,20,112,103,0));
            a.Add(Plate(0,0,z-111,232,167,17,2));
            // Exposed anchor shafts show the embedment below the plate.
            foreach(int i in signs)foreach(int j in signs){
                string anchor=id=="ANCHOR"&&i<0?"HVA":id;
                Model(a,anchor,33,33,154,z-160,0,i*89,j*57,0);
                Model(a,"RA4",36,31,15,z-95,0,i*89,j*57,1);
            }
        }
        static void Rod(List<Body> a,double low,double high,double x=0,double y=0,double radius=7){
            a.Add(Post(x,y,low,high,radius,radius*.97,0));
        }
        static void TopClamp(List<Body> a,double r){
            DemoCollar(a,r,0,49,7,0);
            a.Add(Plate(0,0,r+10,48,48,8,2));
            Model(a,"RA4",32,28,12,r+19,0,0,0,1);
        }
        static void TourHardware(List<Body> a,ClampDrawing c,string id){
            double r=c.OD/2,foot=r+14;
            TopClamp(a,r);
            const double lo=137;
            Rod(a,foot,lo+2);
            bool upper=id.StartsWith("UA");
            if(upper){
                if(id=="UA1"){
                    Model(a,id,72,13,87,lo+48);
                    foreach(int s in signs)a.Add(Plate(0,s*12,lo+14,35,10,44,0));
                    DemoBolt(a,0,0,lo+39,62,18,2);
                }else if(id=="UA5"){
                    Rod(a,lo-1,lo+30);
                    DemoFoot(a,0,lo,1.32,2);
                    Model(a,"RA4",36,31,17,lo+18,0,0,0,1);
                }else{
                    double h=id=="UA2"?114:id=="UA3"?137:id=="UA4"?97:122;
                    Model(a,id,id=="UA6"?189:110,77,h,lo+h/2,0,0,0,2);
                    Rod(a,lo,lo+h*.43);
                    Model(a,"RA4",35,31,15,lo-6,0,0,0,1);
                }
                return;
            }
            if(id=="RA4"||id=="RA9"||id=="RA11"){
                a.Add(Plate(0,0,lo-6,97,90,12,0));
                double h=id=="RA4"?22:32;
                Model(a,id,id=="RA4"?56:72,id=="RA4"?48:72,h,lo+h/2,0,0,0,2);
                if(id!="RA4")Model(a,"RA4",39,34,18,lo+h+8,0,0,0,1);
                Rod(a,lo-1,lo+h+40);
                return;
            }
            if(id=="RA14"){
                foreach(int j in signs)a.Add(Plate(0,j*24,lo+15,46,12,65,0));
                a.Add(Plate(0,0,lo+70,36,33,84,0));
                Model(a,id,125,29,36,lo+27,2,0,0,2);
                return;
            }
            if(id=="RA1"){
                Model(a,id,17,17,174,lo+87);
                a.Add(Turn(Band(15,8,15,0,2*Math.PI,2),0,0,0,lo+193));
                return;
            }
            double height=id=="RA2"?203:id=="RA7"?74:id=="RA15"?89:id=="RA13"?178:id.StartsWith("RA8")?187:165;
            double wide=id=="RA2"?18:id=="RA7"?38:id=="RA13"?64:id=="RA15"?76:50;
            if(id=="RA8-PIPE")wide=63;
            if(id=="RA8-PROFILE")wide=36;
            Model(a,id,wide,wide*.85,height,lo+height/2,0,0,0,2);
            if(id=="RA13"||id.StartsWith("RA1")){
                // Fork and transverse pin at the lower eye.
                double z=lo+(id=="RA15"?32:id=="RA13"?18:22);
                foreach(int s in signs)a.Add(Plate(0,s*(wide*.43+5),(lo+z)/2,28,10,z-lo+19,0));
                a.Add(Plate(0,0,lo-6,29,wide*.86+20,9,0));
                DemoBolt(a,0,0,z,wide+42,12,2);
            }
            if(id.StartsWith("RA8")||id=="RA7"||id=="RA2"){
                Rod(a,lo+height-12,lo+height+69);
                foreach(double z in new[]{lo-7,lo+height+7})Model(a,"RA4",27,24,12,z,0,0,0,1);
            }
        }
        static void TourHanger(List<Body> a,ClampDrawing c,string id){
            double r=c.OD/2;
            if(id=="VSF"||id=="VSH"||id=="VUB"||id=="HFMT"||id=="VSG"){
                ShoePad(a,r,146);
                double z=-r-8;
                a.Add(Plate(0,0,z-8,190,154,16,2));
                if(id=="VSG"){
                    Model(a,"TB7",470,126,89,z-59,0,0,0,0);
                    foreach(int s in signs){
                        // Original type G case with hanger shaft. Seat the lower
                        // holder at the end of the crossbeam.
                        Model(a,id,128,100,395,z+65,0,s*194,0);
                        Rod(a,z-112,z+95,s*194);
                    }
                }else if(id=="HFMT")Model(a,id,526,187,252,z-141,0,-218);
                else Model(a,id,id=="VSF"?189:260,id=="VSF"?142:132,287,z-158);
                return;
            }
            if(id=="RS"||id=="RSA"||id=="RWC"||id=="SWB"){
                if(id=="RS"){
                    DemoRestraint(a,c,new[]{12d,13d});
                    foreach(var b in a){Turn(b,1);Turn(b,1);Turn(b,1);}
                    return;
                }
                TopClamp(a,r);
                if(id=="RWC"){
                    Rod(a,r+14,r+105);
                    Model(a,id,140,82,104,r+136,0,0,0,2);
                }else{
                    double length=id=="RSA"?204:312;
                    Rod(a,r+14,r+57);
                    Model(a,id,length,72,72,r+47+length/2,1);
                    DemoFoot(a,0,r+length+43,.82,2);
                }
                foreach(var b in a){Turn(b,1);Turn(b,1);Turn(b,1);}
                return;
            }
            TopClamp(a,r);
            double low=r+89;
            Rod(a,r+14,low+12);
            switch(id){
                case "VS":Model(a,id,174,137,328,low+164);break;
                case "H1":Model(a,id,452,187,226,low+113,0,80);break;
                case "V1":Model(a,id,176,131,332,low+166);break;
                case "VU1":case "VU2":Model(a,id,198,115,329,low+164,0,81);break;
                default:throw new InvalidDataException("Missing catalogue assembly.");
            }
        }
    }
}

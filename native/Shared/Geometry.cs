using System;
using System.Collections.Generic;
using System.Globalization;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Text;

namespace PHS.PlantLink
{
    // Local mesh axes in millimetres are east, north, up. Arrays use triples.
    public sealed class Body
    {
        public readonly int Finish;
        public readonly double[] XYZ;
        public readonly int[] Triangles;
        public Body(int finish,double[] points,int[] faces){Finish=finish;XYZ=points;Triangles=faces;}
    }
    public sealed class ClampDrawing
    {
        public readonly string Code;
        public readonly int Bore,Page;
        public readonly double OD,A,B,C,D,E,F,G,H;
        public readonly string Family;
        public readonly int Approval;
        internal double[] Mounting;
        public bool FamilyCase {get{return Approval>0&&Code.StartsWith("F22 "+Family+" ",StringComparison.Ordinal);}}
        public bool Special {get{return !FamilyCase&&Approval>0&&(Family=="HS"||Family=="COUNTERWEIGHT"||Family=="PTB"||Family=="TR"||
            Family=="STRUT-DOUBLE"||Family=="STRUT-INCLINED"||Family=="STRUT-RISER"||Family=="STRUT-SS");}}
        public bool Envelope {get{return Approval>0&&(!Riser||Special||FamilyCase||Family=="DEMO-V")&&Family!="PA8"&&Family!="PA10";}}
        public bool Roller {get{return Approval>0&&Family.Length==3&&Family.StartsWith("PR",StringComparison.Ordinal)&&Family[2]>='1'&&Family[2]<='6';}}
        public bool Saddle {get{return Approval>0&&Family.StartsWith("PCS-",StringComparison.Ordinal);}}
        public bool Cryogenic {get{return Approval>0&&Family.StartsWith("CGS-",StringComparison.Ordinal);}}
        public double Insulation {get{return Mounting!=null||FamilyCase||Saddle||Cryogenic||Special||Family=="DEMO"||Family=="DEMO-V"?F:0;}}
        // Restricted cross-references apply only to the explicitly reviewed steel sizes.
        // The cryogenic table's nominal 12.5 entry is NPS 1/2, never plant DN12.
        public bool SteelSizeMatches(){
            if(Cryogenic)
                return Bore>=15&&(Bore!=15||OD==21.3)&&Code.StartsWith(Family+" \u00B7 DN"+Bore+" \u00B7 ",StringComparison.Ordinal);
            if(Roller&&Family=="PR2"&&Bore>=1050)
                return Code==Family+"-"+Bore+" "+(char)183+" H"+C.ToString("0.###",CultureInfo.InvariantCulture)&&
                    ((Bore==1050&&OD==1066.8)||(Bore==1200&&OD==1219.2));
            if(Roller&&(Bore>=1050||Code==Family+"-1050"||Code==Family+"-1200"))
                return (Family=="PR1"||Family=="PR3")&&Code==Family+"-"+Bore&&
                    ((Bore==1050&&OD==1066.8)||(Bore==1200&&OD==1219.2));
            return true;
        }
        public bool Hanger {get{return Family=="PA2"||Family=="PA3";}}
        public bool Riser {get{return FamilyCase&&G==1||Family=="PA4"||Family=="PA6"||Family=="PA7"||Family=="DEMO-V"||Special&&Family=="STRUT-RISER";}}
        public bool NeedsReview {get{return Approval>0||Family=="PA7"||Family=="PA20"||Family=="PCL";}}
        public string PipeReference(Component p){
            var spec=(Riser?"PHS riser DN":"PHS pipe DN")+Bore+" / "+Code;
            if(p.Training)return (Bore==0?spec.Replace("DN0 /","DN (custom OD) /"):spec)+" / demo";
            if(!NeedsReview)return spec;
            spec+=Approval==0?" / checked":" / approved R"+Approval;
            if(Mounting==null&&(Family=="PA7"||Riser&&!Special&&!FamilyCase&&Approval>0))spec+=String.Format(CultureInfo.InvariantCulture," E{0:0.###} F{1:0.###}",Math.Floor(p.height*1000+.5)/1000,Math.Floor(p.width*1000+.5)/1000);
            return spec;
        }
        public double Span(Component p){return Mounting!=null?Math.Max(E,Riser?C:B):Riser&&!Special&&!FamilyCase&&!p.Training?p.height:E;}
        internal ClampDrawing(string[] s,bool reviewed=false){
            Family=s[0];Code=s[1];Page=int.Parse(s[2]);Bore=int.Parse(s[3]);
            if(reviewed)Approval=Page;
            var v=s.Skip(4).Select(x=>double.Parse(x,CultureInfo.InvariantCulture)).ToArray();
            if(reviewed&&s.Length>13&&Code.StartsWith("M17 G",StringComparison.Ordinal))Mounting=v.Skip(1).ToArray();
            OD=v[0];A=v[1];B=v[2];C=v[3];D=v[4];E=v[5];F=v[6];G=v[7];H=v[8];
        }
        internal ClampDrawing(string line){
            var s=line.Split(',');
            Code=s[0];Family=Code.Split('-')[0];Bore=int.Parse(s[1]);Page=int.Parse(s[2]);
            var n=s.Skip(3).Select(v=>double.Parse(v,CultureInfo.InvariantCulture)).ToArray();
            OD=n[0];A=n[1];B=n[2];C=n[3];D=n[4];E=n[5];
        }
        // The PHS suspended drawing locates the clamp symbol 0.10 OD above the pipe.
        // Do not change the catalog bore to match a manually edited envelope.
        public bool MatchesLayout(Component p){
            if(p.angle!=0)return false;
            if(p.Training||Mounting!=null)return p.label==Code&&Dimensions.Close(p.width,A)&&Dimensions.Close(p.height,C)&&Dimensions.Close(p.depth,B);
            if(Riser&&!Special&&!FamilyCase)return p.height>=E&&p.height<=D&&p.width>=F&&p.width<=G&&Dimensions.Close(p.depth,OD+2*A);
            if(!Hanger){
                double w=Math.Max(120,OD*1.6),h=w*1.15,d=w*.77;
                if(Family=="PA8"){w=B;h=C+D;d=E;}
                if(Envelope){w=A;h=C;d=B;}
                if(Family=="PA20"){w=A;h=C;d=B;}
                if(Family=="PCL"){w=h=d=C;}
                if(Family=="PA22"&&!FamilyCase){w=C;h=A;d=E;}
                return Dimensions.Close(p.width,w)&&Dimensions.Close(p.height,h)&&Dimensions.Close(p.depth,d);
            }
            var size=Math.Max(40,OD);
            return Dimensions.Close(p.width,size+32)&&
                Dimensions.Close(p.height,1.62*size)&&Dimensions.Close(p.depth,Math.Max(30,size*.28));
        }
    }
    public static partial class Geometry
    {
        static readonly Dictionary<string,Body[]> templates=new Dictionary<string,Body[]>();
        static readonly Dictionary<string,ClampDrawing> clamps=new Dictionary<string,ClampDrawing>(StringComparer.Ordinal);
        static Stream Data(string name){
            var stream=typeof(Geometry).Assembly.GetManifestResourceStream("PHS."+name);
            if(stream==null)throw new InvalidDataException("Missing PHS product data.");
            return stream;
        }
        static Geometry(){
            using(var input=new StreamReader(Data("clamps.csv"))){
                input.ReadLine();
                string s;
                while((s=input.ReadLine())!=null){var drawing=new ClampDrawing(s);clamps.Add(drawing.Code,drawing);}
            }
            using(var input=new StreamReader(Data("bases.csv"))){
                input.ReadLine();string s;
                while((s=input.ReadLine())!=null){
                    var cells=s.Split(',');
                    heavy.Add(cells[0],cells.Skip(1).Select(v=>double.Parse(v,CultureInfo.InvariantCulture)).ToArray());
                }
            }
            using(var input=new StreamReader(Data("contacts.csv"))){
                input.ReadLine();string s;
                while((s=input.ReadLine())!=null){
                    var drawing=new ClampDrawing(s.Split(','));
                    clamps.Add(drawing.Code,drawing);
                }
            }
            using(var file=new BinaryReader(new GZipStream(Data("products.bin.gz"),CompressionMode.Decompress))){
                if(Encoding.ASCII.GetString(file.ReadBytes(6))!="PHS3D1")throw new InvalidDataException("Invalid product geometry.");
                int count=file.ReadUInt16();
                for(int i=0;i<count;i++){
                    var name=Encoding.ASCII.GetString(file.ReadBytes(file.ReadByte()));
                    var pieces=new Body[file.ReadUInt16()];
                    for(int j=0;j<pieces.Length;j++){
                        int finish=file.ReadByte(),nv=file.ReadUInt16(),nf=file.ReadInt32();
                        if(nv<3||nf<=0||nf>200000)throw new InvalidDataException("Invalid mesh length.");
                        var v=new double[nv*3];var f=new int[nf*3];
                        for(int k=0;k<v.Length;k++)v[k]=file.ReadInt16()/64000.0;
                        for(int k=0;k<f.Length;k++){
                            f[k]=file.ReadUInt16();
                            if(f[k]>=nv)throw new InvalidDataException("Invalid face.");
                        }
                        pieces[j]=new Body(finish,v,f);
                    }
                    templates.Add(name,pieces);
                }
            }
        }
        public static IEnumerable<string> Templates {get{return templates.Keys;}}
        public static IEnumerable<ClampDrawing> Drawings {get{return clamps.Values;}}
        static readonly HashSet<string> direct=new HashSet<string>{"PA2","PA3","PA4","PA6","PA8","PA10","PA22","RY3","RY4","RP5","PA7","PA20","PCL"};
        public static bool PipeFamily(string family){return direct.Contains(family);}
        public static ClampDrawing Clamp(Component p){
            ClampDrawing d;
            if(p.Training)return TourRow(p);
            if(p.Schedule!=null){
                var cells=p.Schedule.Split(',');
                if(cells.Length>13&&cells.Length<=417&&cells[1]==p.label&&cells[0]==p.id&&p.label.StartsWith("M17 G",StringComparison.Ordinal)){
                    d=new ClampDrawing(cells,true);
                    if(d.Approval<1||d.Bore<=0||!(d.OD>0&&d.OD<=3000)||!d.MatchesLayout(p)||
                       !p.label.Contains(" R"+d.Approval+" "))throw new InvalidOperationException("Wrong mounting revision or layout.");
                    MountBodies(p.id,d.OD,d.Mounting);
                    return d;
                }
                if(cells.Length!=13||cells[0]!=p.id||cells[1]!=p.label||clamps.ContainsKey(p.label)||!templates.ContainsKey(p.id))
                    throw new InvalidOperationException("Invalid reviewed connection identity.");
                d=new ClampDrawing(cells,true);
                if(!d.SteelSizeMatches()||d.Approval<=0||d.Bore<=0||!(d.OD>0&&d.OD<=3000)||!d.MatchesLayout(p)||
                   !new[]{d.A,d.B,d.C,d.D,d.E,d.F,d.G,d.H}.All(n=>Math.Abs(n)<=20000)||
                   !(d.A>0&&d.B>0&&d.C>0&&d.D>0&&d.E>0)||
                   (d.Envelope&&d.E<(d.Riser?d.C:d.B))||
                   (d.FamilyCase&&(d.H!=22||(d.G!=0&&d.G!=1)||d.F<0||d.F>200||
                     !Dimensions.Close(d.D,d.OD+2*d.F)||(d.Riser?d.B:d.C)<d.D||
                     d.Family=="STRUT-RISER"&&!d.Riser||d.Family=="TR"&&d.F==0))||
                   (d.Special&&(!d.Code.StartsWith(d.Family+" "+(char)183+" ",StringComparison.Ordinal)||
                     d.Bore>3000||d.F<0||(d.Family=="TR"?d.F<=0:d.F!=0)||!Dimensions.Close(d.D,d.OD+2*d.F)||
                     d.Riser&&d.B<d.D||d.G!=0||d.H!=0))||
                   (d.Roller&&(d.F<=0||d.G<=0||d.H<=0||d.F>d.A||d.G>d.B||2*d.D-d.OD<=d.H||2*d.D-d.OD>d.G||d.D+d.G/2>d.C))||
                   (d.Saddle&&(d.F<=0||d.C<=d.OD/2+d.F||d.A!=2*d.C||d.D<=d.C||d.G<=d.C))||
                   (d.Cryogenic&&(d.F<=0||!Dimensions.Close(d.D,d.OD/2+d.F)||d.C<=d.D||d.A<2*d.D||
                      !new[]{160d,240d,320d}.Contains(d.G)||!new[]{150d,300d,450d,600d}.Contains(d.B)))||
                   (d.Envelope&&!d.Roller&&!d.Saddle&&!d.Cryogenic&&(d.D<d.OD||d.A<d.D))||
                   (d.Riser&&!d.Special&&!d.FamilyCase&&(d.F<=d.OD+2*d.A||d.F>d.G||d.E>d.D))||
                   (p.id=="PA7"&&(d.C<=d.OD||d.C+4*d.B>=d.F))||
                   (p.id=="PA8"&&(d.A<d.OD||!Dimensions.Close(d.B,d.A+d.E)))||
                   (p.id=="PA10"&&(d.D<d.OD/2||d.A<=d.F||d.F<=d.D-d.OD/2)))
                    throw new InvalidOperationException("Invalid reviewed connection limits.");
                return d;
            }
            if(!clamps.TryGetValue(p.label??"",out d)||d.Family!=p.id)return null;
            return d;
        }
        static string Shape(Component p){
            if(p.id=="rod"&&p.label.StartsWith("RA2",StringComparison.Ordinal))return "RA2";
            if(p.id=="PBL"&&p.label.StartsWith("PBH-",StringComparison.Ordinal))return "";
            if(p.id=="BOLT")return "";
            return p.id;
        }
        public static bool FixedBody(Component p){return Clamp(p)!=null||(p.id=="PBL"&&heavy.ContainsKey(p.label??""));}
        public static bool Available(Component p){return FixedBody(p)||templates.ContainsKey(Shape(p));}
        static IEnumerable<Body> Scale(string id,double w,double north,double h,double up){
            foreach(var src in templates[id]){
                var a=(double[])src.XYZ.Clone();
                for(int j=0;j<a.Length;j+=3){a[j]*=w;a[j+1]*=north;a[j+2]=a[j+2]*h+up;}
                yield return new Body(src.Finish,a,(int[])src.Triangles.Clone());
            }
        }
        // Catalog OD, gap B, upper bolt height C and strap width E define the
        // contact geometry. Plate gauge and secondary bolt offsets are illustrative.
        static Body Strap(ClampDrawing c,int side){
            double r=c.OD/2, gap=c.B/2, gauge=c.A*.40;
            var vertices=new List<double>();var faces=new List<int>();
            Action<double,double,double,double> strip=(x,z,x2,z2)=>{
                int k=vertices.Count/3;
                vertices.AddRange(new[]{x*side,-c.E/2,z,x2*side,-c.E/2,z2,x2*side,c.E/2,z2,x*side,c.E/2,z});
                if(k==0){faces.AddRange(new[]{0,2,1,0,3,2});return;}
                for(int i=0;i<4;i++){
                    int a=k+i,b=k+(i+1)%4;
                    faces.AddRange(new[]{a-4,b-4,b,a-4,b,a});
                }
            };
            strip(gap,-r-c.D*1.45,gap+gauge,-r-c.D*1.45);
            strip(gap,-r-gauge,gap+gauge,-r-gauge);
            var end=Math.Acos(gap/r);
            const int steps=96;
            // A circumscribed bore keeps faceted display chords outside the pipe.
            double radius=r/Math.Cos(end/steps);
            for(int i=0;i<=steps;i++){
                var a=end*(2.0*i/steps-1);var x=Math.Cos(a);var z=Math.Sin(a);
                strip(radius*x,radius*z,(radius+gauge)*x,(radius+gauge)*z);
            }
            strip(gap,r+gauge,gap+gauge,r+gauge);
            strip(gap,c.C+c.D,gap+gauge,c.C+c.D);
            int last=vertices.Count/3-4;
            faces.AddRange(new[]{last,last+1,last+2,last,last+2,last+3});
            if(side<0)faces.Reverse();
            return new Body(2,vertices.ToArray(),faces.ToArray());
        }
        public static Body[] Build(Component p){
            Dimensions.Validate(p);
#if PHS_BROWSER || PHS_SIMULATION
            if(p.RunBodies!=null)return p.RunBodies;
#endif
            var c=Clamp(p);
            if(p.Training)return TourGeometry(c,p);
            if(c==null&&FixedBody(p))return HeavyBase(heavy[p.label]);
            if(c==null)return Available(p)?Scale(Shape(p),p.width,p.depth,p.height,0).ToArray():new Body[0];
            if(c.Mounting!=null)return MountBodies(c.Family,c.OD,c.Mounting);
            if(c.Roller||c.Cryogenic||c.Saddle)return ServiceBodies(c);
            if(c.FamilyCase){
                if(p.DemoFamily)return FamilyAssembly(c,p);
                // The two outlines identify the approved pipe interface and axial extent.
                double length=c.Riser?c.C:c.B;
                double t=Math.Min(length/8,Math.Max(.1,c.D*.01)),delta=(length-t)/2;
                var outlines=new[]{-delta,delta}.Select(v=>Turn(Band(c.D/2,t,t,0,2*Math.PI),
                    c.Riser?3:0,0,c.Riser?0:v,c.Riser?v:0)).ToList();
                return outlines.ToArray();
            }
            if(c.Special){
                if(p.DemoMount!=null)return DemoAssembly(c,p.DemoMount);
                // Two clearance rings locate the approved straight-pipe association.
                // No pin mechanism, weld, load path or pipe modification is implied.
                double length=c.Riser?c.C:c.B;
                double thick=Math.Min(length/8,Math.Max(.1,c.D*.01)),delta=(length-thick)/2;
                return new[]{-delta,delta}.Select(v=>Turn(Band(c.D/2,thick,thick,0,2*Math.PI),
                    c.Riser?3:0,0,c.Riser?0:v,c.Riser?v:0)).ToArray();
            }
            if(c.Envelope){
                // Two clearance outlines mark the approved pipe interface, not fabrication solids.
                double r=c.D/2,t=Math.Min(c.B*.08,Math.Max(.1,c.A*.005));
                return new[]{Turn(Band(r,t,t,0,2*Math.PI),0,0,(c.B-t)/2),
                    Turn(Band(r,t,t,0,2*Math.PI),0,0,-(c.B-t)/2),
                    Plate(0,0,-r-t/2,c.A,c.B,t)};
            }
            if(!c.Hanger){
                if(c.Riser&&!c.MatchesLayout(p))return Scale(p.id,p.width,p.depth,p.height,0).ToArray();
                return InterfaceBodies(c,p);
            }
            var shells=new List<Body>{Strap(c,1),Strap(c,-1)};
            var bolts=new List<double>{c.C,-c.OD/2-c.D*.80};
            if(p.id=="PA3")bolts.Add(c.OD/2+(c.C-c.OD/2)*.40);
            foreach(var up in bolts)shells.AddRange(Scale("BOLT",c.B+3.9*c.A,1.72*c.A,1.72*c.A,up));
            return shells.ToArray();
        }
        public static void WriteObj(string path,Member[] items){
            int offset=1;
            var inv=CultureInfo.InvariantCulture;
            var models=items.Where(m=>Available(m.Value)).ToArray();
            if(models.Length==0)throw new InvalidOperationException("No supported meshes in this assembly.");
            using(var writer=new StreamWriter(new FileStream(path,FileMode.CreateNew,FileAccess.Write),Encoding.ASCII)){
                writer.WriteLine("# PHS coordination meshes / millimetres / east north up");
                foreach(var m in models){
                    var p=m.Value;
                    writer.WriteLine("o PHS_"+p.id+"_"+p.uid);
                    foreach(var body in Build(p)){
                        var a=body.XYZ;
                        for(int i=0;i<a.Length;i+=3)
                            writer.WriteLine(string.Format(inv,"v {0:F6} {1:F6} {2:F6}",p.x+a[i],p.y+a[i+1],p.z+a[i+2]));
                        var f=body.Triangles;
                        for(int i=0;i<f.Length;i+=3)
                            writer.WriteLine("f "+(offset+f[i])+" "+(offset+f[i+1])+" "+(offset+f[i+2]));
                        offset+=a.Length/3;
                    }
                }
            }
        }
    }
}

using System;
using System.Collections.Generic;
using System.Linq;

namespace PHS.PlantLink {
    // Local origin is the pipe centre. East, north, up in millimetres.
    // Interface sizes come from the schedule. Welds, fasteners, rolled sections
    // and secondary offsets are coordination graphics, not manufacturing solids.
    public static partial class Geometry {
        static readonly Dictionary<string,double[]> heavy=new Dictionary<string,double[]>(StringComparer.Ordinal);
        public static IEnumerable<string> HeavyBases {get{return heavy.Keys;}}
        static Body[] HeavyBase(double[] row){
            double dn=row[0],a=row[1],b=row[2],c=row[3],d=row[4],t=dn>=400?12:10;
            double low=-a/2,web=b-t;
            var parts=new List<Body>{Plate(0,0,low+t/2,c,d,t)};
            foreach(int j in new[]{-1,1})
                parts.Add(Plate(0,j*(d/2-t*1.5),low+t+web/2,c*.76,t,web,0));
            if(dn>=400)parts.Add(Plate(0,0,low+t+web/2,c*.76,t,web,0));
            parts.Add(Plate(0,0,low+t+web*.4,t,d-4*t,web*.8));
            return parts.ToArray();
        }
        static readonly int[] boxFaces={0,2,1,0,3,2,4,5,6,4,6,7,0,1,5,0,5,4,1,2,6,1,6,5,2,3,7,2,7,6,3,0,4,3,4,7};
        // Pipe centre at the origin, pipe running north. Display-only clearance
        // geometry. The widths of the schematic webs carry no fabrication meaning.
        static Body[] ServiceBodies(ClampDrawing c){
            double r=c.OD/2,pi=Math.PI;
            var parts=new List<Body>();
            if(c.Roller){
                // Conservative stepped contact surface. Each ring uses the smaller
                // radius at its inboard edge and stays outside the pipe cylinder.
                double shaft=c.H/2,seg=c.F/24;
                parts.Add(Turn(Band(shaft*.5,shaft*.49,c.A,0,2*pi,0),2,0,0,-c.D));
                for(int j=-12;j<12;j++){
                    double x=Math.Min(Math.Abs(j),Math.Abs(j+1))*seg;
                    double outer=Math.Min(c.G/2,c.D-Math.Sqrt(Math.Max(0,r*r-x*x)));
                    double inner=shaft/Math.Cos(pi/64);
                    if(outer<=inner)throw new InvalidOperationException("Roller bore clearance.");
                    parts.Add(Turn(Band(shaft,outer-inner,seg,0,2*pi),2,(j+.5)*seg,0,-c.D));
                }
                if(c.A>c.F&&c.C>c.D+c.G/2){
                    double t=Math.Min((c.A-c.F)/4,(c.C-c.D-c.G/2)/2);
                    parts.Add(Plate(0,0,-c.C+t/2,c.A,c.B,t));
                    foreach(int side in new[]{-1,1})
                        parts.Add(Plate(side*(c.A-t)/2,0,-(c.C+c.D-t)/2,t,Math.Min(c.B,2*shaft),c.C-c.D-t));
                }
            }else{
                double outside=r+c.F;
                // Bearing zone only. Do not create guide reactions or welds.
                double arc=c.Cryogenic?pi/6:pi/3;
                double skin=c.Cryogenic?Math.Min((c.C-outside)/3,c.B/32):c.C-outside;
                parts.Add(Band(r,c.F,c.B,0,2*pi,0));
                parts.Add(Band(outside,skin,c.B,1.5*pi-arc,1.5*pi+arc));
                if(c.Cryogenic){
                    parts.Add(Plate(0,0,-c.C+skin/2,c.A,c.B,skin));
                    parts.Add(Plate(0,0,-(outside+c.C)/2,skin,c.B,c.C-outside-2*skin,0));
                }
            }
            return parts.ToArray();
        }
        static Body Plate(double x,double y,double z,double w,double d,double h,int finish=2){
            if(Math.Min(w,Math.Min(d,h))<=0)throw new InvalidOperationException("Degenerate plate.");
            var v=new List<double>();
            foreach(int i in new[]{-1,1})foreach(int j in new[]{-1,1,2,-2})
                v.AddRange(new[]{x+Math.Sign(j)*w*.5,y+(Math.Abs(j)-1.5)*d,z+i*h*.5});
            return new Body(finish,v.ToArray(),(int[])boxFaces.Clone());
        }
        // Form an annular band with its inner facets tangent to the bore.
        static Body Band(double r,double thickness,double depth,double from,double to,int finish=2,double lift=0){
            const int count=64;
            double inner=r/Math.Cos((to-from)/(2*count));
            var v=new List<double>();var faces=new List<int>();
            for(int i=0;i<=count;i++){
                double t=from+(to-from)*i/count,x=Math.Cos(t),z=Math.Sin(t);
                int k=v.Count/3;
                foreach(int j in new[]{-1,1,2,-2}){
                    double radius=inner+(j>0?thickness:0);
                    v.AddRange(new[]{radius*x,(Math.Abs(j)-1.5)*depth,lift+radius*z});
                }
                if(i==0){faces.AddRange(new[]{0,2,1,0,3,2});continue;}
                for(int n=0;n<4;n++){
                    int a=k+n,b=k+(n+1)%4;
                    faces.AddRange(new[]{a-4,b-4,b,a-4,b,a});
                }
                if(i==count)faces.AddRange(new[]{k,k+1,k+2,k,k+2,k+3});
            }
            return new Body(finish,v.ToArray(),faces.ToArray());
        }
        static Body Turn(Body body,int axis,double x=0,double y=0,double z=0){
            var v=body.XYZ;
            for(int i=0;i<v.Length;i+=3){
                double a=v[i],b=v[i+1],c=v[i+2];
                v[i]=x+(axis==1?-c:axis==2?-b:a);
                v[i+1]=y+(axis==2?a:axis==3?-c:b);
                v[i+2]=z+(axis==1?a:axis==3?b:c);
            }
            return body;
        }
        static void Bolt(List<Body> bodies,double length,double dia,int axis,double x,double z){
            foreach(var piece in Scale("BOLT",length,dia*1.72,dia*1.72,0))bodies.Add(Turn(piece,axis,x,0,z));
        }
        // Sweep a round U-bolt with two parallel legs. The section closes at each end.
        static Body Ubolt(ClampDrawing row){
            var v=new List<double>();var face=new List<int>();
            const int slices=72,ring=20;
            double pitch=row.B*.5,section=row.E*.5;
            for(int i=-1;i<=slices+1;i++){
                double phi=Math.PI*Math.Max(0,Math.Min(i,slices))/slices;
                int offset=v.Count/3;
                for(int j=0;j<ring;j++){
                    double t=2*Math.PI*j/ring,r=pitch+section*Math.Cos(t);
                    v.AddRange(new[]{r*Math.Cos(phi),section*Math.Sin(t),i<0||i>slices?-row.C:r*Math.Sin(phi)});
                    if(i<0)continue;
                    int a=offset+j,b=offset+(j+1)%ring;
                    face.AddRange(new[]{a-ring,b-ring,b,a-ring,b,a});
                }
            }
            int last=v.Count/3-ring;
            for(int j=1;j<ring-1;j++)face.AddRange(new[]{0,j+1,j,last,last+j,last+j+1});
            return new Body(0,v.ToArray(),face.ToArray());
        }
        // The end of each PA7 rail tapers up to the rod cross-member.
        static Body RailEnd(double start,double end,double t,double height,int side,int edge,double rail){
            var v=new List<double>();
            foreach(int j in new[]{-1,1}){
                double y=edge*rail+j*t/2;
                foreach(int k in new[]{0,1,2,3}){
                    int i=side>0?k:3-k;
                    double x=i==0||i==3?start:end;
                    double z=i==0?-height/2:i==1?height*.24:height/2;
                    v.AddRange(new[]{side*x,y,z});
                }
            }
            var indices=(int[])boxFaces.Clone();
            Array.Reverse(indices);
            return new Body(2,v.ToArray(),indices);
        }
        // PA7 is a split plate with an open bore. Never generate the project welds or pipe lugs.
        static Body[] FlatRiser(ClampDrawing r,Component p){
            var parts=new List<Body>();
            double t=r.B,bore=r.C/2,eye=r.A/2,half=p.width/2,rail=bore+t*1.5;
            foreach(int side in new[]{-1,1}){
                // Each plate half spans from the circular cut-out to a square edge.
                var v=new List<double>();var faces=new List<int>();
                for(int i=0;i<=64;i++){
                    double a=i*Math.PI/64,cs=Math.Cos(a),sn=Math.Sin(a);
                    double inner=bore/Math.Cos(Math.PI/128),outer=(rail-t/2)/Math.Max(Math.Abs(cs),sn);
                    int k=v.Count/3;
                    foreach(int j in new[]{-1,1,2,-2}){
                        double radius=j>0?outer:inner;
                        v.AddRange(new[]{side*radius*cs,side*radius*sn,p.height/2+(Math.Abs(j)-2)*t});
                    }
                    if(i==0){faces.AddRange(new[]{0,2,1,0,3,2});continue;}
                    for(int j=0;j<4;j++){
                        int l=k+j,m=k+(j+1)%4;
                        faces.AddRange(new[]{l-4,m-4,m,l-4,m,l});
                    }
                    if(i==64)faces.AddRange(new[]{k,k+1,k+2,k,k+2,k+3});
                }
                parts.Add(new Body(2,v.ToArray(),faces.ToArray()));
                // Overall span follows F. Fasteners and tapered ends are indicative.
                double end=half+eye+2*t;
                parts.Add(Plate(0,side*rail,0,2*rail,t,p.height));
                foreach(int edge in new[]{-1,1}){
                    parts.Add(RailEnd(rail,end,t,p.height,edge,side,rail));
                    parts.Add(Plate(edge*rail,side*(rail+t),p.height*.18,t,t,p.height*.5,0));
                    parts.Add(Turn(Band(t*.26,t*.35,t*.48,0,2*Math.PI,0),3,edge*rail*.58,side*(bore*.95),p.height/2));
                }
                parts.Add(Plate(side*half,0,p.height*.35,2*(eye+2*t),2*rail-t,p.height*.21));
                double z=p.height*.5+eye+t;
                foreach(int j in new[]{-1,1})
                    parts.Add(Plate(side*half,j*(eye+t/2),(z+p.height*.26)/2,t,t,z-p.height*.26));
                parts.Add(Turn(Band(eye,t,t,0,2*Math.PI,0),2,side*half,0,z));
            }
            return parts.ToArray();
        }
        static Body[] ClipBase(ClampDrawing r){
            var parts=new List<Body>();
            bool twin=r.Family=="PCL";
            double inner=r.D/2,t=r.F,width=r.G,foot=twin?t:r.H,top=-inner-t;
            parts.Add(Plate(0,0,-r.C+foot/2,r.A,r.B,foot));
            double height=r.C+top-foot;
            parts.Add(Plate(0,0,top-height/2,t,r.B,height,0));
            if(twin)parts.Add(Plate(0,0,top-t/2,r.A,r.B,t));
            // The two PCL clips are shown at the edges of the standard base.
            // The actual spacing and anchor details require a project check.
            double centre=(r.B-width)/2;
            foreach(double y in twin?new[]{-centre,centre}:new[]{0.0}){
                foreach(int side in new[]{-1,1}){
                    double a=side<0?Math.PI:0;
                    parts.Add(Turn(Band(inner,t,width,a,a+Math.PI),0,0,y));
                    double x=side*(inner+2*t);
                    foreach(int j in new[]{-1,1})parts.Add(Plate(x,y,j*t*.5,t*4,width,t));
                    foreach(var piece in Scale("BOLT",5*t,2.4*t,2.4*t,0))parts.Add(Turn(piece,1,x,y,0));
                }
            }
            return parts.ToArray();
        }
        static Body[] InterfaceBodies(ClampDrawing r,Component p){
            var list=new List<Body>();
            double radius=r.OD/2,w=r.E,pi=Math.PI;
            var sides=new[]{-1,1};
            if(r.Family=="PA7")return FlatRiser(r,p);
            if(r.Family=="PA20"||r.Family=="PCL")return ClipBase(r);
            if(r.Riser){
                double t=Math.Min(r.A*.55,(p.width-r.OD)/9),gap=r.B/2;
                double ext=p.width/2+1.6*r.A;
                foreach(var s in sides){
                    double phi=s>0?0:pi;
                    list.Add(Band(radius,t,p.height,phi,phi+pi));
                    foreach(var j in sides){
                        double low=radius;
                        list.Add(Plate(j*(low+ext)/2,0,s*(gap+t/2),ext-low,p.height,t));
                        // Transition between the pressed bore and the flat wings.
                        list.Add(Plate(j*(radius+t/2),0,s*gap/2,t,p.height,gap+t));
                    }
                }
                foreach(var j in sides){
                    Bolt(list,2*gap+5*r.A,r.A,1,j*p.width/2,0);
                    double x=j*(radius+(p.width/2-radius)*.38);
                    if(r.Family=="PA4")Bolt(list,2*gap+5*r.A,r.A,1,x,0);
                    else foreach(var side in sides)
                        foreach(var piece in Scale("BOLT",2*gap+5*r.A,1.72*r.A,1.72*r.A,0))
                            list.Add(Turn(piece,1,x,side*p.height*.235,0));
                }
                foreach(var part in list)Turn(part,3);
            }else if(r.Family=="PA22"){
                // PA22 and PA23 share a nominal seat. A is base height and F is the inside radius.
                list.Add(Band(r.F,r.H,w,0,pi));
                foreach(int j in sides){
                    double low=r.F,reach=r.C/2-low;
                    list.Add(Plate(j*(low+r.H/2),0,-r.A/2,r.H,w,r.A));
                    list.Add(Plate(j*(low+reach/2),0,-r.A+r.H/2,reach,w,r.H));
                    foreach(var y in (w>2*r.D?new[]{-r.D/2,r.D/2}:new[]{0.0}))
                        list.Add(Turn(Band(r.G*.5,r.G*.19,r.H*.15,0,2*pi,0),3,j*r.B/2,y,-r.A+r.H));
                }
            }else if(r.Family=="PA8"){
                double pitch=r.B/2;
                list.Add(Ubolt(r));
                foreach(int j in sides){
                    // The diagram's C is the centreline to the rod end. D is the threaded length.
                    foreach(var frac in new[]{.27,.78})list.Add(Turn(Band(.495*w,.30*w,w*.52,0,2*pi,2),3,j*pitch,0,-r.C+r.D*frac));
                }
            }else if(r.Family=="PA10"){
                double shift=r.D-radius;
                list.Add(Band(r.D,r.H,w,pi,2*pi,2,shift));
                foreach(int j in sides){
                    list.Add(Plate(j*(r.D+r.H/2),0,(r.F+shift)/2,r.H,w,r.F-shift));
                    list.Add(Plate(j*(r.D+r.H+r.G/2),0,(r.F+r.A)/2,r.G,w,r.A-r.F));
                }
                list.Add(Plate(0,0,r.A+r.G/2,2*(r.D+r.H+r.G),w,r.G));
                Bolt(list,2*(r.D+r.G+r.H)+3*r.C,r.C,0,0,r.F);
                Bolt(list,4*r.B,r.B,1,0,r.A+r.B);
            }else{
                // Dynamic restraints. C locates the pin above the centreline.
                double t=Math.Min(r.A*.5,(r.C-radius)*.32),pin=r.A;
                if(r.Family=="RP5"){
                    foreach(var j in sides){
                        double phi=j>0?0:pi;
                        list.Add(Band(radius,t,w,phi-pi/2,phi+pi/2));
                        list.Add(Plate(j*(r.B+t)/2,0,(radius+r.C+pin)/2,t,w,r.C+pin-radius));
                        list.Add(Plate(j*(r.B+t)/2,0,-radius-1.8*t,t,w,3.6*t));
                    }
                    foreach(var z in new[]{-radius-2*t,radius+(r.C-radius)*.34})Bolt(list,r.B+6*t,t,0,0,z);
                }else{
                    double half=r.F/2;
                    t=Math.Min(t,r.F-r.OD);
                    list.Add(Band(radius,t,Math.Min(r.D,w),pi,2*pi,0));
                    foreach(var j in sides){
                        // Make a single U-bolt leg on each side at the drawing pitch.
                        list.Add(Plate(j*half,0,radius*.58,t,t,radius*1.16,0));
                        list.Add(Plate(j*(radius+half+t/2)/2,0,0,half-radius+t/2,t,t,0));
                        list.Add(Plate(j*half,0,radius+1.8*t,1.5*t,1.5*t,t,0));
                    }
                    list.Add(Plate(0,0,radius+t,r.F+3*t,r.D,2*t));
                    list.Add(Plate(0,0,(radius+r.C+pin)/2,2*pin,w,r.C+pin-radius));
                    if(r.Family=="RY4")foreach(var j in sides)
                        list.Add(Plate(j*pin,0,radius+(r.C-radius)*.35,pin,w,.7*(r.C-radius)));
                }
                Bolt(list,Math.Max(r.B+3*pin,4*pin),pin,0,0,r.C);
            }
            return list.ToArray();
        }
    }
}

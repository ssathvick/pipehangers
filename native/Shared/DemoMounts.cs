using System;
using System.Collections.Generic;
using System.Linq;

namespace PHS.PlantLink {
    public static partial class Geometry {
        // Visual training fixtures, local millimetres. No live wire field enables
        // these bodies. All dimensions not supplied by the exercise are illustrative.
        static Body[] DemoAssembly(ClampDrawing c,double[] m){
            int n;
            switch(c.Family){
                case "HS": n=1;break;
                case "COUNTERWEIGHT": case "STRUT-RISER": case "STRUT-SS": n=2;break;
                case "STRUT-DOUBLE": case "TR": n=3;break;
                default: n=5;break;
            }
            if(m.Length!=n||m.Any(v=>!(Math.Abs(v)<=20000)))
                throw new InvalidOperationException("Download fresh demo mounting dimensions.");
            var parts=new List<Body>();
            if(c.Family=="PTB"||c.Family=="TR")DemoBase(parts,c,m);
            else if(c.Family=="COUNTERWEIGHT")DemoLever(parts,c,m);
            else DemoRestraint(parts,c,m);
            return parts.ToArray();
        }
        static readonly int[] signs={-1,1};
        // phs_clamps_horizontal.blend, with the original nut and hex head.
        static void DemoBolt(List<Body> list,double x,double y,double z,double length,double dia,int axis){
            foreach(var b in Scale("BOLT",length,1.72*dia,1.72*dia,0))
                list.Add(Turn(b,axis,x,y,z));
        }
        static Body Post(double x,double y,double a,double b,double radius,double wall,int paint){
            if(!(b>a&&wall>0&&radius>wall))throw new InvalidOperationException("Check demo post dimensions.");
            return Turn(Band(radius-wall,wall,b-a,0,2*Math.PI,paint),3,x,y,(a+b)/2);
        }
        // The paired halves meet a common tangent bore. Bolt locations are
        // schematic and confined to the projecting tabs outside the pipe.
        static void DemoCollar(List<Body> list,double r,double y,double width,double t,int paint){
            double gap=.025,dia=Math.Min(width*.46,t*1.32);
            foreach(int side in signs){
                double start=side<0?Math.PI:0;
                list.Add(Turn(Band(r,t,width,start+gap,start+Math.PI-gap,paint),0,0,y));
                foreach(int s in signs)
                    list.Add(Plate(s*(r+1.92*t),y,side*(t*.49+r*gap),3.84*t,width,t,paint));
                DemoBolt(list,side*(r+2.35*t),y,0,4.6*t+r*gap*2,dia,1);
            }
        }
        static void DemoBase(List<Body> list,ClampDrawing c,double[] m){
            bool tr=c.Family=="TR";
            double r=c.OD/2,drop=tr?m[2]:m[0],width=tr?Math.Min(c.A,m[0]*2.2):m[1];
            double plate=tr?Math.Min(drop*.11,width*.08):m[2];
            double post=(tr?m[0]:m[3])/2,wall=tr?m[1]:m[4];
            double t=Math.Min(r*.13,wall),foot=-r-drop,top=foot+plate;
            if(!(post<r&&post>wall&&wall>0&&width>2*post&&drop>plate+t+c.F))
                throw new InvalidOperationException("Check allowable demo branch, opening and base dimensions.");
            // Curved reinforcing pad. TR insulation is relieved over this zone.
            double depth=Math.Min(c.B,post*2.6),arc=Math.Asin(post/r)+.14;
            list.Add(Band(r,t,depth,1.5*Math.PI-arc,1.5*Math.PI+arc,2));
            var stem=Post(0,0,top,-r-t,post,wall,0);
            // Cope the end of the tube to the underside of the pad.
            for(int k=0;k<stem.XYZ.Length;k+=3){
                double x=stem.XYZ[k];
                if(stem.XYZ[k+2]>top+.00001)stem.XYZ[k+2]=-Math.Sqrt((r+t)*(r+t)-x*x)+.15;
            }
            list.Add(stem);
            list.Add(Post(0,0,top,top+plate*.65,post+wall,wall+.3,1));
            if(tr){
                // Bolted flange beneath a short insulated branch.
                list.Add(Post(0,0,foot,top,width/2,width/2-post+wall,2));
                list.Add(Post(0,0,foot-plate,foot,width/2,width/2-post+wall,0));
                list.Add(Post(0,0,foot-plate*2.3,foot-plate,post,wall,0));
                for(int i=0;i<8;i++){
                    double angle=(i+.5)*Math.PI/4;
                    DemoBolt(list,width*.395*Math.Cos(angle),width*.395*Math.Sin(angle),foot,plate*3.8,plate*.78,1);
                }
            }else{
                // Free sliding plate, only the separate guides have anchors.
                double d=Math.Min(c.B,width*.77);
                list.Add(Plate(0,0,foot+plate/2,width,d,plate,2));
                list.Add(Plate(0,0,foot-plate*.36,width+6*plate,d*1.1,plate*.72,0));
                foreach(int s in signs){
                    double x=s*(width/2+1.43*plate);
                    list.Add(Plate(x,0,foot+plate*.65,plate*2.25,d*.84,plate*1.3,1));
                    list.Add(Plate(s*(width/2+.6*plate),0,foot+plate*1.6,plate*3.7,d*.84,plate*.6,2));
                    foreach(int q in signs)DemoBolt(list,x,q*d*.28,foot+plate*.56,plate*4.7,plate*.87,1);
                }
            }
        }
        static void DemoLever(List<Body> list,ClampDrawing c,double[] m){
            double r=c.OD/2,t=r*.14,depth=Math.Min(c.B*.38,r);
            DemoCollar(list,r,0,depth,t,2);
            // Preserve the workbook arm ratio. Enlarge very small training
            // levers together to separate the suspended stack from the pipe.
            if(Math.Min(m[0],m[1])<=0)throw new InvalidOperationException("Missing demo lever arms.");
            double span=Math.Min(c.A*.8,Math.Max(r*3.7,m[0]+m[1]));
            double pivot=span*m[0]/(m[0]+m[1]),z=Math.Min(c.C*.55,r*5.3);
            double a=r+t*.88,b=a+4*t;
            list.Add(Plate(0,0,a+t*.5,6*t,depth*.75,t,1));
            foreach(int s in signs){
                list.Add(Plate(0,s*t*1.5,(a+b+t)/2,3.7*t,t,b-a+t,2));
                list.Add(Plate(pivot,s*t*2.75,z+2*t,4*t,t,8*t,0));
                list.Add(Plate(span*.5,s*t*1.37,z,span+4*t,t,3*t,2));
            }
            DemoFoot(list,pivot,z+6*t,.71,1);
            list.Add(Post(0,0,b,z,t*.83,t*.8,0));
            DemoBolt(list,0,0,b,7*t,1.36*t,2);
            foreach(double x in new[]{0,pivot,span})DemoBolt(list,x,0,z,x==pivot?10*t:7*t,t*1.45,2);
            list.Add(Post(span,0,z-15*t,z,t*.77,t*.73,0));
            // Original PHS counterweight discs and locking nuts, centred on
            // the weight rod using the extents of the catalogue assembly.
            var stack=Scale("COUNTERWEIGHT",span*1.8,span*.53,span*1.014,0).ToArray();
            for(int i=41;i<=50;i++){
                var piece=stack[i];
                list.Add(Turn(piece,0,span+span*1.8*.367,0,z-5.3*t));
            }
        }
        // UA5M12 has four 9 mm anchor holes on a 120 mm square.
        static void DemoFoot(List<Body> parts,double x,double baseZ,double scale,int finish){
            var src=DemoUA5M12;
            var v=src.XYZ.Select(val=>val*scale).ToArray();
            parts.Add(Turn(new Body(finish,v,(int[])src.Triangles.Clone()),3,x,0,baseZ+4*scale));
            foreach(int i in signs)foreach(int j in signs)
                DemoBolt(parts,x+i*60*scale,j*60*scale,baseZ+4*scale,26*scale,7.5*scale,1);
        }
        static void DemoRestraint(List<Body> list,ClampDrawing c,double[] m){
            bool snubber=c.Family=="HS",twin=c.Family=="STRUT-DOUBLE";
            bool incline=c.Family=="STRUT-INCLINED",stainless=c.Family=="STRUT-SS";
            double r=c.OD/2,t=r*.143;
            // The HS pin and gap are visual details from the training sketch.
            double pin=snubber?12:m[m.Length-2],bore=snubber?13:m[m.Length-1];
            if(!(pin>0&&bore>=pin&&bore<r&&(!twin||m[0]>0)))throw new InvalidOperationException("Check demo pin fit and spacing.");
            double pitch=twin?m[0]:0,offset=incline?m[2]:0;
            double angle=incline?(m[0]+m[1])*Math.PI/360:0;
            int finish=stainless?0:2;
            double w=twin?Math.Min(pitch*.69,r*.6):Math.Min(c.B*.46,r*.97);
            if(twin){
                foreach(int s in signs)DemoCollar(list,r,s*pitch/2,w,t,finish);
            }else DemoCollar(list,r,0,w,t,finish);
            if(c.Riser){
                // Twin anti-slip stops at the upper edge of the vertical collar.
                foreach(int s in signs)list.Add(Plate(s*(r+t),w/2+t,0,2*t,t*2,t*3,1));
            }
            double baseZ=r+t*.86,bridge=baseZ+t*1.48;
            double depth=Math.Max(pitch+w,4.5*pin);
            list.Add(Plate(offset*.5,0,(baseZ+bridge)/2,Math.Abs(offset)+pin*4,depth,bridge-baseZ,finish));
            double gap=snubber?18:pin*1.62;
            double size=pin/12,pivot=bridge+size*30;
            double length=snubber?m[0]:Math.Min((c.Riser?c.A*.97:c.C*.51),r*6.4);
            if(!(length>pin*4))throw new InvalidOperationException("Check simulated pin span.");
            // Two opposed UA1M12 lugs per end. Keep the source pin origin,
            // adapting the original 14 mm opening to the simulated bore.
            for(int end=0;end<=1;end++){
                double joint=pivot+length*end;
                int direction=end==0?1:-1;
                foreach(int s in signs){
                    double y=s*(gap+8*size)/2;
                    var lug=DemoUA1M12;
                    var v=(double[])lug.XYZ.Clone();
                    for(int j=0;j<v.Length;j+=3){
                        double k=Math.Abs(v[j])<8&&Math.Abs(v[j+2])<8?bore/14:size;
                        v[j]=offset-direction*k*v[j];
                        v[j+1]=y+size*v[j+1];
                        v[j+2]=joint-direction*k*v[j+2];
                    }
                    list.Add(new Body(finish,v,(int[])lug.Triangles.Clone()));
                    list.Add(Turn(Band(bore/2,pin*.5,pin*.19,0,2*Math.PI,0),0,offset,y+s*pin*.42,joint));
                }
                DemoBolt(list,offset,0,joint,gap+pin*3.7,pin,2);
            }
            DemoFoot(list,offset,pivot+length+size*30,size,stainless?2:0);
            if(snubber){
                // HS.glb eye axes are at +/-0.44 of the overall X extent.
                double scale=length/.88;
                var cylinder=Scale("HS",scale,scale*.15261,scale*.20255,0).ToArray();
                for(int i=0;i<cylinder.Length;i++){
                    var piece=cylinder[i];
                    if(i==12||i==27||i>=41)
                        for(int j=1;j<piece.XYZ.Length;j+=3)piece.XYZ[j]*=gap*.98/(scale*.15261*.494);
                    list.Add(Turn(piece,1,-scale*.20255*.123,0,pivot+length/2));
                }
            }else{
                // rigid_strut.blend. Reuse its adjuster, barrel and two eyes.
                // Replace the stock clamp (different bore) with the exercise fit.
                double span=length/(.464+.233);
                var strut=Scale("RS",span,pin*2.12,pin*10.16,0).ToArray();
                foreach(int k in new[]{4,11,12,17,18}){
                    Body b=strut[k];
                    if(k==4&&!stainless)b=new Body(2,b.XYZ,b.Triangles);
                    list.Add(Turn(b,1,offset+pin*.066,-pin*.142,pivot+span*.233));
                }
            }
            if(c.Riser||incline){
                double co=Math.Cos(angle),si=Math.Sin(angle);
                foreach(var b in list){
                    var v=b.XYZ;
                    for(int j=0;j<v.Length;j+=3){
                        double x=v[j],y=v[j+1],z=v[j+2];
                        // Riser maps local pipe Y to up and support Z to east.
                        v[j]=c.Riser?z:co*x+si*z;
                        v[j+1]=c.Riser?x:y;
                        v[j+2]=c.Riser?y:co*z-si*x;
                    }
                }
            }
        }
    }
}

using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;

namespace PHS.PlantLink {
    public static partial class Geometry {
        // Protocol 6. Only a server-resolved M17 schedule or an isolated
        // simulation can supply bearing geometry. Dimensions are millimetres.
        internal static Body[] MountBodies(string family,double od,double[] d) {
            bool riser=family=="PA7";
            if((!riser&&family!="PA8"&&family!="PCL"&&family!="PA20")||
               d.Length<22||d.Length>412||(d.Length-12)%10!=0||!d.All(n=>Math.Abs(n)<=20000)||
               d[7]!=17||d[6]!=(riser?1:0)||d[3]<od||d[4]<1||d[4]>5000||d[5]<0||d[5]>200||
               d[8]>d[9]||d[10]<0||d[10]<d[8]-.00001||d[10]>d[9]+.00001||d[11]<0||d[11]>5000)
                throw new InvalidDataException("Invalid reviewed mounting schedule.");
            var bodies=new List<Body>();
            for(int i=12;i<d.Length;i+=10){
                int type=(int)d[i],finish=(int)d[i+1];
                double x=d[i+2],y=d[i+3],z=d[i+4],a=d[i+5],b=d[i+6],c=d[i+7],angle=d[i+8],arc=d[i+9];
                if(type!=d[i]||type<0||type>2||finish!=d[i+1]||finish<0||finish>7||
                    Math.Min(a,Math.Min(b,c))<=0||(type>0&&(arc<=0||arc>360)))
                    throw new InvalidDataException("Invalid mounting surface.");
                bodies.Add(type==0?Plate(x,y,z,a,b,c,finish):
                    Turn(Band(a,b,c,angle*Math.PI/180,(angle+arc)*Math.PI/180,finish),type==2?3:0,x,y,z));
            }
            var lo=new[]{double.PositiveInfinity,double.PositiveInfinity,double.PositiveInfinity};
            var hi=lo.Select(n=>-n).ToArray();
            foreach(var body in bodies)for(int i=0;i<body.XYZ.Length;i++){
                int axis=i%3;
                lo[axis]=Math.Min(lo[axis],body.XYZ[i]);hi[axis]=Math.Max(hi[axis],body.XYZ[i]);
            }
            for(int j=0;j<3;j++)if(!(d[j]>0&&Math.Abs(hi[j]-lo[j]-d[j])<.002))
                throw new InvalidDataException("Mounting limits differ from the released assembly.");
            return bodies.ToArray();
        }
    }
}

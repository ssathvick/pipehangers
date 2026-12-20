using System;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;
using PHS.PlantLink;

public class Smoke
{
    public class Metres {
        public double X {get;private set;}
        public double Y {get;private set;}
        public double Z {get;private set;}
        public Metres(double x,double y,double z){X=x;Y=y;Z=z;}
    }
    public class Millimetres {
        public double East {get;private set;}
        public double North {get;private set;}
        public double Up {get;private set;}
        private Millimetres(){}
        public static Millimetres Create(double e,double n,double u){return new Millimetres {East=e,North=n,Up=u};}
    }
    public class Local : IChannel
    {
        public Func<int,Edit,Revision> Handler;
        public Task<Revision> Exchange(int revision,Edit edit) { return Task.FromResult(Handler(revision,edit)); }
    }
    public class Host : ITarget {
        public string Key {get{return "plant-test";}}
        public Point Point=new Point(1000,2100,930,"","");
        public Point Read(){return Point;}
        public void Write(Point expected,Point wanted) {
            Check(Point.Same(expected),"stale host");
            Point=wanted;
        }
    }
    static void Check(bool ok,string label) { if(!ok)throw new Exception(label); }
    static readonly string id=Guid.NewGuid().ToString();
    static Revision Snap(int rev) {
        return new Revision {revision=rev,project="p",tag="QA",parts=new[]{
            new Component {id="VS",uid=id,label="QA-1",material="A",x=10,y=20,z=30,width=5,height=9,depth=8}
        }};
    }
    static async Task Refused(Sync s) {
        try{await s.Tick();}catch(InvalidOperationException){Check(!s.Live,"halt");return;}
        throw new Exception("Expected rejection");
    }
    static async Task Tests() {
        var channel=new Local {Handler=(r,edit)=>new Revision {revision=r}};
        var host=new Host();
        var link=new Sync(channel,Snap(1));
        var binding=link.Bind(link.Snapshot.parts[0],host,0);
        bool refused=false;
        try{link.Bind(link.Snapshot.parts[0],host,0);}catch(InvalidOperationException){refused=true;}
        Check(refused,"duplicate");
        await link.Tick();
        Check(host.Point.Same(new Point(1000,2100,930,"QA-1","A")),"initialization");
        host.Point=new Point(1011,2122,963,"QA-1","A");
        link.Stage(binding,"QA-2","B");
        var next=Snap(2);
        string key=null;
        channel.Handler=(r,edit)=>{
            if(r==0)return next;
            if(key==null){key=edit.request;throw new HttpRequestException("lost receipt");}
            Check(edit.request==key&&edit.revision==1,"retry operation");
            var change=edit.parts.Single();
            Check(change.label=="QA-2"&&change.material=="B"&&change.x==21&&change.y==-13&&change.z==8,"host to PHS axes and fields");
            var p=next.parts[0];
            p.x=change.x;p.y=change.y;p.z=change.z;p.label=change.label;p.material=change.material;
            return new Revision {revision=2,saved=true};
        };
        await link.Tick();
        Check(host.Point.Same(new Point(1011,2122,963,"QA-2","B")),"canonical read-back");
        var third=Snap(3);
        third.parts[0].z=77;
        channel.Handler=(r,edit)=>{Check(edit==null,"echo");return third;};
        await link.Tick();
        Check(host.Point.Same(new Point(1000,2053,930,"QA-1","A")),"reverse axes");
        channel.Handler=(r,edit)=>{host.Point=new Point(1200,2053,930,"QA-1","A");return Snap(4);};
        await Refused(link);
        Check(host.Point.E==1200,"concurrent move preserved");
        Console.WriteLine("PASS Anchor, duplicate prevention, movement, grade, part mark, retry, reverse and concurrent edit");
        foreach(string error in new[]{"missing","resized","retyped","rotated","tag","wrong project"}) {
            channel.Handler=(r,edit)=>new Revision {revision=r};
            var s=new Sync(channel,Snap(1));
            s.Bind(s.Snapshot.parts[0],new Host(),0);
            await s.Tick();
            var update=Snap(2);
            switch(error){
                case "missing":update.parts=new Component[0];break;
                case "resized":update.parts[0].height++;break;
                case "retyped":update.parts[0].id="unknown";break;
                case "rotated":update.parts[0].angle=45;break;
                case "tag":update.tag="different";break;
                default:update.project="other";break;
            }
            channel.Handler=(r,edit)=>update;
            await Refused(s);
        }
        Console.WriteLine("PASS Deleted, resized, replaced, rotated, retagged and foreign mappings halted");
        var m=new Metres(1.2,0.3,4.8);
        var mm=Millimetres.Create(40,60,80);
        string identity="A";
        var fields=new string[]{"",""};
        var metric=new PositionAdapter(()=>identity,()=>m,v=>m=(Metres)v,1000,()=>fields,(a,b)=>fields=new[]{a,b});
        var local=new PositionAdapter(()=>"B",()=>mm,v=>mm=(Millimetres)v,1,null,null);
        Check(metric.Read().Near(new Point(1200,300,4800)),"metres");
        var two=Snap(1);var second=Snap(1).parts[0];second.uid=Guid.NewGuid().ToString();
        two.parts=two.parts.Concat(new[]{second}).ToArray();
        var pair=new Sync(channel,two);
        pair.Bind(two.parts[0],metric,90);
        pair.Bind(two.parts[1],local,0);
        channel.Handler=(r,e)=>new Revision {revision=1};
        await pair.Tick();
        var multi=Snap(2);
        multi.parts[0].x+=100;
        var b2=Snap(2).parts[0];b2.uid=second.uid;b2.y-=25;
        multi.parts=multi.parts.Concat(new[]{b2}).ToArray();
        channel.Handler=(r,e)=>multi;
        await pair.Tick();
        Check(Math.Abs(m.Y-0.4)<1e-9&&fields[1]=="A"&&mm.Up==105,"rotation and units");
        identity="C";
        await Refused(pair);
        Console.WriteLine("PASS Simulated vendor position APIs, metadata, unit scaling, rotation, multiple bindings and identity change");
        using(var a=new Cloud())using(var b=new Cloud()){
            Check(a.Code!=b.Code && a.Code.Replace("-","").Length==24,"unique code");
        }
        Console.WriteLine("PASS Device code isolation");
    }
    public static int Main(string[] args) {
        if(args.Length==2&&args[0]=="--demo"){foreach(var row in PluginDemo.Run(args[1]))Console.WriteLine(row);return 0;}
        try{Tests().GetAwaiter().GetResult();return 0;}
        catch(Exception ex){Console.Error.WriteLine(ex);return 1;}
    }
}

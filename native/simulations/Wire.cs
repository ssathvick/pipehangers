using System;
using System.IO;
using System.Linq;
using System.Runtime.Serialization.Json;
using System.Text;
using System.Threading.Tasks;
using PHS.PlantLink;

// The Node harness routes these exact desktop JSON messages into the project
// worker and a disposable local database. Never supply a live session token here.
public sealed class Wire : IChannel
{
    readonly string secret=Console.ReadLine();
    public Task<Revision> Exchange(int revision,Edit edit){
        var request=new Packet{mode="plant-v2",secret=secret,revision=revision,edit=edit};
        using var output=new MemoryStream();
        new DataContractJsonSerializer(typeof(Packet)).WriteObject(output,request);
        Console.WriteLine(Encoding.UTF8.GetString(output.ToArray()));
        var line=Console.ReadLine()??throw new IOException("Worker stopped");
        using var input=new MemoryStream(Encoding.UTF8.GetBytes(line));
        return Task.FromResult((Revision)new DataContractJsonSerializer(typeof(Revision)).ReadObject(input));
    }
    public async Task Exercise(IAssemblyStore store,Revision first){
        var sync=new ManagedSync(this,first,store,new Point(1000,2000,3000),true,true,true);
        await sync.Tick();
        if(sync.ConnectionCount!=1)throw new Exception("The scheduled support did not connect.");
        string original=store.Read().Single(m=>m.Value.id=="VS").Value.uid;
        await sync.Tick(sync.Panel("copy",original));
        string uid=store.Read().Single(m=>m.Value.uid!=original&&m.Value.id=="VS").Value.uid;
        await sync.Tick(sync.Panel("update",uid,345,210,122));
        await sync.Tick(sync.Panel("remove",uid));
        Console.WriteLine("web");
        await sync.Tick();
        var result=store.Read();
        if(result.Length!=3||result.Single(m=>m.Value.uid==original).Value.width!=450)
            throw new Exception("Reverse web sync failed");
        Console.WriteLine("remove");
        await sync.Tick();
        if(store.Read().Single(m=>m.Value.id=="VS").Value.uid!=original||sync.Current.revision!=6||sync.ConnectionCount!=1)throw new Exception("Unexpected final model");
        sync.Stop();
    }
}

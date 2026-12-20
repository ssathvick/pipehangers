using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Runtime.Serialization;
using System.Runtime.Serialization.Json;
using System.Security.Cryptography;
using System.Text;
using System.Threading.Tasks;

namespace PHS.PlantLink
{
    [DataContract]
    public class Change
    {
        [DataMember(IsRequired=true)] public string uid;
        [DataMember(IsRequired=true)] public string label;
        [DataMember(IsRequired=true)] public string material;
        [DataMember(IsRequired=true)] public double x;
        [DataMember(IsRequired=true)] public double y;
        [DataMember(IsRequired=true)] public double z;
    }
    [DataContract]
    public sealed class Component : Change
    {
        // Inbound only. Project editors cannot supply an approved schedule in an edit.
        internal string Schedule;
        // Set only by the isolated exercise readers. Never a live wire field.
        internal double[] DemoMount;
        internal bool DemoFamily;
        internal TourFit Fit;
#if PHS_BROWSER || PHS_SIMULATION
        // Computed in the demo runtime only. Never a transport field.
        internal Body[] RunBodies;
#endif
        internal bool Training; // Local exercise reader only. No DataMember.
        [DataMember(EmitDefaultValue=false)] private string approvedSchedule {get{return null;}set{Schedule=value;}}
        [DataMember(EmitDefaultValue=false)] public bool insulated;
        [DataMember(IsRequired=true)] public string id;
        [DataMember(IsRequired=true)] public double width;
        [DataMember(IsRequired=true)] public double height;
        [DataMember(IsRequired=true)] public double depth;
        [DataMember(IsRequired=true)] public double angle;
        public override string ToString() {
            return label+"  /  "+id+"  ["+uid.Substring(0,8)+"]";
        }
    }
    [DataContract]
    public sealed class Revision
    {
        [DataMember(IsRequired=true)] public int revision;
        [DataMember] public string project;
        [DataMember] public string tag;
        [DataMember] public Component[] parts;
        [DataMember] public bool saved;
    }
    [DataContract]
    public sealed class Edit
    {
        [DataMember] public int revision;
        [DataMember] public string request=Guid.NewGuid().ToString();
        [DataMember(EmitDefaultValue=false)] public Change[] parts;
        [DataMember(EmitDefaultValue=false)] public Operation[] ops;
    }
    [DataContract]
    internal sealed class Packet
    {
        [DataMember] internal string mode="plant-v1";
        [DataMember] internal int scheduleVersion=6;
        [DataMember] internal string secret;
        [DataMember] internal int revision;
        [DataMember] internal Edit edit;
        [DataMember] internal bool stop;
    }

    public interface IChannel
    {
        Task<Revision> Exchange(int revision,Edit edit);
    }
#if !PHS_BROWSER
    public sealed class Cloud : IChannel, IDisposable
    {
        const string Endpoint="https://pipehangers.co.in/api/cad-link";
        readonly HttpClient http=new HttpClient(new HttpClientHandler {
#if !NET8_0_OR_GREATER
            // Legacy .NET Framework hosts can default to pre-TLS 1.2. Scope this to our client.
            SslProtocols=System.Security.Authentication.SslProtocols.Tls12,
#endif
            AllowAutoRedirect=false, UseCookies=false
        }) { Timeout=TimeSpan.FromSeconds(15), MaxResponseContentBufferSize=512*1024 };
        string secret;
        public string Code {get; private set;}
        readonly string mode;
        public Cloud():this(false){}
        public Cloud(bool managed)
        {
            mode=managed?"plant-v2":"plant-v1";
            var bytes=new byte[32];
            using (var rng=RandomNumberGenerator.Create()) rng.GetBytes(bytes);
            secret=BitConverter.ToString(bytes).Replace("-","");
            Array.Clear(bytes,0,bytes.Length);
            using (var h=SHA256.Create()) {
                var hash=h.ComputeHash(Encoding.ASCII.GetBytes(mode+":"+secret));
                Code=String.Join("-",Enumerable.Range(0,6).Select(i=>BitConverter.ToString(hash,2*i,2).Replace("-","")));
            }
        }
        public Task<Revision> Exchange(int revision,Edit edit)
        {
            return Send(new Packet {mode=mode,revision=revision, edit=edit, secret=secret});
        }
        public async Task Stop()
        {
            try { await Send(new Packet {mode=mode,secret=secret,stop=true}); }
            finally { Dispose(); }
        }
        public void Dispose() {secret=null; Code=null; http.Dispose();}
        async Task<Revision> Send(Packet packet)
        {
            if (packet.secret==null) throw new ObjectDisposedException("Link");
            byte[] data;
            using(var ms=new MemoryStream()) {
                new DataContractJsonSerializer(typeof(Packet)).WriteObject(ms,packet);
                data=ms.ToArray();
            }
            using(var content=new ByteArrayContent(data)) {
                content.Headers.ContentType=new System.Net.Http.Headers.MediaTypeHeaderValue("application/json");
                using(var response=await http.PostAsync(Endpoint,content)) {
                    switch((int)response.StatusCode) {
                        case 401: throw new InvalidOperationException("Pair this code first, or reconnect after expiry.");
                        case 409: throw new InvalidOperationException("Newer cloud revision. Compare both copies before reconnecting.");
                        case 412: throw new InvalidOperationException("The approved pipe reference is stale or unavailable. Review the project in PHS CAD and reconnect.");
                        case 422: throw new InvalidOperationException("Check the mapped components and limits in PHS.");
                    }
                    if (!response.IsSuccessStatusCode) throw new InvalidOperationException("PHS returned HTTP "+(int)response.StatusCode);
                    if(packet.stop) return null;
                    using(var stream=await response.Content.ReadAsStreamAsync())
                        return (Revision)new DataContractJsonSerializer(typeof(Revision)).ReadObject(stream);
                }
            }
        }
    }
#endif
}

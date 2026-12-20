using System;
using System.Linq;
using System.Collections.Generic;
using System.Net.Http;
using System.Text;
using System.Text.Json;
using System.Security.Cryptography;
using System.Threading.Tasks;
using Autodesk.AutoCAD.ApplicationServices;
using Autodesk.AutoCAD.DatabaseServices;
using Autodesk.AutoCAD.EditorInput;
using Autodesk.AutoCAD.Geometry;
using Autodesk.AutoCAD.Runtime;
using App = Autodesk.AutoCAD.ApplicationServices.Core.Application;
using Timer = System.Windows.Forms.Timer;
using Err = System.InvalidOperationException;

[assembly: CommandClass(typeof(PipeHangers.Link))]
namespace PipeHangers;

internal record Part(string uid,string label,string material,double x,double y,double z,double angle,
                     double width,double height,double depth,double[][]? lines=null);
internal record Stamp(string project,string uid,string label,string material,double width,double height,double depth,string source);
internal record Item(ObjectId id,Stamp stamp,Part data);
internal record Reply(string? error,int revision,string? project,string? tag,Part[]? parts,bool saved);
internal record Packet(string request,int revision,object[] parts);
public partial class Link {
 const string Reg="PHS_LINK_1";
 const string Endpoint="https://pipehangers.co.in/api/cad-link";
 static readonly HttpClient Http=new(new HttpClientHandler{AllowAutoRedirect=false,UseCookies=false}){Timeout=TimeSpan.FromSeconds(15)};
 static readonly Timer Timer=new(){Interval=1000};
 static Document Doc=>App.DocumentManager.MdiActiveDocument;
 static Document? bound;
 static string secret="",project="",tag="",last="";
 static int revision;
 static DateTime due;
 static List<Part> baseline=new();
 static List<Part>? sent;
 static Packet? pending;
 static Task<Reply>? flight;
 static bool paused;
 static void Log(string msg){if(msg!=last){Doc.Editor.WriteMessage("\nPHS | "+msg+"\n");last=msg;}}
 static double R(double n)=>Math.Round(n,6);
 static double A(double a)=>R((a%360+360)%360)%360;
 static Part Rounded(Part p)=>p with{x=R(p.x),y=R(p.y),z=R(p.z),angle=A(p.angle),width=R(p.width),height=R(p.height),depth=R(p.depth),lines=null};
 static bool Same(List<Part> a,List<Part> b)=>a.Count==b.Count && a.OrderBy(p=>p.uid).SequenceEqual(b.OrderBy(p=>p.uid));
 static string ShortCode(){
  string hex=Convert.ToHexString(SHA256.HashData(Encoding.ASCII.GetBytes(secret)))[..24];
  return string.Join("-",Enumerable.Range(0,6).Select(i=>hex.Substring(i*4,4)));
 }
 static async Task<Reply> Exchange(string key,int rev,Packet? edit=null,bool stop=false){
  string payload=JsonSerializer.Serialize(new {secret=key,revision=rev,edit,stop});
  using var body=new StringContent(payload,Encoding.UTF8,"application/json");
  using var response=await Http.PostAsync(Endpoint,body).ConfigureAwait(false);
  var text=await response.Content.ReadAsStringAsync().ConfigureAwait(false);
  if(!text.TrimStart().StartsWith("{"))throw new Err("Service returned HTTP "+(int)response.StatusCode+". Check internet access.");
  var reply=JsonSerializer.Deserialize<Reply>(text)??throw new Err("Empty response.");
  if((int)response.StatusCode>=500)throw new Err("Cloud service unavailable.");
  return reply;
 }
 static void Units(){
  if(Doc.Database.Insunits!=UnitsValue.Millimeters || !Doc.Database.TileMode)throw new Err("Use millimetre model space (INSUNITS 4).");
 }
 static void WriteStamp(BlockReference b,Stamp data){
  var values=new List<TypedValue>{new(1001,Reg)};
  foreach(var chunk in JsonSerializer.SerializeToUtf8Bytes(data).Chunk(125))values.Add(new TypedValue(1004,chunk));
  using var rb=new ResultBuffer(values.ToArray()); b.XData=rb;
 }
 static Stamp? ReadStamp(BlockReference b){
  using var rb=b.GetXDataForApplication(Reg);
  if(rb==null)return null;
  return JsonSerializer.Deserialize<Stamp>(rb.AsArray().Where(v=>v.TypeCode==1004).SelectMany(v=>(byte[])v.Value).ToArray());
 }
 static BlockTableRecord Space(Transaction tr,Database db,OpenMode mode){
  var table=(BlockTable)tr.GetObject(db.BlockTableId,OpenMode.ForRead);
  return (BlockTableRecord)tr.GetObject(table[BlockTableRecord.ModelSpace],mode);
 }
 static List<Item> Read(Transaction tr,Database db,bool assignCopies){
  var items=new List<Item>();
  var seen=new HashSet<string>();
  foreach(ObjectId id in Space(tr,db,OpenMode.ForRead)){
   if(id.IsErased||!id.ObjectClass.IsDerivedFrom(RXObject.GetClass(typeof(BlockReference))))continue;
   var b=(BlockReference)tr.GetObject(id,OpenMode.ForRead);
   var s=ReadStamp(b);
   if(s==null||s.project!=project)continue;
   if(!seen.Add(s.uid)){
    if(!assignCopies)throw new Err("Duplicate IDs. Use a blank drawing for a new link.");
    b.UpgradeOpen();
    s=s with{source=s.uid,uid=Guid.NewGuid().ToString()};
    WriteStamp(b,s);seen.Add(s.uid);
   }
   var pt=b.Position;var sc=b.ScaleFactors;
   if(!b.Normal.IsEqualTo(Vector3d.ZAxis)||Math.Min(sc.X,Math.Min(sc.Y,sc.Z))<=0)throw new Err("Undo mirror or 3D tilt on linked blocks.");
   var part=Rounded(new Part(s.uid,s.label,s.material,pt.X,-pt.Y,pt.Z,b.Rotation*180/Math.PI,
    s.width*sc.X,s.height*sc.Y,s.depth*sc.Z));
   items.Add(new Item(id,s,part));
  }
  return items;
 }
 static List<Item> Scan(){
  using var docLock=Doc.LockDocument();
  var db=Doc.Database;
  using var tr=db.TransactionManager.StartTransaction();
  var items=Read(tr,db,true);
  tr.Commit();
  return items;
 }
 static void Append(Transaction tr,Database db,BlockTableRecord space,Part p){
  var table=(BlockTable)tr.GetObject(db.BlockTableId,OpenMode.ForWrite);
  var def=new BlockTableRecord{Name="PHS_"+Guid.NewGuid().ToString("N"),Origin=Point3d.Origin};
  table.Add(def);tr.AddNewlyCreatedDBObject(def,true);
  def.Explodable=false;
  foreach(var l in p.lines!){
   var start=new Point3d(l[0],-l[1],0);var end=new Point3d(l[2],-l[3],0);
   if(start.DistanceTo(end)<1e-8)continue;
   var line=new Line(start,end);def.AppendEntity(line);tr.AddNewlyCreatedDBObject(line,true);
  }
  var b=new BlockReference(new Point3d(p.x,-p.y,p.z),def.ObjectId){Rotation=p.angle*Math.PI/180};
  space.AppendEntity(b);tr.AddNewlyCreatedDBObject(b,true);
  WriteStamp(b,new Stamp(project,p.uid,p.label,p.material,p.width,p.height,p.depth,p.uid));
 }
 static bool Render(Part[] incoming,bool initial){
  if(incoming.Length<1||incoming.Length>150)throw new Err("Unexpected component count.");
  using var docLock=Doc.LockDocument();
  var db=Doc.Database;
  using var tr=db.TransactionManager.StartTransaction();
  var space=Space(tr,db,OpenMode.ForWrite);
  var existing=Read(tr,db,false);
  var before=existing.Select(i=>i.data).ToList();
  var after=incoming.Select(Rounded).ToList();
  if(initial&&existing.Count==0&&space.Cast<ObjectId>().Any(id=>!id.IsErased))
   throw new Err("Start in a blank metric drawing. Existing objects were left unchanged.");
  if(initial&&existing.Count!=0&&!Same(before,after))throw new Err("This DWG differs from the cloud. Keep it and link a new blank drawing.");
  if(!initial&&!Same(before,baseline))throw new Err("Local changes detected. Compare the cloud revision first.");
  var regs=(RegAppTable)tr.GetObject(db.RegAppTableId,OpenMode.ForRead);
  if(!regs.Has(Reg)){
   regs.UpgradeOpen();var app=new RegAppTableRecord{Name=Reg};
   regs.Add(app);tr.AddNewlyCreatedDBObject(app,true);
  }
  foreach(var i in existing)if(!after.Contains(i.data))tr.GetObject(i.id,OpenMode.ForWrite).Erase();
  foreach(var p in incoming)if(!before.Contains(Rounded(p)))Append(tr,db,space,p);
  tr.Commit();
  baseline=after;
  Doc.Editor.Regen();
  return !Same(before,after);
 }

 static void Tick(object? sender,EventArgs e){
  if(paused||bound==null||Doc!=bound||disk?.Busy==true||!Doc.Editor.IsQuiescent||DateTime.UtcNow<due)return;
  if(flight!=null&&!flight.IsCompleted)return;
  try{
   Units();
   if(flight!=null){
    var done=flight;flight=null;
    if(!done.IsCompletedSuccessfully){
     Log("Offline. Changes retained, retrying. "+done.Exception?.GetBaseException().Message);
     due=DateTime.UtcNow.AddSeconds(8);return;
    }
    var r=done.Result;
    if(r.error!=null)throw new Err(r.error);
    if(pending!=null){
     if(!r.saved||r.revision!=pending.revision+1)throw new Err("Unexpected revision. Check project history.");
     revision=r.revision;baseline=sent!;pending=null;sent=null;
     disk!.Request(revision);
     Log("Saved in cloud v"+revision+" | "+baseline.Count+" components | BOM updated");
    }else if(r.parts!=null){
     if(r.project!=project||r.revision<=revision)throw new Err("Cloud version changed unexpectedly.");
     bool changed=Render(r.parts,false);revision=r.revision;tag=r.tag??tag;
     if(changed||disk!.NeedsSave)disk!.Request(revision);
     Log("Received cloud v"+revision+" | "+baseline.Count+" components");
    }
   }
   if(pending==null){
    var items=Scan();
    var now=items.Select(i=>i.data).ToList();
    if(!Same(now,baseline)){
     if(now.Count<1||now.Count>150){Log("Sync waiting. Keep 1 to 150 linked components. Undo the last change.");return;}
     var known=baseline.Select(p=>p.uid).ToHashSet();
     var payload=items.Select(i=>{
      var p=i.data;
      return (object)new {p.uid,from=known.Contains(p.uid)?p.uid:i.stamp.source,p.label,p.material,
          p.x,p.y,p.z,p.angle,p.width,p.height,p.depth};
     }).ToArray();
     pending=new Packet(Guid.NewGuid().ToString(),revision,payload);sent=now;
    }
    // Later edits made while a request was in flight must sync before QSAVE.
    if(disk!=null&&disk.Begin(revision,pending==null)){
     _=WriteDrawing(disk,revision);
     return;
    }
   }
   if(pending!=null||DateTime.UtcNow>=nextPoll){
    flight=Exchange(secret,revision,pending);
    nextPoll=DateTime.UtcNow.AddSeconds(5);
   }
  }catch(System.Exception ex){paused=true;Log("Sync paused. "+ex.Message+" Keep the DWG. Use PHSSTATUS or PHSSTOP.");}
 }
 static DateTime nextPoll;
 static void Close(object? sender,DocumentCollectionEventArgs e){if(e.Document==bound)StopInternal();}
 static void StopInternal(){
  Timer.Stop();Timer.Tick-=Tick;
  App.DocumentManager.DocumentToBeDestroyed-=Close;
  if(secret!="")_ = Exchange(secret,0,null,true).ContinueWith(t=>{_ = t.Exception;},TaskContinuationOptions.OnlyOnFaulted);
  bound=null;disk=null;project="";secret="";tag="";revision=0;baseline.Clear();pending=null;flight=null;sent=null;paused=false;
 }
 [CommandMethod("PHSCONNECT")]
 public static void Connect(){
  try{
   Units();
   if(bound!=null){Log("Already connected. Run PHSSTATUS or PHSSTOP first.");return;}
   DrawingPath();
   secret=Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
   last="";
   Log("Device code "+ShortCode()+"\nOpen pipehangers.co.in/#cad > AutoCAD link. Pair this code, then run PHSSTART.");
  }catch(System.Exception e){Log(e.Message);}
 }
 [CommandMethod("PHSSTART")]
 public static void Start(){
  try{
   Units();
   if(bound!=null||secret==""){Log("Use PHSCONNECT first or stop the existing link.");return;}
   var target=new DwgSave(DrawingPath());
   var r=Task.Run(()=>Exchange(secret,0)).GetAwaiter().GetResult();
   if(r.error!=null||r.parts==null){Log(r.error??"No linked model.");return;}
   var prompt=new PromptKeywordOptions("\nLink "+(r.tag??"project")+" v"+r.revision+" and auto-save cloud edits and the entire current DWG on sync? [Yes/No] ");
   prompt.Keywords.Add("Yes");prompt.Keywords.Add("No");prompt.AllowNone=false;
   var answer=Doc.Editor.GetKeywords(prompt);
   if(answer.Status!=PromptStatus.OK||answer.StringResult!="Yes")return;
   if(!target.Matches(DrawingPath()))throw new Err("Drawing changed. Check the file and try again.");
   project=r.project!;tag=r.tag!;bool changed=Render(r.parts,true);
   revision=r.revision;bound=Doc;paused=false;due=nextPoll=DateTime.UtcNow;
   disk=target;
   if(changed)disk.Request(revision);
   Timer.Tick+=Tick;Timer.Start();App.DocumentManager.DocumentToBeDestroyed+=Close;
   Log("Live "+tag+" v"+revision+" | "+baseline.Count+" blocks | ZOOM Extents, PHSSTATUS, PHSSET, PHSSTOP");
  }catch(System.Exception ex){Log("Start failed. "+ex.GetBaseException().Message);}
 }
 [CommandMethod("PHSSTOP")]
 public static void Stop(){
  if(bound!=null&&bound!=Doc){Log("Stop the link in its own drawing.");return;}
  bool unfinished=disk?.NeedsSave==true||pending!=null||paused;
  StopInternal();last="";Log("Link stopped. DWG auto-save off. "+(unfinished?"Check unsaved changes and save manually. ":"")+"Verify disconnection on the web.");
 }
 [CommandMethod("PHSSTATUS")]
 public static void Status(){
  last="";
  if(bound==null){Log(secret==""?"No active link.":"Waiting for PHSSTART. Code "+ShortCode());return;}
  if(bound!=Doc){Log("A different drawing is active.");return;}
  Log(tag+" v"+revision+" | "+(paused?"PAUSED":pending!=null?"Saving":flight?.IsFaulted==true?"Retrying":"Monitoring")+" | "+baseline.Count+" saved parts");
  foreach(var g in baseline.GroupBy(p=>new{p.label,p.material,p.width,p.height,p.depth})){
   var p=g.First();Doc.Editor.WriteMessage($"\n{p.label}  {p.width}x{p.height}x{p.depth}  {p.material}  Qty {g.Count()}  X {p.x} Y {-p.y} Z {p.z}");
  }
  Log(disk!.Status);
 }
 [CommandMethod("PHSSET")]
 public static void Set(){
  if(Doc!=bound||paused){Log("Link this drawing before editing.");return;}
  try{
   var ed=Doc.Editor;
   var pick=ed.GetEntity("\nSelect a linked PHS component: ");
   if(pick.Status!=PromptStatus.OK)return;
   using var tr=Doc.Database.TransactionManager.StartTransaction();
   if(tr.GetObject(pick.ObjectId,OpenMode.ForRead) is not BlockReference block||
      ReadStamp(block) is not Stamp stamp||stamp.project!=project){Log("Select a linked block.");return;}
   var number=ed.GetString(new PromptStringOptions("\nPart number <"+stamp.label+">: "){AllowSpaces=true});
   if(number.Status==PromptStatus.Cancel)return;
   var grade=ed.GetString(new PromptStringOptions("\nGrade <"+stamp.material+"> (- clears): "){AllowSpaces=true});
   if(grade.Status==PromptStatus.Cancel)return;
   string label=string.IsNullOrWhiteSpace(number.StringResult)?stamp.label:number.StringResult.Trim();
   string material=string.IsNullOrWhiteSpace(grade.StringResult)?stamp.material:grade.StringResult.Trim();
   if(label.Length>96||material.Length>96){Log("Maximum 96 characters per field.");return;}
   block.UpgradeOpen();WriteStamp(block,stamp with{label=label,material=material=="-"?"":material});tr.Commit();
   Log("Part details changed. Check the catalog rating and connections.");
  }catch(System.Exception e){Log(e.Message);}
 }
}


using System;
using System.Linq;
using System.Windows;
using System.Windows.Input;
using System.Windows.Media;
using Autodesk.AutoCAD.Runtime;
using Autodesk.Windows;
using App = Autodesk.AutoCAD.ApplicationServices.Core.Application;

[assembly: ExtensionApplication(typeof(PipeHangers.Link))]
namespace PipeHangers;

public partial class Link : IExtensionApplication {
 const string TabId="PHS_Link_AutoCAD_2026";
 static DateTime started,checkAfter;
 static string? issue;
 static string Version=>typeof(Link).Assembly.GetName().Version!.ToString(3);

 public void Initialize(){
  started=DateTime.Now;
  App.Idle+=EnsureRibbon;
 }
 public void Terminate(){
  App.Idle-=EnsureRibbon;
  Timer.Stop();
  Timer.Tick-=Tick;
  secret="";
 }
 // The ribbon may not exist at load time and can be rebuilt after a workspace change.
 static void EnsureRibbon(object? sender,EventArgs e){
  if(DateTime.UtcNow<checkAfter)return;
  checkAfter=DateTime.UtcNow.AddSeconds(3);
  try{
   var ribbon=ComponentManager.Ribbon;
   if(ribbon==null||ribbon.Tabs.Any(t=>t.Id==TabId))return;
   var tab=new RibbonTab{Title="PHS Link",Id=TabId};
   var cloud=Group(tab,"Cloud project");
   Button(cloud,"Connect","PHSCONNECT","Generate a code for the current drawing",
    "M14,23 L9,23 C0,23 0,11 8,11 C10,1 25,2 25,13 C33,14 31,23 25,23 L20,23 M17,29 L17,13 M11,19 L17,13 L23,19");
   Button(cloud,"Start sync","PHSSTART","Confirm two-way sync and automatic saving of the entire DWG",
    "M4,15 C4,3 22,0 27,12 M27,5 L27,12 L20,12 M28,17 C28,29 10,32 5,20 M5,27 L5,20 L12,20");
   Button(cloud,"Disconnect","PHSSTOP","Stop monitoring this drawing",
    "M13,8 L9,8 C1,8 1,24 9,24 L13,24 M19,8 L23,8 C31,8 31,24 23,24 L19,24 M20,3 L12,29",true);
   var model=Group(tab,"Components");
   Button(model,"Edit part","PHSSET","Edit the number or grade of a linked block",
    "M4,28 L6,20 L22,4 L28,10 L12,26 Z M18,8 L24,14 M6,20 L12,26 M17,28 L28,28");
   Button(model,"Status","PHSSTATUS","Show connection, cloud revision, part counts and DWG save status",
    "M4,5 L28,5 L28,27 L4,27 Z M4,12 L28,12 M4,20 L28,20 M12,5 L12,27");
   Button(Group(tab,"Support"),"About","PHSABOUT","Show plug-in version, load time and quick start",
    "M16,3 A13,13 0 1 1 15.99,3 M16,14 L16,23 M16,9 L16,10");
   ribbon.Tabs.Add(tab);
   issue=null;
  }catch(System.Exception ex){
   // Commands remain available even when the workspace has no ribbon.
   issue=ex.Message;checkAfter=DateTime.UtcNow.AddSeconds(30);
  }
 }
 static RibbonPanelSource Group(RibbonTab tab,string name){
  var src=new RibbonPanelSource{Title=name};
  tab.Panels.Add(new RibbonPanel{Source=src});
  return src;
 }
 static void Button(RibbonPanelSource panel,string caption,string command,string description,string path,bool stop=false){
  var brush=new SolidColorBrush(stop?Color.FromRgb(241,143,66):Color.FromRgb(44,172,191));
  var pen=new Pen(brush,2.4){StartLineCap=PenLineCap.Round,EndLineCap=PenLineCap.Round,LineJoin=PenLineJoin.Round};
  var drawing=new DrawingGroup();
  drawing.Children.Add(new GeometryDrawing(Brushes.Transparent,null,new RectangleGeometry(new Rect(0,0,32,32))));
  drawing.Children.Add(new GeometryDrawing(null,pen,Geometry.Parse(path)));
  var icon=new DrawingImage(drawing);icon.Freeze();
  panel.Items.Add(new RibbonButton{Id="PHS_"+command,Text=caption,ShowText=true,ShowImage=true,
   Size=RibbonItemSize.Large,Orientation=System.Windows.Controls.Orientation.Vertical,
   ToolTip=description+" ("+command+")",LargeImage=icon,Image=icon,CommandHandler=new RunCommand(command)});
 }
 sealed class RunCommand(string name):ICommand {
  public event EventHandler? CanExecuteChanged {add{} remove{}}
  public bool CanExecute(object? value)=>true;
  public void Execute(object? value){
   var doc=App.DocumentManager.MdiActiveDocument;
   if(doc==null){App.ShowAlertDialog("Open a drawing before using PHS Link.");return;}
   if(!doc.Editor.IsQuiescent){doc.Editor.WriteMessage("\nPHS | Finish the current command first.\n");return;}
   doc.SendStringToExecute(name+" ",true,false,true);
  }
 }
 [CommandMethod("PHSABOUT")]
 public static void About(){
  string info="PHS Link "+Version+"  |  AutoCAD 2026\nLoaded "+started.ToString("yyyy-MM-dd HH:mm:ss")+
    "  |  Process "+Environment.ProcessId+"\n"+typeof(Link).Assembly.Location+
    "\nAPPAUTOLOAD = "+App.GetSystemVariable("APPAUTOLOAD")+
    "\n"+(bound==null?"No active project":paused?"Sync paused":"Linked project "+tag+" v"+revision)+
    (disk==null?"":"\n"+disk.Status)+
    (issue==null?"":"\nRibbon unavailable. "+issue)+
    "\n\n1. Save a blank millimetre DWG and choose Connect.\n2. In PHS CAD, open a saved project and enter the code under AutoCAD link.\n3. Choose Start sync and confirm the tag.\n\nEach synced model change saves the entire DWG, including other edits.\nUse Status to check the BOM and DWG. Disconnect when finished.";
  App.ShowAlertDialog(info);
 }
}


using System;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using Autodesk.AutoCAD.DatabaseServices;
using App = Autodesk.AutoCAD.ApplicationServices.Core.Application;

namespace PipeHangers;

public partial class Link {
 static DwgSave? disk;
 static string DrawingPath()=>DwgSave.CheckFile(Doc.Name,Doc.IsNamedDrawing,Doc.IsReadOnly);

 // Run the built-in command in AutoCAD's document context, outside the model
 // transaction. Never send a bare QSAVE to a potentially different active tab.
 static async Task WriteDrawing(DwgSave job,int accepted){
  try{
   await App.DocumentManager.ExecuteInCommandContextAsync(_=>{
    try{
     if(job!=disk||bound==null||Doc!=bound||paused||pending!=null||revision!=accepted){
      job.Defer();return Task.CompletedTask;
     }
     if(!job.Matches(DrawingPath()))throw new IOException("DWG name changed. Disconnect and pair the new file.");
     Units();
     var db=Doc.Database;
     using(var tr=db.TransactionManager.StartOpenCloseTransaction()){
      var current=Read(tr,db,false).Select(i=>i.data).ToList();
      if(!Same(current,baseline)){job.Defer();return Task.CompletedTask;}
     }
     bool completed=false;
     void OnSaved(object sender,DatabaseIOEventArgs args){completed=true;}
     db.SaveComplete+=OnSaved;
     try{Doc.Editor.Command("_.QSAVE");}
     finally{db.SaveComplete-=OnSaved;}
     if(!completed||Doc!=bound||!job.Matches(DrawingPath())||new FileInfo(job.PathAtStart).Length==0)
      throw new IOException("AutoCAD did not confirm the DWG save.");
     job.Complete(accepted);
     Log(job.Status+" | "+Path.GetFileName(job.PathAtStart));
    }catch(System.Exception ex){DrawingFailure(job,ex);}
    return Task.CompletedTask;
   },null);
   if(job.Busy)job.Defer();
  }catch(System.Exception ex){DrawingFailure(job,ex);}
 }
 static void DrawingFailure(DwgSave job,System.Exception ex){
  job.Fail(ex.GetBaseException().Message+" Check the file and use SAVEAS to preserve your work.");
  if(job==disk&&Doc==bound&&bound!=null)Log(job.Status);
 }
}

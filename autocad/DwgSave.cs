using System;
using System.IO;

namespace PipeHangers;

// One instance per confirmed session. Only completed syncs request a disk write.
internal sealed class DwgSave(string path) {
 public readonly string PathAtStart=Path.GetFullPath(path);
 public int Requested {get;private set;}
 public int Saved {get;private set;}
 public bool Busy {get;private set;}
 public string? Error {get;private set;}
 public bool NeedsSave=>Requested>Saved;
 public string Status=>Error!=null?"DWG not saved | "+Error:
  NeedsSave?"DWG save pending v"+Requested:
  Saved>0?"DWG saved v"+Saved:"DWG auto-save on";

 public static string CheckFile(string name,bool named,bool readOnly){
  if(!named||!Path.IsPathFullyQualified(name)||!string.Equals(Path.GetExtension(name),".dwg",StringComparison.OrdinalIgnoreCase))
   throw new InvalidOperationException("Use SAVEAS once to choose a DWG file, then connect.");
  if(!File.Exists(name))throw new IOException("DWG missing or unavailable. Check its location.");
  if(readOnly||File.GetAttributes(name).HasFlag(FileAttributes.ReadOnly))
   throw new IOException("Read-only DWG. Save a writable copy before linking.");
  return Path.GetFullPath(name);
 }
 public bool Matches(string name)=>string.Equals(PathAtStart,Path.GetFullPath(name),StringComparison.OrdinalIgnoreCase);
 public void Request(int acceptedRevision){
  if(acceptedRevision<=Requested)return;
  Requested=acceptedRevision;
  Error=null;
 }
 public bool Begin(int current,bool settled){
  if(!NeedsSave||Busy||Error!=null||!settled||Requested!=current)return false;
  Busy=true;
  return true;
 }
 public void Defer(){Busy=false;}
 public void Fail(string message){Error=message;Busy=false;}
 public void Complete(int written){
  if(!Busy||written!=Requested)throw new InvalidOperationException("DWG revision changed during save.");
  Saved=written;Busy=false;Error=null;
 }
}

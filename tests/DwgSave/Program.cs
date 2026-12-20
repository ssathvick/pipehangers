using PipeHangers;

// dotnet run --project tests/DwgSave
var temp=Directory.CreateTempSubdirectory("PHS-DWG-");
var name=Path.Combine(temp.FullName,"test.dwg");
int checks=0;
void Check(bool condition,string description){
 if(!condition)throw new Exception(description);
 Console.WriteLine("PASS "+description);
 checks++;
}
bool Rejected(string path,bool named=true,bool readOnly=false){
 try{DwgSave.CheckFile(path,named,readOnly);return false;}
 catch(InvalidOperationException){return true;}
 catch(IOException){return true;}
}
try{
 Check(Rejected(name,false),"unnamed");
 Check(Rejected("draw.dwg"),"relative path");
 Check(Rejected(name),"missing file");
 File.WriteAllText(name,"test");
 Check(Rejected(name,true,true),"read only in AutoCAD");
 File.SetAttributes(name,FileAttributes.ReadOnly);
 Check(Rejected(name),"read only on disk");
 File.SetAttributes(name,FileAttributes.Normal);
 var dxf=Path.ChangeExtension(name,".dxf");
 File.WriteAllText(dxf,"test");
 Check(Rejected(dxf),"DXF excluded");
 var save=new DwgSave(DwgSave.CheckFile(name,true,false));
 Check(save.Matches(name)&&!save.Matches(Path.Combine(temp.FullName,"new.dwg")),"path bound to linked file");
 Check(!save.Begin(1,true),"idle heartbeat");
 save.Request(1);
 Check(!save.Begin(1,false)&&!save.Begin(2,true),"defer until accepted revision matches");
 Check(save.Begin(1,true)&&!save.Begin(1,true),"one write for first insertion");
 save.Complete(1);
 save.Request(1);
 Check(!save.NeedsSave&&!save.Begin(1,true)&&save.Status=="DWG saved v1","no repeated writes");
 save.Request(2);
 Check(save.Begin(2,true),"incoming revision");
 save.Defer();
 save.Request(3);
 Check(!save.Begin(2,true)&&save.Begin(3,true),"rapid edits coalesce");
 save.Fail("test error");
 Check(save.Saved==1&&save.NeedsSave&&save.Status.Contains("test error")&&!save.Begin(3,true),"failure never reports success or loops");
 save.Request(4);
 Check(save.Begin(4,true),"next accepted revision retries");
 save.Complete(4);
 Check(save.Saved==4&&save.Error==null&&!save.Busy,"success clears error");
 Check(!new DwgSave(name).NeedsSave,"new session inherits no queued saves");
 Console.WriteLine($"{checks} checks passed");
}finally{
 if(File.Exists(name))File.SetAttributes(name,FileAttributes.Normal);
 temp.Delete(true);
}

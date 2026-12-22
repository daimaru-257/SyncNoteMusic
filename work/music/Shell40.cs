using System;
using System.IO;
using System.Linq;
using System.Collections.Generic;
using System.Diagnostics;
using System.Text;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Win32;
using System.Security.Cryptography;

internal sealed class Shell40{
 internal static readonly string[] Audio={".mp3",".wav",".flac",".m4a",".aac",".ogg",".opus",".weba",".webm",".mp4"};
 internal static readonly string[] Lyrics={".lrc",".vtt",".ttml",".ass",".yrc",".srt"};
 internal static readonly string InstallDir=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"Programs","SyncNote Music");
 internal static readonly string Target=Path.Combine(InstallDir,"SyncNoteMusic.exe");
 const string Classes=@"Software\Classes\",Capabilities=@"Software\SyncNoteMusic\Capabilities",Registered=@"Software\RegisteredApplications",Remove=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\SyncNoteMusic";
 const string Product="SyncNote Music";
 readonly string exe;
 readonly Dictionary<string,string> demo;
 internal Shell40(string file,Dictionary<string,string> test=null){exe=file;demo=test;}
 [DllImport("shell32.dll")]static extern void SHChangeNotify(int eventId,uint flags,IntPtr a,IntPtr b);
 static string Quote(string s){return "\""+s+"\"";}
 void Set(string key,string name,string value){
  if(demo!=null){demo[key+"|"+name]=value;return;}
  using(var k=Registry.CurrentUser.CreateSubKey(key))k.SetValue(name,value,RegistryValueKind.String);
 }
 string Get(string key,string name=""){
  if(demo!=null){string s;return demo.TryGetValue(key+"|"+name,out s)?s:null;}
  using(var k=Registry.CurrentUser.OpenSubKey(key))return k==null?null:k.GetValue(name) as string;
 }
 void Clear(string key,string name=null){
  if(demo!=null){
   foreach(var k in demo.Keys.Where(k=>name==null?k.StartsWith(key+"|")||k.StartsWith(key+"\\"):k==key+"|"+name).ToList())demo.Remove(k);return;
  }
  if(name==null)Registry.CurrentUser.DeleteSubKeyTree(key,false);
  else using(var k=Registry.CurrentUser.OpenSubKey(key,true))if(k!=null)k.DeleteValue(name,false);
 }
 internal bool Installed{get{return String.Equals(Get(Remove,"InstallLocation"),Path.GetDirectoryName(exe),StringComparison.OrdinalIgnoreCase)&&Path.GetFileName(exe)=="SyncNoteMusic.exe";}}
 internal bool Bound{get{return Get(Capabilities,"SyncNotePath")==exe;}}
 internal bool Menus{get{return Get(Classes+@"SystemFileAssociations\.mp3\shell\SyncNoteMusic.play\command")==Command("play");}}
 string Command(string action){return Quote(exe)+" --"+action+" \"%1\"";}
 internal void Integration(bool associate,bool menus){
  foreach(bool audio in new[]{true,false}){
   string id=audio?"SyncNoteMusic.Audio":"SyncNoteMusic.Lyrics",key=Classes+id;
   if(associate){
    Set(key,"",audio?"SyncNote Music Audio":"SyncNote Lyrics");
    Set(key+@"\DefaultIcon","",Quote(exe)+",0");
    Set(key+@"\shell\open\command","",Command(audio?"play":"lyrics"));
   }else if(Bound)Clear(key);
   foreach(string ext in audio?Audio:Lyrics){
    string open=Classes+ext+@"\OpenWithProgids";
    if(associate){
     Set(open,id,"");Set(Capabilities+@"\FileAssociations",ext,id);
    }else if(Bound)Clear(open,id);
    foreach(string verb in audio?new[]{"play","queue","audit"}:new[]{"audit"}){
     string k=Classes+@"SystemFileAssociations\"+ext+@"\shell\SyncNoteMusic."+verb;
     if(menus){
      Set(k,"",verb=="play"?"SyncNote로 재생":verb=="queue"?"SyncNote 대기열에 추가":"SyncNote 가사 검사");
      Set(k,"Icon",Quote(exe)+",0");Set(k,"MultiSelectModel","Document");Set(k+@"\command","",Command(verb));
     }else if(Get(k+@"\command")==Command(verb))Clear(k);
    }
   }
  }
  if(associate){
   Set(Capabilities,"ApplicationName",Product);Set(Capabilities,"ApplicationDescription","Local music and synchronized lyrics");
   Set(Capabilities,"SyncNotePath",exe);Set(Registered,Product,Capabilities);
  }else if(Bound){Clear(Registered,Product);Clear(Capabilities);}
  if(demo==null)SHChangeNotify(0x08000000,0,IntPtr.Zero,IntPtr.Zero);
 }
 internal void Registration(string version){
  Set(Remove,"DisplayName",Product);Set(Remove,"DisplayVersion",version);
  Set(Remove,"DisplayIcon",Quote(exe)+",0");Set(Remove,"InstallLocation",Path.GetDirectoryName(exe));
  Set(Remove,"UninstallString",Quote(exe)+" --uninstall");
 }
 internal void Unregister(){Integration(false,false);if(Installed)Clear(Remove);}
 internal void Shortcut(string folder,bool add){
  Directory.CreateDirectory(folder);
  string file=Path.Combine(folder,Product+".lnk");
  if(!add&&!File.Exists(file))return;
  object obj=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
  try{
   dynamic link=((dynamic)obj).CreateShortcut(file);
   try{
    if(!add){if(String.Equals((string)link.TargetPath,exe,StringComparison.OrdinalIgnoreCase))File.Delete(file);return;}
    if(File.Exists(file)&&!String.Equals((string)link.TargetPath,exe,StringComparison.OrdinalIgnoreCase))throw new IOException("같은 이름의 바로가기가 있습니다.");
    link.TargetPath=exe;link.WorkingDirectory=Path.GetDirectoryName(exe);link.IconLocation=exe+",0";link.Save();
   }finally{Marshal.FinalReleaseComObject(link);}
  }finally{Marshal.FinalReleaseComObject(obj);}
 }
 internal static string Digest(string path){
  using(var s=File.OpenRead(path))using(var sha=SHA256.Create())return "sha256:"+BitConverter.ToString(sha.ComputeHash(s)).Replace("-","").ToLowerInvariant();
 }
 internal static string Prior(string dest){return dest+".previous";}
 internal static bool CanRestore(string dest){
  string file=Prior(dest);
  return File.Exists(file)&&File.Exists(file+".sha256")&&File.ReadAllText(file+".sha256")==Digest(file);
 }
 internal static void Swap(string incoming,string dest,string expected,Action<string> validate){
  string temp=dest+"."+Guid.NewGuid().ToString("N"),old=temp+".old",prior=Prior(dest);
  bool placed=false;
  try{
   File.Copy(incoming,temp);
   if(Digest(temp)!=expected)throw new InvalidDataException("업데이트 파일 무결성 오류");
   if(File.Exists(dest))File.Move(dest,old);
   try{
    File.Move(temp,dest);placed=true;validate(dest);
    if(File.Exists(old)){
     var hash=Digest(old);
     File.WriteAllText(temp,hash);
     if(File.Exists(prior))File.Replace(old,prior,null);else File.Move(old,prior);
     try{if(File.Exists(prior+".sha256"))File.Replace(temp,prior+".sha256",null);else File.Move(temp,prior+".sha256");}
     catch{File.Move(prior,old);throw;}
    }
   }catch{
    if(placed)File.Delete(dest);
    if(File.Exists(old))File.Move(old,dest);
    throw;
   }
  }finally{if(File.Exists(temp))File.Delete(temp);}
 }
 internal static void Verify(string file){
  using(var p=Process.Start(new ProcessStartInfo(file,"--verify"){UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden})){
   if(!p.WaitForExit(30000)||p.ExitCode!=0)throw new IOException("WebView2 또는 실행 파일을 확인하세요.");
  }
 }
 internal static int Uninstall(){
  var shell=new Shell40(Target);
  if(!shell.Installed||!String.Equals(Application.ExecutablePath,Target,StringComparison.OrdinalIgnoreCase))return 2;
  if(MessageBox.Show("SyncNote Music과 바로가기, 탐색기 등록을 제거할까요?\r\n음원과 보관함, 설정은 유지됩니다.",Product,MessageBoxButtons.YesNo,MessageBoxIcon.Question,MessageBoxDefaultButton.Button2)!=DialogResult.Yes)return 0;
  try{
   string temp=Path.Combine(Path.GetTempPath(),"SyncNote-removed-"+Guid.NewGuid().ToString("N")+".tmp");
   shell.Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),false);
   shell.Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.Programs),false);
   if(CanRestore(Target)){File.Delete(Prior(Target));File.Delete(Prior(Target)+".sha256");}
   File.Move(Target,temp);
   try{shell.Unregister();}catch{File.Move(temp,Target);throw;}
   if(!Directory.EnumerateFileSystemEntries(InstallDir).Any())Directory.Delete(InstallDir);
   MessageBox.Show("제거했습니다. 개인 보관함은 유지했습니다.",Product);return 0;
  }catch(Exception ex){MessageBox.Show(ex.Message,Product);return 1;}
 }
}

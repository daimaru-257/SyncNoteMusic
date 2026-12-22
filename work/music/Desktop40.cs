using System;
using System.IO;
using System.IO.MemoryMappedFiles;
using System.Threading;
using System.Text;
using System.Linq;
using System.Diagnostics;
using System.Reflection;
using System.Security.Principal;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

internal static class Session40{
 const int Capacity=64*32772+16;
 static Mutex owner;
 static string name;
 internal static string[] args;
 static volatile bool stopping;
 static MemoryMappedFile page;
 static EventWaitHandle request,ack;
 static System.Threading.Thread listener;
 static string MakeName(string profile){
  using(var sha=SHA256.Create())return @"Local\SyncNote40-"+BitConverter.ToString(sha.ComputeHash(Encoding.UTF8.GetBytes(WindowsIdentity.GetCurrent().User.Value+"|"+Process.GetCurrentProcess().SessionId+"|"+Path.GetFullPath(profile).ToUpperInvariant()))).Replace("-","");
 }
 internal static bool Primary(string[] input){
  args=input;name=MakeName(Program.Home);
  bool first;owner=new Mutex(true,name,out first);
  if(first){
   page=MemoryMappedFile.CreateOrOpen(name+"-map",Capacity);
   request=new EventWaitHandle(false,EventResetMode.AutoReset,name+"-request");
   ack=new EventWaitHandle(false,EventResetMode.AutoReset,name+"-ack");
   return true;
  }
  try{
   var send=input.Where(p=>p.StartsWith("--")||File.Exists(p)||Directory.Exists(p)).Select(p=>p.StartsWith("--")?p:Path.GetFullPath(p)).Take(64).ToArray();
   Deliver(name,send);
  }catch{MessageBox.Show("이미 실행 중인 SyncNote가 응답하지 않습니다. 잠시 후 다시 열어 주세요.","SyncNote");}
  return false;
 }
 static void Deliver(string channel,string[] input){
  using(var guard=new Mutex(false,channel+"-writer")){
   try{if(!guard.WaitOne(12000))throw new TimeoutException();}catch(AbandonedMutexException){}
   try{
    using(var send=new EventWaitHandle(false,EventResetMode.AutoReset,channel+"-request"))
    using(var done=new EventWaitHandle(false,EventResetMode.AutoReset,channel+"-ack"))
    using(var file=MemoryMappedFile.CreateOrOpen(channel+"-map",Capacity)){
     var token=Guid.NewGuid().GetHashCode();
     done.Reset();
     using(var w=new BinaryWriter(file.CreateViewStream())){
      w.Write(token);w.Write(input.Length);
      foreach(var p in input){var data=Encoding.UTF8.GetBytes(p);if(data.Length>32768)throw new IOException();w.Write(data.Length);w.Write(data);}
     }
     send.Set();if(!done.WaitOne(9000))throw new TimeoutException();
     using(var v=file.CreateViewAccessor())if(v.ReadInt32(0)!=~token)throw new IOException();
    }
   }finally{guard.ReleaseMutex();}
  }
 }
 internal static void Listen(PlayerWindow window){
  ListenTo(items=>window.BeginInvoke(new Action(()=>window.Receive40(items))));
 }
 static void ListenTo(Action<string[]> receive){
  listener=new System.Threading.Thread(new System.Threading.ThreadStart(delegate{
   while(!stopping){
    request.WaitOne();if(stopping)return;
    try{
     using(var r=new BinaryReader(page.CreateViewStream())){
      int token=r.ReadInt32(),count=r.ReadInt32();if(count<0||count>64)continue;
      var items=new string[count];
      for(int i=0;i<count;i++){
       int size=r.ReadInt32();if(size<0||size>32768)throw new InvalidDataException();
       items[i]=Encoding.UTF8.GetString(r.ReadBytes(size));
      }
      using(var v=page.CreateViewAccessor()){
       v.WriteArray<byte>(0,new byte[(int)r.BaseStream.Position],0,(int)r.BaseStream.Position);
       v.Write(0,~token);
      }
      receive(items);
     }
    }catch{}finally{ack.Set();}
   }
  }));
  listener.IsBackground=true;listener.Start();
 }
 internal static void Stop(){
  if(owner==null)return;
  stopping=true;request.Set();
  if(listener!=null)listener.Join(2000);
  request.Dispose();ack.Dispose();page.Dispose();
  owner.ReleaseMutex();owner.Dispose();owner=null;
 }
 static readonly string[] fixture={"--queue",@"C:\test music\곡 01.wav"};
 internal static int Probe(string token){
  Guid id;if(!Guid.TryParseExact(token,"N",out id))return 1;
  try{Deliver(MakeName(Path.Combine(Path.GetTempPath(),id.ToString("N"))),fixture);return 0;}catch{return 2;}
 }
 internal static int Test(){
  try{
   string token=Guid.NewGuid().ToString("N");Program.Home=Path.Combine(Path.GetTempPath(),token);
   if(!Primary(new string[0]))return 1;
   string[] result=null;
   ListenTo(items=>result=items);
   using(var client=Process.Start(new ProcessStartInfo(Application.ExecutablePath,"--probe-ipc "+token){UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden})){
    if(!client.WaitForExit(14000)||client.ExitCode!=0||result==null||!result.SequenceEqual(fixture))return 2;
   }
   Console.WriteLine("Separate process, mapped queue, Korean file path and spaces OK");return 0;
  }catch(Exception e){Console.Error.WriteLine(e);return 3;}finally{if(page!=null)Stop();}
 }
}
internal sealed partial class PlayerWindow{
 readonly Queue<string[]> pending40=new Queue<string[]>();
 bool primed40;
 string action40;
 string[] ids40;
 static readonly HashSet<string> codes40=new HashSet<string>{"render","promise","media","scan","native","update","startup","decode","save"};
 static string Errors40{get{return Path.Combine(Program.Home,"diagnostics40.txt");}}
 internal static void Log40(string code){
  if(!codes40.Contains(code))return;
  try{
   Directory.CreateDirectory(Program.Home);
   var lines=File.Exists(Errors40)?File.ReadAllLines(Errors40).Where(v=>codes40.Contains(v)).ToList():new List<string>();
   lines.Add(code);File.WriteAllLines(Errors40,lines.Skip(Math.Max(0,lines.Count-100)));
  }catch{}
 }
 static string Report40(){
  string runtime="unknown";try{Version v;if(Version.TryParse(CoreWebView2Environment.GetAvailableBrowserVersionString().Split(' ')[0],out v))runtime=v.ToString();}catch{}
  var entries=File.Exists(Errors40)?File.ReadAllLines(Errors40).Where(v=>codes40.Contains(v)).GroupBy(v=>v).ToDictionary(g=>g.Key,g=>g.Count()):new Dictionary<string,int>();
  return json.Serialize(new{version=Assembly.GetExecutingAssembly().GetName().Version.ToString(3),os=Environment.OSVersion.Version.ToString(),webview=runtime,architecture="x64",portable=Program.Portable35,errors=entries});
 }
 async Task<object> System40(Request28 q){
  string path=Application.ExecutablePath;
  var shell=new Shell40(path);
  if(q.op=="event40"){Log40(q.name);return true;}
  if(q.op=="clear40"){if(File.Exists(Errors40))File.Delete(Errors40);return Report40();}
  if(q.op=="report40")return Report40();
  if(q.op=="package40"){
   if(q.content==null||Encoding.UTF8.GetByteCount(q.content)>65536)throw new IOException("JSON · 64 KB");
   using(var d=new SaveFileDialog{Filter="JSON|*.json",FileName="SyncNote-package.json",RestoreDirectory=true}){
    if(d.ShowDialog(this)!=DialogResult.OK)return false;
    if(!d.FileName.EndsWith(".json",StringComparison.OrdinalIgnoreCase))throw new IOException("JSON 파일을 선택하세요.");
    AtomicText(d.FileName,q.content);return true;
   }
  }
  if(q.op=="export40"){
   using(var d=new SaveFileDialog{Filter="JSON|*.json",FileName="SyncNote-diagnostics.json",RestoreDirectory=true}){
    if(d.ShowDialog(this)!=DialogResult.OK)return false;
    if(!d.FileName.EndsWith(".json",StringComparison.OrdinalIgnoreCase))throw new IOException("JSON 파일을 선택하세요.");
    AtomicText(d.FileName,Report40());return true;
   }
  }
  if(q.op=="integrate40"){
   if(Program.Testing||Program.Portable35)throw new IOException("일반판에서 등록하세요.");
   shell.Integration(q.art,q.name=="yes");
  }
  if(q.op=="defaults40"&&!Program.Testing){Process.Start(new ProcessStartInfo("ms-settings:defaultapps"){UseShellExecute=true});return true;}
  if(q.op=="rollback40"){
   if(Program.Testing||!Shell40.CanRestore(path))throw new IOException("복구할 실행 파일이 없거나 변경되었습니다.");
   stagedExe28=Shell40.Prior(path);stagedDigest28=File.ReadAllText(stagedExe28+".sha256");ApplyRelease28(true);return true;
  }
  bool rollback=await Task.Run(()=>Shell40.CanRestore(path));
  return new{installed=shell.Installed,bound=shell.Bound,menus=shell.Menus,portable=Program.Portable35,rollback=rollback,report=Report40()};
 }
 internal void Receive40(string[] args){
  if(!Visible)Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Activate();
  if(args.Length>0){pending40.Enqueue(args);Pump40();}
 }
 void Pump40(){
  if(!primed40||scanning||writing28||pending40.Count==0||IsDisposed)return;
  var args=pending40.Dequeue();
  try{Open40(args,false);}catch{Log40("native");Notify("선택한 파일을 열지 못했습니다.");}
  if(!scanning&&pending40.Count>0)BeginInvoke(new Action(Pump40));
 }
 static bool ValidPath40(string p){
  return !String.IsNullOrWhiteSpace(p)&&p.Length>2&&p[1]==':'&&Char.IsLetter(p[0])&&p[2]=='\\'&&!p.Substring(2).Contains(":");
 }
 static string Match40(string path){
  var hit=audioExtensions.Select(ext=>Path.ChangeExtension(path,ext)).Where(File.Exists).Take(2).ToArray();
  return hit.Length==1?hit[0]:null;
 }
 void Open40(string[] args,bool initial){
  string verb=args.FirstOrDefault()??"";
  var files=args.Where(p=>!p.StartsWith("--")&&(initial||ValidPath40(p))).Where(p=>File.Exists(p)||Directory.Exists(p)).Select(p=>Path.GetFullPath(p)).ToArray();
  string lyric=files.FirstOrDefault(f=>Shell40.Lyrics.Contains(Path.GetExtension(f).ToLowerInvariant()));
  var music=files.Where(f=>audioExtensions.Contains(Path.GetExtension(f).ToLowerInvariant())).ToArray();
  if(lyric!=null&&music.Length==0){
   if(new FileInfo(lyric).Length>5242880){Notify("5MB 이하의 가사를 선택하세요.");if(initial)Scan(null);return;}
   string match=Match40(lyric);
   Send(new{type="lyrics40",name=Path.GetFileName(lyric),data=Convert.ToBase64String(File.ReadAllBytes(lyric)),paired=match!=null});
   if(match==null||verb=="--audit"){if(initial)Scan(null);return;}
   music=new[]{match};files=new[]{match,lyric};verb="--lyrics";
  }
  if(music.Length>0){
   action40=verb=="--queue"?"queue":verb=="--audit"?"audit":verb=="--lyrics"?"lyrics":"play";
   ids40=music.Select(p=>library.Id35(p)).ToArray();
   AddPaths(files);return;
  }
  if(files.Any(Directory.Exists))AddPaths(files);else if(initial)Scan(null);
 }
}

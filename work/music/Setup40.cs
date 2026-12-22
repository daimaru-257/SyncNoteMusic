using System;
using System.IO;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;
using System.Diagnostics;
using System.Reflection;
using System.Collections.Generic;
[assembly: AssemblyTitle("SyncNote Music Setup")]
[assembly: AssemblyVersion("4.0.0.0")]
[assembly: AssemblyFileVersion("4.0.0.0")]
internal static class Setup40{
 static string Extract(string dir){
  Directory.CreateDirectory(dir);
  var file=Path.Combine(dir,"payload-"+Guid.NewGuid().ToString("N")+".tmp");
  using(var input=Assembly.GetExecutingAssembly().GetManifestResourceStream("player.exe"))
  using(var output=new FileStream(file,FileMode.CreateNew,FileAccess.Write))input.CopyTo(output);
  return file;
 }
 static void Require(bool ok,string check){
  if(!ok)throw new InvalidDataException(check);
  Console.WriteLine(check+" OK");
 }
 static int Test(){
  string dir=Path.Combine(Path.GetTempPath(),"SyncNote-setup-"+Guid.NewGuid().ToString("N"));
  string src=Extract(dir),exe=Path.Combine(dir,"SyncNoteMusic.exe");
  var map=new Dictionary<string,string>();var shell=new Shell40(exe,map);
  Shell40.Swap(src,exe,Shell40.Digest(src),Shell40.Verify);
  Require(Shell40.Digest(exe)==Shell40.Digest(src),"Setup payload verified "+Shell40.Digest(exe));
  shell.Registration("4.0.0");shell.Integration(true,true);
  Require(shell.Installed&&shell.Menus&&shell.Bound&&map.Values.Any(v=>v.Contains("--queue \"%1\""))&&map.Values.Any(v=>v.Contains("--lyrics \"%1\""))&&map.Values.Any(v=>v.Contains("--audit \"%1\"")),"Isolated installation and Windows verbs");
  shell.Integration(false,true);Require(!shell.Bound&&shell.Menus,"Independent Explorer options");
  shell.Integration(true,false);Require(shell.Bound&&!shell.Menus,"Open with registration");
  shell.Shortcut(dir,true);Require(File.Exists(Path.Combine(dir,"SyncNote Music.lnk")),"Shortcut creation");
  shell.Shortcut(dir,false);shell.Unregister();
  Require(map.Count==0&&!File.Exists(Path.Combine(dir,"SyncNote Music.lnk")),"Remove registration and shortcuts");
  string sample=Path.Combine(dir,"test.data");File.WriteAllText(sample,"test payload");
  string hash=Shell40.Digest(exe);
  try{Shell40.Swap(sample,exe,hash,p=>{});throw new Exception();}catch(InvalidDataException){}
  Require(Shell40.Digest(exe)==hash,"Reject corrupt update");
  try{Shell40.Swap(sample,exe,Shell40.Digest(sample),p=>{throw new InvalidDataException();});throw new Exception();}catch(InvalidDataException){}
  Require(Shell40.Digest(exe)==hash,"Failed upgrade restores original");
  Shell40.Swap(sample,exe,Shell40.Digest(sample),p=>{});
  Require(Shell40.CanRestore(exe)&&File.ReadAllText(exe)=="test payload","Version replacement and recorded digest");
  Shell40.Swap(Shell40.Prior(exe),exe,hash,Shell40.Verify);
  Require(Shell40.Digest(exe)==hash,"Previous version restored and verified");
  File.AppendAllText(Shell40.Prior(exe),"changed");
  Require(!Shell40.CanRestore(exe),"Reject modified rollback");
  foreach(string file in new[]{sample,src,exe,Shell40.Prior(exe),Shell40.Prior(exe)+".sha256"})File.Delete(file);
  Directory.Delete(dir);return 0;
 }
 [STAThread]static int Main(string[] args){
  bool test=args.Length==1&&args[0]=="--self-test";
  try{
   if(test)return Test();
   Application.EnableVisualStyles();
   string dir=Shell40.InstallDir,exe=Shell40.Target;
   var shell=new Shell40(exe);
   bool existing=File.Exists(exe);
   if(existing&&!shell.Installed)throw new IOException("설치 위치에 다른 실행 파일이 있습니다. "+exe);
   if(existing&&Process.GetProcessesByName("SyncNoteMusic").Any())throw new IOException("실행 중인 SyncNote Music을 종료한 뒤 다시 설치하세요.");
   using(var f=new Form{Text="SyncNote Music 설치",ClientSize=new Size(550,428),BackColor=Color.FromArgb(23,24,35),ForeColor=Color.White,Font=new Font("Malgun Gothic",10),AutoScaleMode=AutoScaleMode.Dpi,StartPosition=FormStartPosition.CenterScreen,FormBorderStyle=FormBorderStyle.FixedDialog,MaximizeBox=false,Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath)}){
    f.Controls.Add(new Label{Text="SyncNote Music  4.0",Bounds=new Rectangle(28,22,493,46),Font=new Font("Segoe UI",21,FontStyle.Bold)});
    f.Controls.Add(new Label{Text="현재 사용자에게 설치합니다.  시작 메뉴 바로가기가 추가됩니다.\r\n"+dir,Bounds=new Rectangle(30,78,490,82),ForeColor=Color.Lavender});
    Func<int,string,bool,CheckBox> option=(y,s,b)=>{var c=new CheckBox{Text=s,Checked=b,Bounds=new Rectangle(33,y,480,34)};f.Controls.Add(c);return c;};
    var desktop=option(159,"바탕 화면에 바로가기 만들기",!existing||File.Exists(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),"SyncNote Music.lnk")));
    var assoc=option(198,"음원과 가사의 ‘연결 프로그램’에 추가",!existing||shell.Bound);
    var menu=option(237,"탐색기에 재생 · 대기열 추가 · 가사 검사 표시",shell.Menus);
    var run=option(276,"설치 후 실행",true);
    var accept=new Button{Text=existing?"다시 설치":"설치",DialogResult=DialogResult.OK,Bounds=new Rectangle(370,350,145,46),BackColor=Color.FromArgb(193,173,255),ForeColor=Color.Black,FlatStyle=FlatStyle.Flat};
    var cancel=new Button{Text="취소",DialogResult=DialogResult.Cancel,Bounds=new Rectangle(230,350,120,46),FlatStyle=FlatStyle.Flat};
    f.Controls.Add(accept);f.Controls.Add(cancel);f.AcceptButton=accept;f.CancelButton=cancel;
    if(f.ShowDialog()!=DialogResult.OK)return 0;
    string src=Extract(dir);
    try{Shell40.Swap(src,exe,Shell40.Digest(src),Shell40.Verify);}finally{File.Delete(src);}
    shell.Registration("4.0.0");shell.Integration(assoc.Checked,menu.Checked);
    shell.Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.Programs),true);
    shell.Shortcut(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory),desktop.Checked);
    if(run.Checked)Process.Start(new ProcessStartInfo(exe){UseShellExecute=false});
    else MessageBox.Show("설치가 완료되었습니다.","SyncNote Music");
   }
   return 0;
  }catch(Exception e){if(test)Console.Error.WriteLine(e);else MessageBox.Show(e.Message,"SyncNote Music 설치",MessageBoxButtons.OK,MessageBoxIcon.Error);return 1;}
 }
}

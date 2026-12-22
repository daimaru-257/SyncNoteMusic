using System;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using System.Drawing.Drawing2D;
using System.Drawing.Text;

// An independent, resizable display. All playback commands go back to the main player.
internal sealed class StageWindow34:Form{
 readonly Action<string> command;
 DeskState song;Image art;
 Button play;
 public StageWindow34(Action<string> command){
  this.command=command;Text="SyncNote · 가사";DoubleBuffered=true;ResizeRedraw=true;
  BackColor=Color.FromArgb(21,20,36);ForeColor=Color.White;
  StartPosition=FormStartPosition.Manual;
  var screen=Screen.AllScreens.FirstOrDefault(s=>!s.Primary)??Screen.PrimaryScreen;
  var area=screen.WorkingArea;MinimumSize=new Size(410,300);
  Size=new Size(Math.Min(area.Width,950),Math.Min(area.Height,640));
  Location=new Point(area.X+(area.Width-Width)/2,area.Y+(area.Height-Height)/2);
  var row=new FlowLayoutPanel{Size=new Size(360,44),WrapContents=false,BackColor=Color.FromArgb(24,22,41)};
  string[] names={"이전 곡","재생","다음 곡","크게 보기"};
  for(int i=0;i<4;i++){
   int n=i;var b=new Button{Text=names[i],FlatStyle=FlatStyle.Flat,Width=84,Height=35,BackColor=Color.FromArgb(52,48,74),ForeColor=Color.White};
   b.FlatAppearance.BorderSize=0;b.Click+=(s,e)=>{if(n==3)Maximize34();else command(new[]{"prev","toggle","next"}[n]);};
   if(n==1)play=b;row.Controls.Add(b);
  }
  Controls.Add(row);EventHandler layout=(s,e)=>row.Location=new Point((ClientSize.Width-row.Width)/2,ClientSize.Height-64);
  Resize+=layout;row.SizeChanged+=layout;layout(null,null);
  DoubleClick+=(s,e)=>Maximize34();KeyPreview=true;
  KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape)WindowState=FormWindowState.Normal;else if(e.KeyCode==Keys.Space){command("toggle");e.SuppressKeyPress=true;}};
  FormClosing+=(s,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;Hide();command("window34");}};
 }
 protected override bool ShowWithoutActivation{get{return true;}}
 void Maximize34(){WindowState=WindowState==FormWindowState.Maximized?FormWindowState.Normal:FormWindowState.Maximized;}
 public void Set34(DeskState state,Image image){
  song=state;art=image;play.Text=song.paused?"재생":"일시 정지";
  Text=song.title+" · SyncNote 가사";Invalidate();
 }
 protected override void OnPaint(PaintEventArgs e){
  base.OnPaint(e);if(song==null)return;
  var g=e.Graphics;int w=ClientSize.Width,h=ClientSize.Height;
  g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;g.SmoothingMode=SmoothingMode.AntiAlias;
  using(var bg=new LinearGradientBrush(ClientRectangle,Color.FromArgb(53,43,76),BackColor,55f))g.FillRectangle(bg,ClientRectangle);
  if(art!=null)g.DrawImage(art,24,18,44,44);
  using(var f=new Font("Malgun Gothic",13,FontStyle.Bold,GraphicsUnit.Pixel))g.DrawString(song.artist+"   ·   "+song.title,f,Brushes.White,80,31);
  using(var fmt=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center,Trimming=StringTrimming.EllipsisCharacter}){
   float size=Math.Min(78,Math.Min(w/15f,h/10f));
   var box=new RectangleF(w*.05f,h*.25f,w*.9f,h*.33f);
   while(size>16){using(var f=new Font("Malgun Gothic",size,FontStyle.Bold,GraphicsUnit.Pixel))
    if(g.MeasureString(song.lyric,f,(int)box.Width).Height<=box.Height)break;size-=2;}
   using(var f=new Font("Malgun Gothic",size,FontStyle.Bold,GraphicsUnit.Pixel))g.DrawString(song.lyric,f,Brushes.White,box,fmt);
   using(var f=new Font("Malgun Gothic",Math.Max(13,size*.55f),FontStyle.Regular,GraphicsUnit.Pixel))g.DrawString(song.next,f,Brushes.LightSteelBlue,new RectangleF(w*.06f,h*.59f,w*.88f,h*.13f),fmt);
  }
  g.FillRectangle(Brushes.MediumAquamarine,0,h-4,w*Math.Min(1f,(float)song.position/Math.Max(song.duration,1)),4);
 }
}

internal sealed partial class PlayerWindow{
 StageWindow34 lyrics34;
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern uint RegisterWindowMessage(string name);
 [DllImport("user32.dll")]static extern bool DestroyIcon(IntPtr icon);
 static readonly uint ready34=RegisterWindowMessage("TaskbarButtonCreated");
 [ComImport,Guid("56FDF344-FD6D-11D0-958A-006097C9A090")]class TaskInstance34{}
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
 struct Thumb34{public uint mask,id,bitmap;public IntPtr icon;[MarshalAs(UnmanagedType.ByValTStr,SizeConst=260)]public string tip;public uint flags;}
 [ComImport,Guid("EA1AFB91-9E28-4B86-90E9-9E9F8A5EEFAF"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Task34{
  void HrInit();void AddTab(IntPtr h);void DeleteTab(IntPtr h);void ActivateTab(IntPtr h);void SetActiveAlt(IntPtr h);void MarkFullscreenWindow(IntPtr h,bool full);
  void SetProgressValue(IntPtr h,ulong done,ulong total);void SetProgressState(IntPtr h,uint flags);
  void RegisterTab();void UnregisterTab();void SetTabOrder();void SetTabActive();
  void ThumbBarAddButtons(IntPtr h,uint count,[In,MarshalAs(UnmanagedType.LPArray,SizeParamIndex=1)]Thumb34[] buttons);
  void ThumbBarUpdateButtons(IntPtr h,uint count,[In,MarshalAs(UnmanagedType.LPArray,SizeParamIndex=1)]Thumb34[] buttons);
  void ThumbBarSetImageList();void SetOverlayIcon();void SetThumbnailTooltip(IntPtr h,[MarshalAs(UnmanagedType.LPWStr)]string text);
 }
 Task34 bar34;bool buttons34,taskEnabled34,paused34;DeskState last34;
 void ReleaseTask34(){if(bar34!=null){Marshal.ReleaseComObject(bar34);bar34=null;}buttons34=false;}
 bool TaskMessage34(ref Message m){
  if(m.Msg==ready34&&ready34!=0){
   ReleaseTask34();
   try{bar34=(Task34)new TaskInstance34();bar34.HrInit();if(last34!=null)PaintTask34(last34);}
   catch(Exception ex){if(Program.Testing)Console.WriteLine("Task initialization "+ex.Message);ReleaseTask34();}
  }
  if(m.Msg==0x111&&((m.WParam.ToInt64()>>16)&65535)==0x1800){
   int key=(int)(m.WParam.ToInt64()&65535)-7300;
   if(key>=0&&key<3){if(loaded)DeskAction(new[]{"prev","toggle","next"}[key]);return true;}
  }
  return false;
 }
 static IntPtr Glyph34(int i,bool pause){
  using(var bmp=new Bitmap(32,32)){
   using(var g=Graphics.FromImage(bmp)){
    g.SmoothingMode=SmoothingMode.AntiAlias;
    g.FillEllipse(Brushes.Lavender,1,1,30,30);
    if(i==1&&pause){g.FillRectangle(Brushes.MidnightBlue,10,9,4,14);g.FillRectangle(Brushes.MidnightBlue,18,9,4,14);}
    else{
     if(i==0){g.TranslateTransform(32,0);g.ScaleTransform(-1,1);}
     g.FillPolygon(Brushes.MidnightBlue,new[]{new Point(10,8),new Point(10,24),new Point(23,16)});
     if(i!=1)g.FillRectangle(Brushes.MidnightBlue,21,9,3,14);
    }
   }
   return bmp.GetHicon();
  }
 }
 void PaintTask34(DeskState d){
  last34=d;if(bar34==null)return;
  try{
   if(!buttons34||taskEnabled34!=d.task34||paused34!=d.paused){
    var buttons=new Thumb34[3];
    try{
     for(int i=0;i<3;i++)buttons[i]=new Thumb34{mask=14,id=(uint)(7300+i),icon=Glyph34(i,!d.paused),tip=i==0?"이전 곡":i==2?"다음 곡":d.paused?"재생":"일시 정지",flags=d.task34?0u:8u};
     if(!buttons34)bar34.ThumbBarAddButtons(Handle,3,buttons);else bar34.ThumbBarUpdateButtons(Handle,3,buttons);
     buttons34=true;taskEnabled34=d.task34;paused34=d.paused;
    }finally{foreach(var b in buttons)if(b.icon!=IntPtr.Zero)DestroyIcon(b.icon);}
   }
   bar34.SetProgressState(Handle,!d.task34||d.duration<=0?0u:d.paused?8u:2u);
   if(d.task34&&d.duration>0)bar34.SetProgressValue(Handle,(ulong)Math.Max(0,d.position),(ulong)d.duration);
   bar34.SetThumbnailTooltip(Handle,d.task34?d.artist+" · "+d.title+"   "+d.lyric:"SyncNote Music");
  }catch(COMException ex){if(Program.Testing)Console.WriteLine("Taskbar "+ex.Message);ReleaseTask34();}
 }
 void Desktop34(DeskState d){
  PaintTask34(d);
  if(d.window34){
   if(lyrics34==null){lyrics34=new StageWindow34(DeskAction);lyrics34.Icon=Icon;}
   lyrics34.Set34(d,thumb28);
   if(!lyrics34.Visible){
    if(Program.Testing){lyrics34.ShowInTaskbar=false;lyrics34.Opacity=0;}
    lyrics34.Show();
   }
  }else if(lyrics34!=null&&lyrics34.Visible)lyrics34.Hide();
 }
 object Check34(){
  if(!Program.Testing||lyrics34==null)throw new InvalidOperationException();
  using(var b=new Bitmap(lyrics34.Width,lyrics34.Height)){
   lyrics34.DrawToBitmap(b,new Rectangle(Point.Empty,lyrics34.Size));b.Save(Path.Combine(Program.Home,"window34.png"));
  }
  return new{window=lyrics34.Text,task=buttons34,progress=last34.position,controls=lyrics34.Controls[0].Controls.Count,thumbSize=Marshal.SizeOf(typeof(Thumb34))};
 }
 [DllImport("user32.dll",CharSet=CharSet.Unicode)]static extern IntPtr FindWindow(string type,string title);
 internal static int ProbeTask34(){
  if(FindWindow("Shell_TrayWnd",null)==IntPtr.Zero){
   Console.WriteLine("Windows taskbar unavailable in this session.");return 9;
  }
  // Exercise the actual shell registration with no WebView or user library open.
  using(var w=new PlayerWindow()){
   w.Opacity=0;w.ShowInTaskbar=true;w.StartPosition=FormStartPosition.Manual;w.Location=new Point(-20000,-20000);
   var test=new DeskState{title="SyncNote",artist="Test",lyric="Test",task34=true,position=2000,duration=10000,paused=true};
   w.last34=test;
   int ticks=0;
   using(var timer=new Timer{Interval=200}){
    timer.Tick+=(s,e)=>{
     if(++ticks>16||w.buttons34){
      timer.Stop();
      if(w.buttons34){test.paused=false;w.PaintTask34(test);}
      Console.WriteLine("Shell buttons and progress: "+w.buttons34);
      Program.Result=w.buttons34?0:8;w.allowClose=true;w.Close();
     }
    };
    timer.Start();Application.Run(w);
   }
  }
  return Program.Result;
 }
 void Dispose34(){if(lyrics34!=null)lyrics34.Dispose();ReleaseTask34();CloseOutput34();}
}

// Alternate shared outputs use the system wave mapper. Headers live until the driver returns them.
internal sealed partial class PlayerWindow{
 [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]struct Caps34{
  public ushort mid,pid;public uint version;
  [MarshalAs(UnmanagedType.ByValTStr,SizeConst=32)]public string name;
  public uint formats;public ushort channels,reserved;public uint support;
 }
 [StructLayout(LayoutKind.Sequential,Pack=2)]struct Format34{public ushort tag,channels;public uint rate,avg;public ushort align,bits,extra;}
 [StructLayout(LayoutKind.Sequential)]struct Header34{public IntPtr data;public uint bytes,recorded;public UIntPtr user;public uint flags,loops;public IntPtr next,reserved;}
 [DllImport("winmm.dll")]static extern uint waveOutGetNumDevs();
 [DllImport("winmm.dll",CharSet=CharSet.Unicode)]static extern uint waveOutGetDevCaps(UIntPtr id,out Caps34 caps,uint bytes);
 [DllImport("winmm.dll")]static extern uint waveOutOpen(out IntPtr h,uint id,ref Format34 f,IntPtr cb,IntPtr instance,uint flags);
 [DllImport("winmm.dll")]static extern uint waveOutPrepareHeader(IntPtr h,IntPtr header,uint bytes);
 [DllImport("winmm.dll")]static extern uint waveOutUnprepareHeader(IntPtr h,IntPtr header,uint bytes);
 [DllImport("winmm.dll")]static extern uint waveOutWrite(IntPtr h,IntPtr header,uint bytes);
 [DllImport("winmm.dll")]static extern uint waveOutReset(IntPtr h);
 [DllImport("winmm.dll")]static extern uint waveOutClose(IntPtr h);
 static readonly uint headerSize34=(uint)Marshal.SizeOf(typeof(Header34));
 IntPtr output34;
 readonly List<IntPtr> pending34=new List<IntPtr>();
 int written34;
 static Dictionary<int,string> Devices34(){
  var result=new Dictionary<int,string>();uint count=waveOutGetNumDevs();
  for(int i=0;i<count;i++){
   Caps34 c;if(waveOutGetDevCaps((UIntPtr)(uint)i,out c,(uint)Marshal.SizeOf(typeof(Caps34)))==0)result[i]=c.name;
  }
  return result;
 }
 void Reclaim34(){
  for(int i=pending34.Count-1;i>=0;i--){
   IntPtr p=pending34[i];
   if(waveOutUnprepareHeader(output34,p,headerSize34)!=0)continue;
   pending34.RemoveAt(i);Marshal.FreeHGlobal(p);
  }
 }
 void CloseOutput34(){
  if(output34==IntPtr.Zero)return;
  waveOutReset(output34);Reclaim34();
  if(waveOutClose(output34)==0)output34=IntPtr.Zero;
 }
 object OpenOutput34(Request28 q){
  int id=q.number??-1,rate;
  if(id<0){CloseOutput34();return true;}
  string name;if(!Devices34().TryGetValue(id,out name)||name!=q.name)throw new IOException("장치 목록을 새로 고쳐 주세요.");
  if(!int.TryParse(q.content,out rate)||rate<8000||rate>192000)throw new IOException("출력 주파수를 확인하세요.");
  Format34 f=new Format34{tag=1,channels=2,rate=(uint)rate,avg=(uint)rate*4,align=4,bits=16};
  IntPtr next;
  if(waveOutOpen(out next,(uint)id,ref f,IntPtr.Zero,IntPtr.Zero,0)!=0)throw new IOException("해당 출력 장치를 열 수 없습니다.");
  CloseOutput34();
  if(output34!=IntPtr.Zero){waveOutClose(next);throw new IOException("이전 출력 장치가 사용 중입니다.");}
  output34=next;written34=0;return true;
 }
 void Write34(string payload){
  if(output34==IntPtr.Zero||payload.Length>32768)return;
  try{
   Reclaim34();if(pending34.Count>=5)return;
   byte[] pcm=Convert.FromBase64String(payload);if(pcm.Length!=8192)return;
   IntPtr p=Marshal.AllocHGlobal((int)headerSize34+pcm.Length);
   var header=new Header34{data=IntPtr.Add(p,(int)headerSize34),bytes=(uint)pcm.Length};
   Marshal.Copy(pcm,0,header.data,pcm.Length);Marshal.StructureToPtr(header,p,false);
   if(waveOutPrepareHeader(output34,p,headerSize34)!=0){Marshal.FreeHGlobal(p);throw new IOException();}
   pending34.Add(p);
   if(waveOutWrite(output34,p,headerSize34)!=0)throw new IOException();
   written34++;
  }catch{CloseOutput34();Send(new{type="lost34"});}
 }
}

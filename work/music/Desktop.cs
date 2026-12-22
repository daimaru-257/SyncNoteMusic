using System;
#pragma warning disable 0649 // Fields populated by JavaScriptSerializer.
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.Windows.Forms;
using System.Linq;
using System.Runtime.InteropServices;

internal class DeskState{
 public string title,artist,lyric,next,key;
 public int position,duration,size,demo;
 public bool window34,task34,paused,mini,overlay,lockText,tray,pin;
}
internal sealed class FloatPlayer:Form{
 readonly bool lyrics;
 readonly Action<string> action;
 DeskState data;
 Image art;
 bool locked;
 public bool Locked{
  get{return locked;}
  set{if(value!=locked){locked=value;RecreateHandle();}}
 }
 protected override CreateParams CreateParams{
  get{var cp=base.CreateParams;if(locked)cp.ExStyle|=0x80000|0x20|0x8000000;return cp;}
 }
 [DllImport("user32.dll")]static extern bool ReleaseCapture();
 [DllImport("user32.dll")]static extern IntPtr SendMessage(IntPtr h,int m,IntPtr w,IntPtr l);
 public FloatPlayer(bool desktop,Action<string> fn){
  lyrics=desktop;action=fn;ShowInTaskbar=false;DoubleBuffered=true;TopMost=true;
  Text=desktop?"SyncNote · 바탕화면 가사":"SyncNote · 미니 플레이어";
  FormBorderStyle=FormBorderStyle.None;StartPosition=FormStartPosition.Manual;
  BackColor=desktop?Color.FromArgb(1,2,3):Color.FromArgb(26,24,37);
  if(desktop)TransparencyKey=BackColor;
  Rectangle r=Screen.FromPoint(Cursor.Position).WorkingArea;
  MinimumSize=desktop?new Size(320,76):new Size(326,166);
  MaximumSize=desktop?new Size(3800,450):new Size(960,470);
  Size=desktop?new Size(Math.Min(r.Width-20,1000),142):new Size(422,198);
  Location=desktop?new Point(r.Left+(r.Width-Width)/2,r.Bottom-Height-60):new Point(r.Right-Width-28,r.Bottom-Height-26);
  Cursor=Cursors.SizeAll;ResizeRedraw=true;
  FormClosing+=(s,e)=>{if(e.CloseReason==CloseReason.UserClosing){e.Cancel=true;action(lyrics?"overlay":"mini");}};
 }
 protected override void WndProc(ref Message m){
  base.WndProc(ref m);
  if(m.Msg==0x84&&!locked){
   Point p=PointToClient(Cursor.Position);
   if(p.X>Width-20&&p.Y>Height-20)m.Result=(IntPtr)17;
  }
 }
 public void UpdateData(DeskState d,Image image){
  data=d;art=image;TopMost=lyrics||d.pin;if(lyrics)Locked=d.lockText;Invalidate();
 }
 protected override void OnMouseMove(MouseEventArgs e){
  if(!lyrics)Cursor=e.Y>Height-85||e.Y<40&&e.X>Width-102?Cursors.Hand:Cursors.SizeAll;
 }
 protected override void OnMouseDown(MouseEventArgs e){
  if(locked)return;
  if(e.Button==MouseButtons.Right){action("show");return;}
  if(e.Button!=MouseButtons.Left)return;
  if(e.Clicks==2){action("show");return;}
  if(!lyrics){
   if(e.Y<42&&e.X>Width-91){action(e.X>Width-47?"mini":"mainToggle");return;}
   if(e.Y>=Height-90&&e.Y<Height-57){action("seek:"+Math.Max(0,Math.Min(10000,(e.X-20)*10000/(Width-40))));return;}
   if(e.Y>=Height-57){
    int dx=e.X-Width/2;
    action(e.X<48?"overlay":e.X>Width-48?"pin":dx< -29?"prev":dx>29?"next":"toggle");return;
   }
  }
  ReleaseCapture();SendMessage(Handle,0xa1,(IntPtr)2,IntPtr.Zero);
 }
 static void Label28(Graphics g,string s,RectangleF box,float size,Color color,bool bold=false,bool center=false,bool icon=false){
  using(var f=new Font(icon?"Segoe MDL2 Assets":"Malgun Gothic",size,bold?FontStyle.Bold:FontStyle.Regular,GraphicsUnit.Pixel))
  using(var ink=new SolidBrush(color))
  using(var fmt=new StringFormat{Trimming=StringTrimming.EllipsisCharacter,FormatFlags=StringFormatFlags.NoWrap,LineAlignment=StringAlignment.Center,Alignment=center?StringAlignment.Center:StringAlignment.Near})
   g.DrawString(s??"",f,ink,box,fmt);
 }
 void Verse(Graphics g,string text,int y,int h,int size,Color color){
  if(String.IsNullOrEmpty(text))return;
  using(var path=new GraphicsPath())
  using(var family=new FontFamily("Malgun Gothic"))
  using(var fmt=new StringFormat{Alignment=StringAlignment.Center,LineAlignment=StringAlignment.Center,FormatFlags=StringFormatFlags.NoWrap,Trimming=StringTrimming.EllipsisCharacter})
  using(var pen=new Pen(Color.FromArgb(30,26,42),5){LineJoin=LineJoin.Round})
  using(var brush=new SolidBrush(color)){
    while(size>15){using(var font=new Font(family,size,FontStyle.Bold,GraphicsUnit.Pixel))if(g.MeasureString(text,font).Width<=Width-22)break;size-=2;}
    path.AddString(text,family,1,size,new RectangleF(8,y,Width-16,h),fmt);g.DrawPath(pen,path);g.FillPath(brush,path);
  }
 }
 protected override void OnPaint(PaintEventArgs e){
  base.OnPaint(e);if(data==null)return;
  int w=Width,h=Height;Graphics g=e.Graphics;g.SmoothingMode=SmoothingMode.AntiAlias;g.TextRenderingHint=TextRenderingHint.AntiAliasGridFit;
  var mint=Color.FromArgb(139,240,218);var dim=Color.FromArgb(194,187,216);
  if(lyrics){
    int size=Math.Min(data.size,h/2-4);
    Verse(g,data.lyric,0,h*6/10,size,mint);Verse(g,data.next,h*6/10,h*4/10,Math.Max(14,size*2/3),Color.White);
    if(!locked)Label28(g,"◢",new RectangleF(w-21,h-24,20,22),15,dim);
    return;
  }
  using(var bg=new LinearGradientBrush(ClientRectangle,Color.FromArgb(59,48,86),Color.FromArgb(21,21,32),75F))g.FillRectangle(bg,ClientRectangle);
  int artSize=Math.Min(90,(h-74)/2);
  if(art!=null)g.DrawImage(art,new Rectangle(20,16,artSize,artSize));
  else Label28(g,"♫",new RectangleF(20,16,artSize,artSize),30,mint,true,true);
  int left=artSize+33;
  Label28(g,data.title,new RectangleF(left,14,w-left-92,27),17,Color.White,true);
  Label28(g,data.artist,new RectangleF(left,42,w-left-22,23),13,dim);
  Label28(g,"\uE8A7",new RectangleF(w-89,7,39,34),15,dim,false,true,true);
  Label28(g,"\uE711",new RectangleF(w-47,7,39,34),14,dim,false,true,true);
  Label28(g,data.lyric,new RectangleF(18,artSize+16,w-36,h-93-artSize),15,mint,true,true);
  g.FillRectangle(Brushes.DimGray,20,h-71,w-40,4);
  using(var brush=new SolidBrush(mint))g.FillRectangle(brush,20,h-71,(w-40)*Math.Min(1,data.position/(float)Math.Max(1,data.duration)),4);
  g.FillEllipse(Brushes.White,w/2-21,h-55,42,42);
  int[] centers={32,w/2-60,w/2,w/2+60,w-32};
  string[] glyphs={"\uE8BD","\uE892",data.paused?"\uE768":"\uE769","\uE893","\uE718"};
  for(int i=0;i<5;i++)Label28(g,glyphs[i],new RectangleF(centers[i]-20,h-54,40,40),17,i==2?BackColor:i==0&&data.overlay||i==4&&data.pin?mint:Color.White,false,true,true);
  Label28(g,"◢",new RectangleF(w-15,h-17,15,17),12,dim);
 }
}
internal sealed partial class PlayerWindow{
 FloatPlayer mini28,overlay28;
 NotifyIcon tray28;
 Image thumb28;
 string lastArt28;
 bool trayClose,exitRequested;
 void ShowMain28(){
  Show();if(WindowState==FormWindowState.Minimized)WindowState=FormWindowState.Normal;Activate();
 }
 void DeskAction(string action){
  if(action=="mainToggle"){if(Visible&&WindowState!=FormWindowState.Minimized)Hide();else ShowMain28();return;}
  if(action=="show"){ShowMain28();return;}
  if(action=="quit"){exitRequested=true;ShowMain28();Close();return;}
  if((action=="mini"||action=="overlay")&&!Visible)ShowMain28();
  Send(new{type="desk28",action=action});
 }
 void InstallDesktop(){
  if(mini28!=null)return;
  mini28=new FloatPlayer(false,DeskAction);overlay28=new FloatPlayer(true,DeskAction);
  var menu=new ContextMenuStrip();
  string[] names={"창 열기","재생 / 일시 정지","이전 곡","다음 곡","미니 플레이어","바탕화면 가사","가사 이동 잠금 / 해제","종료"};
  string[] keys={"show","toggle","prev","next","mini","overlay","lock","quit"};
  for(int i=0;i<names.Length;i++){string k=keys[i];menu.Items.Add(names[i],null,(s,e)=>DeskAction(k));}
  tray28=new NotifyIcon{Icon=Icon,Text="SyncNote Music",ContextMenuStrip=menu};
  tray28.DoubleClick+=(s,e)=>ShowMain28();
  try{
   int[] v=File.ReadAllText(Path.Combine(Program.Home,"windows28.txt")).Split(',').Select(Int32.Parse).ToArray();
   int n=0;foreach(var f in new[]{mini28,overlay28}){
    var rect=new Rectangle(v[n++],v[n++],v[n++],v[n++]);
    if(Screen.AllScreens.Any(s=>Rectangle.Intersect(rect,s.WorkingArea).Width>120&&Rectangle.Intersect(rect,s.WorkingArea).Height>60))f.Bounds=rect;
   }
  }catch{}
 }
 Image Thumb28(DeskState d){
  try{
   Song track;bool demo=d.demo>=0&&d.demo<6;
   byte[] bytes=demo?Program.Read("albums.png"):catalog.TryGetValue(d.key,out track)&&track.cover?track.Image():null;
   if(bytes==null)return null;
   using(var src=new MemoryStream(bytes))
   using(var img=Image.FromStream(src)){
    var target=new Bitmap(120,120);
    using(var g=Graphics.FromImage(target)){
      Rectangle area=demo?new Rectangle(img.Width*(d.demo%3)/3,img.Height*(d.demo/3)/2,img.Width/3,img.Height/2):new Rectangle(0,0,img.Width,img.Height);
      g.DrawImage(img,new Rectangle(0,0,120,120),area,GraphicsUnit.Pixel);
    }
    return target;
   }
  }catch{return null;}
 }
 void DesktopCommand(string payload){
  if(payload=="hide"){if(tray28!=null&&tray28.Visible)Hide();return;}
  if(payload=="main"){ShowMain28();return;}
  try{
   DeskState d=json.Deserialize<DeskState>(payload);InstallDesktop();
   trayClose=d.tray;
   tray28.Visible=!Program.Testing&&(d.mini||d.window34||d.overlay||d.tray);
   if(!Program.Testing&&!tray28.Visible&&!Visible)ShowMain28();
   if((d.mini||d.window34)&&lastArt28!=d.key){
     if(thumb28!=null)thumb28.Dispose();thumb28=Thumb28(d);lastArt28=d.key;
   }
   Desktop34(d);
   foreach(var f in new[]{mini28,overlay28}){
     bool show=f==mini28?d.mini:d.overlay;
     if(show)f.UpdateData(d,thumb28);
     if(!Program.Testing&&f.Visible!=show){if(show)f.Show();else f.Hide();}
   }
   if(Program.Testing&&d.mini&&d.overlay){
    foreach(var f in new[]{mini28,overlay28})using(var bmp=new Bitmap(f.Width,f.Height)){
      f.DrawToBitmap(bmp,f.ClientRectangle);
      bmp.Save(Path.Combine(Program.Home,f==mini28?"mini28.png":"overlay28.png"));
    }
    Send(new{type="deskCheck",ok=mini28.TopMost&&overlay28.TopMost&&tray28.ContextMenuStrip.Items.Count==8});
   }
  }catch(Exception e){if(Program.Testing)Console.Error.WriteLine(e.Message);}
 }
 void DisposeDesktop(){
  if(mini28==null||mini28.IsDisposed)return;
  try{File.WriteAllText(Path.Combine(Program.Home,"windows28.txt"),String.Join(",",new[]{mini28,overlay28}.SelectMany(f=>new[]{f.Left,f.Top,f.Width,f.Height})));}catch{}
  if(tray28!=null){tray28.Visible=false;tray28.ContextMenuStrip.Dispose();tray28.Dispose();}
  mini28.Dispose();overlay28.Dispose();if(thumb28!=null)thumb28.Dispose();
 }
}

using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Linq;
using System.Diagnostics;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// Run inference in a separate CPU process. No music or separated tracks are written to disk.
internal static class StemHost{
 const string api="sherpa-onnx-c-api.dll";
 [StructLayout(LayoutKind.Sequential)]struct Config{
  public IntPtr vocals,backing,uvr;public int threads,debug;public IntPtr provider;
 }
 [StructLayout(LayoutKind.Sequential)]struct Audio{public IntPtr data;public int count,n;}
 [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]static extern IntPtr LoadLibraryEx(string p,IntPtr ignored,uint flags);
 [DllImport(api,CallingConvention=CallingConvention.Cdecl)]static extern IntPtr SherpaOnnxCreateOfflineSourceSeparation(ref Config config);
 [DllImport(api,CallingConvention=CallingConvention.Cdecl)]static extern void SherpaOnnxDestroyOfflineSourceSeparation(IntPtr handle);
 [DllImport(api,CallingConvention=CallingConvention.Cdecl)]static extern IntPtr SherpaOnnxOfflineSourceSeparationProcess(IntPtr ss,IntPtr[] channels,int count,int frames,int rate);
 [DllImport(api,CallingConvention=CallingConvention.Cdecl)]static extern void SherpaOnnxDestroySourceSeparationOutput(IntPtr output);
 static IntPtr Utf(string value){
  var bytes=Encoding.UTF8.GetBytes(value+"\0");var p=Marshal.AllocHGlobal(bytes.Length);Marshal.Copy(bytes,0,p,bytes.Length);return p;
 }
 static string Install(){
  string folder=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"SyncNote Music","Runtime","Stems-1.13.3");
  if(File.Exists(Path.Combine(Program.Base35,"SyncNote.portable"))||Environment.GetEnvironmentVariable("SYNCNOTE_PORTABLE35")=="1")folder=Path.Combine(Program.Base35,"SyncNote Data","Runtime","Stems-1.13.3");
  if(Environment.GetEnvironmentVariable("SYNCNOTE_STEM_TEST")=="1")folder=Path.Combine(Path.GetTempPath(),"SyncNote-Music-Check","Models");
  Directory.CreateDirectory(folder);
  using(var zip=new ZipArchive(new MemoryStream(Program.Read("stems.zip")),ZipArchiveMode.Read)){
   foreach(var e in zip.Entries){
    string file=Path.Combine(folder,e.Name);
    using(var src=e.Open())using(var hash=System.Security.Cryptography.SHA256.Create()){
     byte[] expected=hash.ComputeHash(src);
     if(File.Exists(file))using(var old=File.OpenRead(file)){if(hash.ComputeHash(old).SequenceEqual(expected))continue;}
    }
    string tmp=file+"."+Guid.NewGuid().ToString("N")+".tmp";
    try{
     using(var src=e.Open())using(var dest=File.Create(tmp))src.CopyTo(dest);
     if(File.Exists(file))File.Replace(tmp,file,null);else File.Move(tmp,file);
    }finally{if(File.Exists(tmp))File.Delete(tmp);}
   }
  }
  foreach(string file in new[]{"onnxruntime.dll",api})if(LoadLibraryEx(Path.Combine(folder,file),IntPtr.Zero,8)==IntPtr.Zero)
    throw new IOException("오디오 모델 실행 환경을 열 수 없습니다. Microsoft Visual C++ x64 런타임을 확인하세요.");
  return folder;
 }
 static byte[] Split(IntPtr model,byte[] pcm){
  int frames=pcm.Length/4;var handles=new IntPtr[2];IntPtr result=IntPtr.Zero;
  try{
   for(int c=0;c<2;c++){
    float[] samples=new float[frames];
    for(int i=0;i<frames;i++)samples[i]=BitConverter.ToInt16(pcm,4*i+2*c)/32768f;
    handles[c]=Marshal.AllocHGlobal(frames*4);Marshal.Copy(samples,0,handles[c],frames);
   }
   result=SherpaOnnxOfflineSourceSeparationProcess(model,handles,2,frames,44100);
   if(result==IntPtr.Zero)throw new IOException("분리 실패");
   var output=(Audio)Marshal.PtrToStructure(result,typeof(Audio));
   if(output.count!=2||output.n!=44100)throw new InvalidDataException("출력 형식 오류");
   short[] data=new short[frames*4];
   for(int k=0;k<2;k++){
    var stem=(Audio)Marshal.PtrToStructure(IntPtr.Add(output.data,k*Marshal.SizeOf(typeof(Audio))),typeof(Audio));
    if(stem.count<1||stem.n<frames-2048)throw new IOException("불완전한 음성 데이터");
    for(int c=0;c<2;c++){
     var samples=new float[Math.Min(frames,stem.n)];
     Marshal.Copy(Marshal.ReadIntPtr(stem.data,Math.Min(c,stem.count-1)*IntPtr.Size),samples,0,samples.Length);
     for(int i=0;i<samples.Length;i++)data[4*i+2*k+c]=(short)Math.Max(-32768,Math.Min(32767,samples[i]*32768f));
    }
   }
   var bytes=new byte[frames*8];Buffer.BlockCopy(data,0,bytes,0,bytes.Length);return bytes;
  }finally{
   if(result!=IntPtr.Zero)SherpaOnnxDestroySourceSeparationOutput(result);
   foreach(IntPtr h in handles)if(h!=IntPtr.Zero)Marshal.FreeHGlobal(h);
  }
 }
 internal static int Run(){
  IntPtr model=IntPtr.Zero;Config cfg=new Config();
  try{
   string path=Install();cfg.vocals=Utf(Path.Combine(path,"vocals.fp16.onnx"));cfg.backing=Utf(Path.Combine(path,"accompaniment.fp16.onnx"));
   cfg.threads=Math.Max(1,Math.Min(4,Environment.ProcessorCount/2));cfg.provider=Utf("cpu");
   model=SherpaOnnxCreateOfflineSourceSeparation(ref cfg);
   if(model==IntPtr.Zero)throw new IOException("모델을 열 수 없습니다.");
   var input=new BinaryReader(Console.OpenStandardInput());var output=new BinaryWriter(Console.OpenStandardOutput());
   while(true){
    int n=input.ReadInt32();if(n==0)return 0;
    if(n<44100*4||n>44100*4*16||n%4!=0)return 3;
    var pcm=input.ReadBytes(n);if(pcm.Length!=n)return 4;
    var pair=Split(model,pcm);output.Write(pair.Length);output.Write(pair);output.Flush();
   }
  }catch(EndOfStreamException){return 0;}catch(Exception e){Console.Error.WriteLine(e.Message);return 1;}
  finally{
   if(model!=IntPtr.Zero)SherpaOnnxDestroyOfflineSourceSeparation(model);
   foreach(IntPtr p in new[]{cfg.vocals,cfg.backing,cfg.provider})if(p!=IntPtr.Zero)Marshal.FreeHGlobal(p);
  }
 }
 internal static Process Start(){
  var info=new ProcessStartInfo(Application.ExecutablePath,"--stems"){UseShellExecute=false,CreateNoWindow=true,WindowStyle=ProcessWindowStyle.Hidden,RedirectStandardInput=true,RedirectStandardOutput=true};
  if(Program.Portable35)info.EnvironmentVariables["SYNCNOTE_PORTABLE35"]="1";
  if(Program.Testing)info.EnvironmentVariables["SYNCNOTE_STEM_TEST"]="1";
  return Process.Start(info);
 }
 internal static byte[] Send(Process p,byte[] samples){
  var input=new BinaryWriter(p.StandardInput.BaseStream);var output=new BinaryReader(p.StandardOutput.BaseStream);
  input.Write(samples.Length);input.Write(samples);input.Flush();
  int n=output.ReadInt32();if(n!=samples.Length*2)throw new IOException("보컬 분리 데이터 크기가 맞지 않습니다.");
  byte[] bytes=output.ReadBytes(n);if(bytes.Length!=n)throw new IOException("분리가 중단되었습니다.");
  return bytes;
 }
 internal static int Probe(){
  Program.Testing=true;
  try{using(var p=Start()){
   short[] source=new short[44100*2*4];
   for(int i=0;i<source.Length/2;i++)source[i*2]=source[i*2+1]=(short)(9000*Math.Sin(0.045*i)+6000*Math.Sin(.03*i));
   byte[] data=new byte[source.Length*2];Buffer.BlockCopy(source,0,data,0,data.Length);
   var pair=Send(p,data);double a=0,b=0;
   for(int i=0;i<pair.Length;i+=8){a+=Math.Abs((int)BitConverter.ToInt16(pair,i));b+=Math.Abs((int)BitConverter.ToInt16(pair,i+4));}
   Console.WriteLine("Stereo frames "+pair.Length/8+" vocal "+a+" accompaniment "+b);
   p.StandardInput.Close();p.WaitForExit(3000);return a>0&&b>0&&a!=b?0:3;
  }}catch(Exception e){Console.Error.WriteLine(e.Message);return 1;}
 }
}
internal sealed partial class PlayerWindow{
 Process proc30;
 void StopStems(){
  var p=proc30;proc30=null;if(p==null)return;
  try{p.StandardInput.Close();if(!p.WaitForExit(80))p.Kill();}catch{}finally{p.Dispose();}
 }
 async Task<string> Separate30(string content){
  if(proc30==null||proc30.HasExited){StopStems();proc30=StemHost.Start();}
  var worker=proc30;
  try{
   var job=Task.Run(()=>Convert.ToBase64String(StemHost.Send(worker,Convert.FromBase64String(content))));
   if(await Task.WhenAny(job,Task.Delay(120000))!=job)throw new IOException("분리 시간 초과");
   return await job;
  }catch{if(proc30==worker)StopStems();throw new IOException("보컬 분리를 마치지 못했습니다. 메모리와 Visual C++ x64 런타임을 확인하세요.");}
 }
 object SaveFormat30(string ext,string text){
  if(ext!="ass"&&ext!="ttml"&&ext!="yrc")throw new IOException();
  if(Program.Testing){AtomicText(Path.Combine(Program.Home,"export30."+ext),text);return true;}
  using(var dialog=new SaveFileDialog{Title="가사 사본 내보내기",Filter=ext.ToUpper()+"|*."+ext,FileName="SyncNote."+ext,OverwritePrompt=true}){
   if(dialog.ShowDialog(this)!=DialogResult.OK)return false;
   if(!dialog.FileName.EndsWith("."+ext,StringComparison.OrdinalIgnoreCase))throw new IOException("파일 확장자를 확인하세요.");
   AtomicText(dialog.FileName,text);return true;
  }
 }
 object SaveReport30(string text){
  if(Program.Testing){File.WriteAllText(Path.Combine(Program.Home,"report30.csv"),text,new UTF8Encoding(true));return true;}
  using(var dialog=new SaveFileDialog{Title="싱크 품질 보고서 저장",Filter="CSV 보고서|*.csv",FileName="SyncNote-"+DateTime.Now.ToString("yyyyMMdd-HHmm")+".csv",OverwritePrompt=true}){
   if(dialog.ShowDialog(this)!=DialogResult.OK)return false;
   if(!dialog.FileName.EndsWith(".csv",StringComparison.OrdinalIgnoreCase))throw new IOException("CSV 파일을 선택하세요.");
   AtomicText(dialog.FileName,"\uFEFF"+text);return true;
  }
 }
}

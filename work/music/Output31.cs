using System;
using System.IO;
using System.Threading;
using System.Threading.Tasks;
using System.Runtime.InteropServices;
using System.Security.Cryptography;
using System.Collections.Generic;
using System.Linq;

// Exclusive render client. COM objects live and are released on the render thread.
internal sealed class Output31 : IDisposable {
 [ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerator {}
 [ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Devices{
  void EnumAudioEndpoints(int flow,int state,out IntPtr devices);
  void GetDefaultAudioEndpoint(int flow,int role,out Device endpoint);
 }
 [ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Device{void Activate(ref Guid iid,int ctx,IntPtr args,[MarshalAs(UnmanagedType.Interface)]out Client client);
  void OpenPropertyStore(int mode,out IntPtr props);
  void GetId([MarshalAs(UnmanagedType.LPWStr)]out string id);
 }
 internal static string DefaultKey33(){
  Device device=null;Devices devices=null;
  try{
   devices=(Devices)new Enumerator();devices.GetDefaultAudioEndpoint(0,1,out device);
   string id;device.GetId(out id);
   using(var hash=SHA256.Create())return BitConverter.ToString(hash.ComputeHash(System.Text.Encoding.UTF8.GetBytes(id))).Replace("-","");
  }catch(COMException){return "";}
  finally{Release(device);Release(devices);}
 }
 [ComImport,Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Client{
  void Initialize(int mode,int flags,long duration,long period,ref Wave format,IntPtr session);
  void GetBufferSize(out uint frames);
  void GetStreamLatency(out long latency);
  void GetCurrentPadding(out uint frames);
  [PreserveSig]int IsFormatSupported(int mode,ref Wave format,IntPtr closest);
  void GetMixFormat(out IntPtr format);
  void GetDevicePeriod(out long normal,out long minimum);
  void Start();void Stop();void Reset();void SetEventHandle(IntPtr handle);
  void GetService(ref Guid iid,[MarshalAs(UnmanagedType.Interface)]out Render renderer);
 }
 [ComImport,Guid("F294ACFC-3146-4483-A7BF-ADDCA7C260E2"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
 interface Render{void GetBuffer(uint frames,out IntPtr buffer);void ReleaseBuffer(uint frames,int flags);}
 [StructLayout(LayoutKind.Sequential,Pack=2)]struct Wave{
  public ushort type,channels;public int rate,bytes;public ushort align,bits,extra,valid;public uint mask;public Guid encoding;
 }
 static void Release(object obj){if(obj!=null)Marshal.ReleaseComObject(obj);}
 public volatile int position;
 public volatile bool done;
 public volatile string failure;
 volatile bool stop;
 readonly Thread worker;
 readonly byte[] data;
 readonly int rate;
 readonly bool probe;
 public readonly TaskCompletionSource<int> ready=new TaskCompletionSource<int>();
 public Output31(byte[] samples,int hz,bool check){
  data=samples;rate=hz;probe=check;
  worker=new Thread(Run){IsBackground=true,Name="SyncNote WASAPI"};
  worker.SetApartmentState(ApartmentState.MTA);worker.Start();
 }
 void Run(){
  Devices devices=null;Device device=null;Client client=null;Render render=null;bool started=false;
  try{
   devices=(Devices)new Enumerator();devices.GetDefaultAudioEndpoint(0,1,out device);
   Guid id=typeof(Client).GUID;device.Activate(ref id,23,IntPtr.Zero,out client);
   Wave fmt=new Wave();bool supported=false;
   foreach(int type in new[]{1,65534}){
    fmt=new Wave{type=(ushort)type,channels=2,rate=rate,bytes=rate*4,align=4,bits=16,extra=(ushort)(type==1?0:22),valid=16,mask=3,encoding=new Guid("00000001-0000-0010-8000-00aa00389b71")};
    if(client.IsFormatSupported(1,ref fmt,IntPtr.Zero)==0){supported=true;break;}
   }
   if(!supported)throw new NotSupportedException();
   if(probe){ready.TrySetResult(rate);return;}
   long normal,min;client.GetDevicePeriod(out normal,out min);
   long period=Math.Max(min,normal);
   client.Initialize(1,0,Math.Max(800000,period*4),period,ref fmt,IntPtr.Zero);
   uint capacity;client.GetBufferSize(out capacity);
   id=typeof(Render).GUID;client.GetService(ref id,out render);
   int written=0,total=data.Length/4;
   while(!stop){
    uint padding;client.GetCurrentPadding(out padding);
    if(padding>capacity)throw new IOException();
    position=Math.Max(0,written-(int)padding);
    if(written==total&&padding==0)break;
    int count=Math.Min((int)(capacity-padding),total-written);
    if(count>0){
     IntPtr p;render.GetBuffer((uint)count,out p);
     Marshal.Copy(data,4*written,p,count*4);render.ReleaseBuffer((uint)count,0);written+=count;
     if(!started){client.Start();started=true;ready.TrySetResult(rate);}
    }
    Thread.Sleep(4);
   }
  }catch(Exception e){
   failure="독점 출력을 열거나 유지할 수 없습니다. 기본 장치의 독점 허용, 사용 중인 앱과 "+rate+" Hz 지원 여부를 확인하세요. (0x"+e.HResult.ToString("X8")+")";
   ready.TrySetException(new IOException(failure));
  }finally{
   if(started)try{client.Stop();}catch{}
   Release(render);Release(client);Release(device);Release(devices);done=true;
  }
 }
 internal static int TestSilence(){
  int passed=0;
  foreach(int rate in new[]{44100,48000}){
   try{
    using(var driver=new Output31(new byte[(rate/5)*4],rate,false)){
     if(!driver.ready.Task.Wait(5000)||!driver.worker.Join(5000)||driver.failure!=null||driver.position!=rate/5)
      throw new IOException(driver.failure??"Output frame count mismatch");
     Console.WriteLine("Exclusive silent frames rendered: "+driver.position+" at "+rate);passed++;
    }
   }catch(Exception e){Console.Error.WriteLine(e.GetBaseException().Message);}
  }
  return passed==2?0:2;
 }
 public void Dispose(){stop=true;if(Thread.CurrentThread!=worker)worker.Join(800);}
}
internal sealed partial class PlayerWindow{
 Output31 engine31;
 byte[] output31;
 int offset31,rate31;
 void Stop31(){
  if(engine31!=null){engine31.Dispose();engine31=null;}
  output31=null;offset31=0;
 }
 async Task<object> Audio31(Request28 q){
  int n=q.number??0;
  switch(q.op){
   case "wasStop":Stop31();return true;
   case "wasProbe":
    if(n!=44100&&n!=48000)throw new IOException();
    using(var probe=new Output31(null,n,true))return await probe.ready.Task;
   case "wasBegin":
    Stop31();rate31=q.name=="48000"?48000:44100;
    if(n<1||n>rate31*601)throw new IOException();
    output31=new byte[n*4];return true;
   case "wasData":{
    var block=Convert.FromBase64String(q.content);
    if(output31==null||block.Length%4!=0||block.Length>output31.Length-offset31)throw new IOException();
    Buffer.BlockCopy(block,0,output31,offset31,block.Length);offset31+=block.Length;return offset31;
   }
   case "wasPlay":{
    if(output31==null||offset31!=output31.Length||engine31!=null)throw new IOException();
    var current=engine31=new Output31(output31,rate31,false);output31=null;
    return await current.ready.Task;
   }
   case "wasClock":
    if(engine31==null)throw new IOException("출력이 중단되었습니다.");
    return new{position=engine31.position,done=engine31.done,error=engine31.failure};
  }
  throw new IOException();
 }
 static object Duplicates31(Song[] tracks){
  var hashes=new Dictionary<string,string>();int failed=0;
  foreach(var group in tracks.GroupBy(t=>t.size).Where(g=>g.Count()>1)){
   foreach(var t in group)try{
    using(var f=Song.Open(t.path))using(var sha=SHA256.Create())hashes[t.id]=Convert.ToBase64String(sha.ComputeHash(f));
   }catch(IOException){failed++;}catch(UnauthorizedAccessException){failed++;}
  }
  return new{hashes=hashes,failed=failed};
 }
}

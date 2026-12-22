using System;
using System.IO;
using System.Linq;
using System.Net.Http;
using System.Threading.Tasks;
using System.Security.Cryptography;
using System.Web.Script.Serialization;
using System.Reflection;
using System.Diagnostics;
using System.Windows.Forms;

internal sealed partial class PlayerWindow{
 const string repo28="daimaru-257/SyncNoteMusic";
 static readonly HttpClient updateClient=new HttpClient(new HttpClientHandler{UseCookies=false}){Timeout=TimeSpan.FromSeconds(45),MaxResponseContentBufferSize=95000000};
 class Release28{
  public string tag_name{get;set;}
  public Asset28[] assets{get;set;}
  public bool draft{get;set;}
  public bool prerelease{get;set;}
 }
 class Asset28{
  public string digest{get;set;}
  public string name{get;set;}
  public long size{get;set;}
 }
 static string stagedExe28,stagedDigest28;
 static bool verified28(byte[] data,string expected){
  using(var sha=SHA256.Create()){
   string digest="sha256:"+BitConverter.ToString(sha.ComputeHash(data)).Replace("-","").ToLowerInvariant();
   return digest==expected;
  }
 }
 static async Task<byte[]> RequestUpdate28(string url){
  using(var request=new HttpRequestMessage(HttpMethod.Get,url)){
   request.Headers.UserAgent.ParseAdd("SyncNoteMusic/4.0.0");
   using(var response=await updateClient.SendAsync(request).ConfigureAwait(false)){
    response.EnsureSuccessStatusCode();
    if(response.RequestMessage.RequestUri.Scheme!="https")throw new IOException("HTTPS 연결이 필요합니다.");
    return await response.Content.ReadAsByteArrayAsync().ConfigureAwait(false);
   }
  }
 }
 static async Task<object> CheckRelease28(bool download,bool probe=false){
  var result=await RequestUpdate28("https://api.github.com/repos/"+repo28+"/releases/latest").ConfigureAwait(false);
  Release28 r=new JavaScriptSerializer().Deserialize<Release28>(System.Text.Encoding.UTF8.GetString(result));
  Version version;
  if(r==null||r.draft||r.prerelease||String.IsNullOrEmpty(r.tag_name)||!Version.TryParse(r.tag_name.TrimStart('v'),out version)||"v"+version.ToString(3)!=r.tag_name)
     throw new InvalidDataException("정식 릴리스 정보를 확인할 수 없습니다.");
  string name="SyncNoteMusic-"+version+".exe";
  var file=r.assets.FirstOrDefault(a=>a.name==name);
  bool newer=version>Assembly.GetExecutingAssembly().GetName().Version;
  bool ready=false;
  if(download&&(newer||probe)){
   if(file==null||file.size<=0||file.size>95000000||String.IsNullOrEmpty(file.digest))throw new InvalidDataException("검증 가능한 실행 파일이 없습니다.");
   byte[] payload=await RequestUpdate28("https://github.com/"+repo28+"/releases/download/"+r.tag_name+"/"+name).ConfigureAwait(false);
   if(payload.Length!=file.size||!verified28(payload,file.digest))throw new InvalidDataException("파일 검증에 실패했습니다.");
   if(probe){Console.WriteLine(r.tag_name+" download and digest OK");return true;}
   string dir=Path.Combine(Program.Home,"Updates");Directory.CreateDirectory(dir);
   string path=Path.Combine(dir,name),tmp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
   try{
    File.WriteAllBytes(tmp,payload);
    if(File.Exists(path))File.Replace(tmp,path,null);else File.Move(tmp,path);
    stagedExe28=path;stagedDigest28=file.digest;ready=true;
   }finally{if(File.Exists(tmp))File.Delete(tmp);}
  }
  return new{version=version.ToString(),newer=newer,ready=ready};
 }
 internal static int VerifyUpdate(){
  try{CheckRelease28(true,true).GetAwaiter().GetResult();return 0;}
  catch(Exception e){Console.Error.WriteLine(e.GetBaseException().Message);return 1;}
 }
 bool restart28;
 void ApplyRelease28(bool rollback=false){
  if(Program.Testing||stagedExe28==null||!File.Exists(stagedExe28)||!verified28(File.ReadAllBytes(stagedExe28),stagedDigest28))
   throw new IOException("설치할 파일을 다시 받아 주세요.");
  if(MessageBox.Show(this,rollback?"이전 버전으로 복구하고 다시 시작할까요? 현재 버전도 보관합니다.":"새 버전으로 교체하고 다시 시작할까요? 원래 버전은 복구용으로 보관됩니다.","SyncNote 업데이트",MessageBoxButtons.YesNo,MessageBoxIcon.Question)!=DialogResult.Yes)return;
  restart28=true;exitRequested=true;BeginInvoke(new Action(Close));
 }
 protected override void OnFormClosed(System.Windows.Forms.FormClosedEventArgs e){
  base.OnFormClosed(e);
  if(restart28){
    try{
     if(!verified28(File.ReadAllBytes(stagedExe28),stagedDigest28))throw new IOException("실행 파일이 변경되었습니다.");
     string path=Application.ExecutablePath;
     Shell40.Swap(stagedExe28,path,stagedDigest28,Shell40.Verify);
     var shell=new Shell40(path);
     try{if(shell.Installed)shell.Registration(AssemblyName.GetAssemblyName(path).Version.ToString(3));}catch{Log40("update");}
     Session40.Stop();
     Process.Start(new ProcessStartInfo(path){UseShellExecute=false});
    }catch(Exception ex){Log40("update");MessageBox.Show("업데이트 적용에 실패했습니다. 실행 파일과 폴더 쓰기 권한을 확인하세요.\r\n"+ex.Message);}
  }
 }
}

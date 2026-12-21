using System;
using System.IO;
using System.Net;
using System.Net.Http;
using System.Linq;
using System.Text;
using System.Threading;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Web.Script.Serialization;
using System.Collections.Generic;

internal sealed partial class PlayerWindow{
    const int ShareLimit=4*1024*1024;
    class Call27{
        public int token{get;set;}
        public string op{get;set;}
        public string title{get;set;}
        public string artist{get;set;}
        public string device{get;set;}
        public string payload{get;set;}
    }
    class Result27{
        public long id{get;set;}
        public string trackName{get;set;}
        public string artistName{get;set;}
        public string albumName{get;set;}
        public double? duration{get;set;}
        public string syncedLyrics{get;set;}
        public string plainLyrics{get;set;}
        public bool instrumental{get;set;}
    }
    static readonly HttpClient lyricsClient=new HttpClient(new HttpClientHandler{
        AllowAutoRedirect=false,UseCookies=false,AutomaticDecompression=DecompressionMethods.GZip|DecompressionMethods.Deflate
    }){Timeout=TimeSpan.FromSeconds(13),MaxResponseContentBufferSize=ShareLimit};
    CancellationTokenSource searchPending;
    static async Task<Result27[]> Search27(string title,string artist,CancellationToken token){
        title=(title??"").Trim();artist=(artist??"").Trim();
        if(title.Length<1||title.Length>180||artist.Length>180)throw new InvalidDataException("제목과 아티스트를 확인하세요.");
        string url="https://lrclib.net/api/search?track_name="+Uri.EscapeDataString(title);
        if(artist.Length>0)url+="&artist_name="+Uri.EscapeDataString(artist);
        using(var request=new HttpRequestMessage(HttpMethod.Get,url)){
            request.Headers.UserAgent.ParseAdd("SyncNoteMusic/2.7.0 (https://github.com/daimaru-257/SyncNoteMusic)");
            using(var reply=await lyricsClient.SendAsync(request,token).ConfigureAwait(false)){
                if((int)reply.StatusCode==429)throw new InvalidDataException("검색 요청이 많습니다. 잠시 후 다시 시도하세요.");
                if(reply.StatusCode==HttpStatusCode.NotFound)return new Result27[0];
                reply.EnsureSuccessStatusCode();
                string data=await reply.Content.ReadAsStringAsync().ConfigureAwait(false);
                var rows=new JavaScriptSerializer{MaxJsonLength=ShareLimit,RecursionLimit=16}.Deserialize<Result27[]>(data);
                return (rows??new Result27[0]).Where(r=>r!=null&&r.id>0&&!String.IsNullOrWhiteSpace(r.trackName)&&
                    (r.syncedLyrics??"").Length<=160000&&(r.plainLyrics??"").Length<=160000).Take(20).ToArray();
            }
        }
    }
    internal static int CheckSearch27(){
        var rows=Search27("I Want to Live","Borislav Slavov",CancellationToken.None).GetAwaiter().GetResult();
        Console.WriteLine("LRCLIB records: "+rows.Length+"; synchronized: "+rows.Count(x=>!String.IsNullOrWhiteSpace(x.syncedLyrics)));
        return rows.Any(x=>!String.IsNullOrWhiteSpace(x.syncedLyrics))?0:2;
    }
    internal static string PortableKey(string filename,long length){
        using(var hash=System.Security.Cryptography.SHA256.Create()){
            string key=filename.Normalize().ToUpperInvariant()+"\n"+length.ToString(System.Globalization.CultureInfo.InvariantCulture);
            return Convert.ToBase64String(hash.ComputeHash(Encoding.UTF8.GetBytes(key)));
        }
    }
    string shareRoot="",deviceId="";
    string ShareSettings{get{return Path.Combine(Program.Home,"devices-v1.txt");}}
    void LoadShare(){
        if(deviceId!="")return;
        string[] lines=File.Exists(ShareSettings)?File.ReadAllLines(ShareSettings):new string[0];
        Guid id;
        deviceId=lines.Length>0&&Guid.TryParseExact(lines[0],"N",out id)?id.ToString("N"):Guid.NewGuid().ToString("N");
        if(lines.Length>1&&Path.IsPathRooted(lines[1]))shareRoot=lines[1];
    }
    void StoreShare(string path){
        File.WriteAllLines(ShareSettings,new[]{deviceId,path},new UTF8Encoding(false));shareRoot=path;
    }
    static string File27(string root,string id){
        Guid parsed;
        if(!Guid.TryParseExact(id,"N",out parsed))throw new InvalidDataException("기기 식별자를 확인하세요.");
        return Path.Combine(root,"syncnote-"+parsed.ToString("N")+".json");
    }
    static object Access27(Call27 q,string root,string device){
        if(root==""||!Directory.Exists(root))throw new IOException();
        if(q.op=="list"){
            var files=new List<object>();
            foreach(string file in Directory.EnumerateFiles(root,"syncnote-*.json").Take(128)){
                Guid id;string code=Path.GetFileNameWithoutExtension(file).Substring(9);
                if(!Guid.TryParseExact(code,"N",out id)||id.ToString("N")==device)continue;
                var info=new FileInfo(file);
                files.Add(new{device=id.ToString("N"),time=(long)(info.LastWriteTimeUtc-new DateTime(1970,1,1,0,0,0,DateTimeKind.Utc)).TotalMilliseconds});
            }
            return files;
        }
        if(q.op=="read"){
            string path=File27(root,q.device);
            using(var input=new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.Read|FileShare.Delete)){
                if(input.Length>ShareLimit)throw new InvalidDataException("4MB 이하의 연동 파일만 열 수 있습니다.");
                byte[] bytes=new byte[(int)input.Length];int pos=0;
                while(pos<bytes.Length){int n=input.Read(bytes,pos,bytes.Length-pos);if(n==0)throw new IOException();pos+=n;}
                return new UTF8Encoding(false,true).GetString(bytes);
            }
        }
        if(q.op!="write"||String.IsNullOrEmpty(q.payload))throw new InvalidDataException("기기 데이터를 확인하세요.");
        if(Encoding.UTF8.GetByteCount(q.payload)>ShareLimit)throw new InvalidDataException("4MB를 초과했습니다. 공유 항목을 줄여 주세요.");
        string dest=File27(root,device),tmp=dest+"."+Guid.NewGuid().ToString("N")+".tmp";
        try{
            File.WriteAllText(tmp,q.payload,new UTF8Encoding(false));
            if(File.Exists(dest))File.Replace(tmp,dest,null);
            else File.Move(tmp,dest);
        }finally{if(File.Exists(tmp))File.Delete(tmp);}
        return true;
    }
    async void CallBridge27(string raw){
        Call27 q=null;
        try{
            q=json.Deserialize<Call27>(raw);
            if(q==null)return;
            object result=null;
            if(q.op=="cancel"){if(searchPending!=null)searchPending.Cancel();return;}
            if(q.op=="search"){
                if(searchPending!=null)searchPending.Cancel();
                using(var source=new CancellationTokenSource()){
                    searchPending=source;
                    try{
                        if(Program.Testing){
                            await Task.Delay(35,source.Token);
                            result=new[]{
                              new Result27{id=101,trackName="여름의 끝",artistName="서하",albumName="데모 연주곡",duration=82,syncedLyrics="[00:02.00]저녁빛이 번지면\n[00:07.50]창을 열고 노래하죠\n[00:12.00]파도 소리를 따라"},
                              new Result27{id=102,trackName="여름의 끝 (Live)",artistName="서하",albumName="공연",duration=96,plainLyrics="저녁빛이 번지면\n창을 열고 노래하죠"},
                              new Result27{id=103,trackName="여름의 끝",artistName="서하",duration=85,instrumental=true}};
                        }else result=await Search27(q.title,q.artist,source.Token);
                    }finally{if(searchPending==source)searchPending=null;}
                }
            }else{
                LoadShare();
                if(q.op=="pick"){
                    if(Program.Testing){string tmp=Path.Combine(Program.Home,"pair-"+Guid.NewGuid().ToString("N"));Directory.CreateDirectory(tmp);StoreShare(tmp);}
                    else using(var d=new FolderBrowserDialog{Description="두 PC에서 열 수 있는 전용 동기화 폴더를 선택하세요.",ShowNewFolderButton=true}){
                        if(d.ShowDialog(this)==DialogResult.OK)StoreShare(d.SelectedPath);
                    }
                }
                if(q.op=="unlink")StoreShare("");
                if(q.op=="info"||q.op=="unlink"||q.op=="pick")result=new{root=shareRoot,device=deviceId};
                else if(Program.Testing&&q.op=="copyTest"){
                    File.Copy(File27(shareRoot,deviceId),File27(shareRoot,"11223344556677889900aabbccddeeff"));result=true;
                }else{
                    string root=shareRoot,device=deviceId;
                    result=await Task.Run(()=>Access27(q,root,device));
                }
            }
            if(!IsDisposed&&!Disposing)Send(new{type="link27",token=q.token,result=result});
        }catch(Exception err){
            string problem=err is InvalidDataException?err.Message:
             q!=null&&q.op=="search"?(err is OperationCanceledException?"검색을 취소했거나 응답 시간이 초과되었습니다.":"LRCLIB에 연결하지 못했습니다. 네트워크를 확인하고 다시 검색해 주세요."):
             "연동 폴더를 열지 못했습니다. 연결 상태와 파일 접근 권한을 확인해 주세요.";
            if(q!=null&&!IsDisposed&&!Disposing)Send(new{type="link27",token=q.token,error=problem});
        }
    }
}

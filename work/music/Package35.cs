using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Linq;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;
using System.Text.RegularExpressions;

internal sealed partial class PlayerWindow{
 class Bundle35{
  public int version=35;
  public bool audio;
  public Sources paths;
  public List<Known35> songs;
  public List<Resource35> files=new List<Resource35>();
 }
 class Resource35{public string key,kind,name;public long length;}
 Bundle35 imported35;
 string importToken35,importFile35,importStamp35;
 static long Limit35(string kind){return kind=="music"?8589934592L:kind=="cover"?16000000L:5242880L;}
 static string Stamp35(string path){var f=new FileInfo(path);return f.Length+"-"+f.LastWriteTimeUtc.Ticks;}
 static void ZipText35(ZipArchive z,string entry,string data){
  if(Encoding.UTF8.GetByteCount(data)>134217728)throw new IOException("백업 메타데이터가 128MB를 초과합니다.");
  using(var w=new StreamWriter(z.CreateEntry(entry).Open(),new UTF8Encoding(false)))w.Write(data);
 }
 static void WriteBundle35(string file,Sources src,Song[] tracks,string prefs,bool audio){
  string tmp=file+"."+Guid.NewGuid().ToString("N")+".tmp";
  try{
   using(var stream=new FileStream(tmp,FileMode.CreateNew,FileAccess.Write))
   using(var z=new ZipArchive(stream,ZipArchiveMode.Create)){
    var b=new Bundle35{paths=src,audio=audio,songs=tracks.Select(t=>new Known35{path=t.path,id=t.id,bytes=t.size}).ToList()};
    if(tracks.Length>300000)throw new IOException("백업 가능한 최대 곡 수는 30만 곡입니다.");
    ZipText35(z,"settings.json",prefs);
    foreach(var t in tracks){
     foreach(string kind in new[]{"music","lyrics","cover"}){
      string path=kind=="music"?(audio?t.path:null):kind=="lyrics"?t.sub:t.art;
      if(path==null||kind=="cover"&&paths35.Equals(path,t.path))continue;
      if(!File.Exists(path))throw new IOException("파일을 찾을 수 없습니다. "+path);
      string ext=Path.GetExtension(path).ToLowerInvariant();
      if(!Allowed35(kind,ext))throw new IOException("지원하지 않는 파일입니다. "+path);
      var info=new FileInfo(path);
      if(info.Length>Limit35(kind))throw new IOException("백업 크기 제한을 초과합니다. "+path);
      string name="items/"+b.files.Count.ToString("D6")+ext;
      using(var input=File.OpenRead(path))using(var output=z.CreateEntry(name,kind=="lyrics"?CompressionLevel.Optimal:CompressionLevel.NoCompression).Open())input.CopyTo(output);
      b.files.Add(new Resource35{key=t.id,name=name,kind=kind,length=info.Length});
     }
    }
    ZipText35(z,"library35.json",json.Serialize(b));
   }
   if(File.Exists(file))File.Replace(tmp,file,null);else File.Move(tmp,file);
  }finally{if(File.Exists(tmp))File.Delete(tmp);}
 }
 static bool Allowed35(string kind,string ext){
  if(kind=="music")return audioExtensions.Contains(ext);
  if(kind=="lyrics")return new[]{".lrc",".srt",".vtt",".ttml",".ass",".yrc",".txt"}.Contains(ext);
  return kind=="cover"&&new[]{".png",".jpg",".jpeg",".webp",".bmp",".gif"}.Contains(ext);
 }
 static string ReadText35(ZipArchive z,string name){
  var e=z.GetEntry(name);if(e==null||e.Length>134217728)throw new IOException("백업 형식 또는 크기를 확인하세요.");
  using(var r=new StreamReader(e.Open(),new UTF8Encoding(false,true)))return r.ReadToEnd();
 }
 static Bundle35 ReadBundle35(string file,string destination,out string prefs,bool preview=false,string stamp=null){
  
  using(var stream=File.OpenRead(file))using(var z=new ZipArchive(stream,ZipArchiveMode.Read)){
   if(stamp!=null&&stamp!=Stamp35(file))throw new IOException("미리보기 이후 백업 파일이 변경되었습니다.");
   var b=json.Deserialize<Bundle35>(ReadText35(z,"library35.json"));
   if(b==null||b.version!=35||b.paths==null||b.songs==null||b.songs.Count>300000||b.files==null||b.files.Count>900000)throw new IOException("유효한 보관함 백업이 아닙니다.");
   prefs=ReadText35(z,"settings.json");json.DeserializeObject(prefs);
   var byId=b.songs.ToDictionary(x=>x.id);
   foreach(var t in b.songs)if(!Regex.IsMatch(t.id,@"^[\w-]{1,2048}$")||!Allowed35("music",Path.GetExtension(t.path).ToLowerInvariant()))throw new IOException("잘못된 곡 정보입니다.");
   var unique=new HashSet<string>();
   long total=0;
   foreach(var r in b.files){
    if(r==null||!byId.ContainsKey(r.key)||!unique.Add(r.kind+"|"+r.key)||!Regex.IsMatch(r.name,@"^items/\d{6}\.[a-z0-9]+$")||!Allowed35(r.kind,Path.GetExtension(r.name)))throw new IOException("백업에 허용되지 않은 파일이 있습니다.");
    var e=z.GetEntry(r.name);
    if(e==null||e.Length!=r.length||r.length<0||r.length>Limit35(r.kind))throw new IOException("파일 크기 오류");
    total=checked(total+r.length);
   }
   if(b.audio&&b.songs.Any(t=>!unique.Contains("music|"+t.id)))throw new IOException("원본 음원이 누락되었습니다.");
   if(total>new DriveInfo(Path.GetPathRoot(destination)).AvailableFreeSpace-67108864L)throw new IOException("복원할 디스크 공간이 부족합니다.");
   if(!b.audio){
    foreach(string path in b.paths.roots.Concat(b.paths.files))if(!Regex.IsMatch(path,@"^[a-zA-Z]:[\\/]")||path.Substring(2).Contains(":"))throw new IOException("로컬 드라이브 경로의 백업만 지원합니다.");
    if(b.paths.files.Any(p=>!Allowed35("music",Path.GetExtension(p).ToLowerInvariant())))throw new IOException("음원 경로 오류");
   }
   if(preview)return b;
   if(Directory.Exists(destination))throw new IOException("같은 위치에 이미 복원된 데이터가 있습니다.");
   Directory.CreateDirectory(destination);
   var src=b.audio?new Sources():b.paths;
   src.bindings.Clear();src.covers.Clear();
   foreach(var r in b.files){
    string name=Path.GetFileName(r.name);
    if(r.kind=="music"){
     var t=byId[r.key];string folder=Path.Combine(destination,Path.GetFileNameWithoutExtension(name));Directory.CreateDirectory(folder);
     name=Path.Combine(folder,Safe35(Path.GetFileNameWithoutExtension(t.path))+Path.GetExtension(name));
    }else name=Path.Combine(destination,name);
    using(var input=z.GetEntry(r.name).Open())using(var output=new FileStream(name,FileMode.CreateNew,FileAccess.Write)){
     byte[] chunk=new byte[65536];long left=r.length;
     while(left>0){int n=input.Read(chunk,0,(int)Math.Min(left,chunk.Length));if(n==0)throw new EndOfStreamException();output.Write(chunk,0,n);left-=n;}
    }
    if(r.kind=="music"){src.files.Add(name);src.identity35[Song.Key(name)]=r.key;}
    if(r.kind=="lyrics")src.bindings[r.key]=name;
    if(r.kind=="cover")src.covers[r.key]=name;
   }
   b.paths=src;return b;
  }
 }
 async Task<object> PackageTools35(Request28 q){
  if(writing28||scanning)throw new IOException("보관함 작업이 끝나면 다시 시도하세요.");
  writing28=true;
  try{
   var tracks=catalog.Values.ToArray();
   var src=json.Deserialize<Sources>(json.Serialize(library));
   if(q.op=="packageTest35"){
    if(!Program.Testing)throw new IOException();
    string dir=Directory.CreateDirectory(Path.Combine(Program.Home,"Zip35-"+Guid.NewGuid().ToString("N"))).FullName;
    string file=Path.Combine(dir,"test.zip"),prefs;
    WriteBundle35(file,src,tracks,q.content,true);
    string dest=Path.Combine(dir,"restored");
    ReadBundle35(file,dest,out prefs,true);
    if(Directory.Exists(dest))throw new IOException("Preview created files");
    var b=ReadBundle35(file,dest,out prefs,false,Stamp35(file));
    var track=tracks.First();string path=b.paths.files.First(p=>b.paths.Id35(p)==track.id);
    return new{audio=Digest35(track.path)==Digest35(path),lyrics=Digest35(track.sub)==Digest35(b.paths.bindings[track.id]),prefs=prefs==q.content};
   }
   if(q.op=="export35"){
    using(var d=new SaveFileDialog{Filter="SyncNote 백업|*.zip",FileName="SyncNote-"+DateTime.Now.ToString("yyyyMMdd-HHmmss")+".zip",RestoreDirectory=true}){
     if(d.ShowDialog(this)!=DialogResult.OK)return false;
     string file=d.FileName;if(!file.EndsWith(".zip",StringComparison.OrdinalIgnoreCase))throw new IOException("ZIP 파일을 선택하세요.");
     await Task.Run(()=>WriteBundle35(file,src,tracks,q.content,q.art));return true;
    }
   }
   if(q.op=="read35"){
    using(var d=new OpenFileDialog{Filter="SyncNote 백업|*.zip",RestoreDirectory=true}){
     if(d.ShowDialog(this)!=DialogResult.OK)return null;
     if(MessageBox.Show(this,"신뢰할 수 있는 SyncNote 백업만 여세요. 적용을 확인한 뒤 앱 데이터 폴더에 사본을 풀고 설정을 변경합니다.","보관함 가져오기",MessageBoxButtons.OKCancel)!=DialogResult.OK)return null;
     string file=d.FileName,prefs=null;
     importToken35=Guid.NewGuid().ToString("N");
     string dir=Path.Combine(Program.Home,"Imported",importToken35);
     imported35=null;importFile35=file;importStamp35=Stamp35(file);
     imported35=await Task.Run(()=>ReadBundle35(file,dir,out prefs,true,importStamp35));
     string backup=Path.Combine(Directory.CreateDirectory(Path.Combine(Program.Home,"Backups","Transfer")).FullName,"before-"+importToken35+".zip");
     await Task.Run(()=>WriteBundle35(backup,src,tracks,q.content,false));
     return new{key=importToken35,data=prefs,count=imported35.songs.Count,full=imported35.audio,backup=backup};
    }
   }
   if(q.op=="install35"&&imported35!=null&&q.key==importToken35){
    var b=await Task.Run(()=>{string check;return ReadBundle35(importFile35,Path.Combine(Program.Home,"Imported",importToken35),out check,false,importStamp35);});
    b.paths.base35=Program.Portable35?Program.Base35:null;
    string index=Path.Combine(Program.Home,"tags-v31.json");
    if(File.Exists(index))AtomicText(index,"{}");
    var missing=b.audio?new Known35[0]:b.songs.Where(t=>!File.Exists(t.path)).ToArray();
    AtomicText(MissingFile35,json.Serialize(missing));
    AtomicText(db,json.Serialize(b.paths));library=b.paths;
    imported35=null;importToken35=null;pending35=null;
    if(File.Exists(Journal35))try{File.Move(Journal35,Journal35+"."+Guid.NewGuid().ToString("N"));}catch{}
    return true;
   }
   imported35=null;importToken35=null;return false;
  }finally{writing28=false;}
 }
}

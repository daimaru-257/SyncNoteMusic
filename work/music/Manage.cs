using System;
#pragma warning disable 0649 // Fields populated by JavaScriptSerializer.
using System.IO;
using System.Linq;
using System.Drawing;
using System.Text;
using System.Windows.Forms;
using System.Threading.Tasks;
using System.Collections.Generic;

internal sealed partial class PlayerWindow{
 bool writing28;
 byte[] cover28;
 class Request28{
  public int token;
  public string op,key,name,title,artist,album,genre,albumArtist,content;
  public string[] ids;
  public int? number;
  public bool art;
 }
 internal static bool Taggable(string fmt){
  return new[]{"mp3","flac","m4a","wav","ogg","opus"}.Contains(fmt);
 }
 static void AtomicText(string path,string text){
  string temp=path+"."+Guid.NewGuid().ToString("N")+".tmp";
  try{
    File.WriteAllText(temp,text,new UTF8Encoding(false));
    if(File.Exists(path))File.Replace(temp,path,null);else File.Move(temp,path);
  }finally{if(File.Exists(temp))File.Delete(temp);}
 }
 static string ArchiveFolder(string type,Song song){
  string root=Path.Combine(Program.Home,"Backups",type);
  if(song!=null)root=Path.Combine(root,PortableKey(song.id,0).Replace('/','_').Replace('+','-'));
  return Directory.CreateDirectory(root).FullName;
 }
 static string ArchiveName(string folder,string ext){
  return Path.Combine(folder,DateTime.Now.ToString("yyyyMMdd-HHmmss-fffffff")+"-"+Guid.NewGuid().ToString("N").Substring(0,6)+ext);
 }
 static void Prune(string dir,int keep){
  foreach(var p in Directory.EnumerateFiles(dir).OrderByDescending(x=>x).Skip(keep))
   if(System.Text.RegularExpressions.Regex.IsMatch(Path.GetFileName(p),@"^\d{8}-\d{6}-\d{7}-[0-9a-f]{6}\."))try{File.Delete(p);}catch{}
 }
 static void BackupLyrics(Song song,string path){
  if(song==null)return;
  string dir=ArchiveFolder("Lyrics",song);
  foreach(string src in new[]{song.sub,path}.Where(f=>!String.IsNullOrEmpty(f)&&File.Exists(f)).Distinct(StringComparer.OrdinalIgnoreCase)){
   if(new FileInfo(src).Length>5242880)throw new InvalidDataException("기존 가사가 백업 한도를 초과했습니다. 다른 파일명을 선택하세요.");
   File.Copy(src,ArchiveName(dir,Path.GetExtension(src)));
  }
  Prune(dir,30);
 }
 static object ListVersions(string dir){
  return Directory.EnumerateFiles(dir).OrderByDescending(p=>p).Select(p=>new{
    name=Path.GetFileName(p),date=Path.GetFileName(p).Substring(0,Math.Min(15,Path.GetFileName(p).Length)),size=new FileInfo(p).Length
  }).ToArray();
 }
 static string ArchivePath(string dir,string name){
  if(String.IsNullOrEmpty(name)||Path.GetFileName(name)!=name||!System.Text.RegularExpressions.Regex.IsMatch(name,@"^\d{8}-\d{6}-\d{7}-[0-9a-f]{6}\.[a-zA-Z0-9]+$"))
   throw new InvalidDataException("백업 항목을 선택하세요.");
  return Path.Combine(dir,name);
 }
 static string[] Multi(string text){return text.Split(';').Select(s=>s.Trim()).Where(s=>s!="").ToArray();}
 static object ReadTag(Song song){
  if(!Taggable(song.format))throw new InvalidDataException("MP3, FLAC, M4A, WAV, OGG, OPUS 태그를 지원합니다.");
  using(var f=TagLib.File.Create(song.path)){
   var t=f.Tag;
   return new{title=t.Title??"",artist=String.Join("; ",t.Performers),album=t.Album??"",albumArtist=String.Join("; ",t.AlbumArtists),genre=String.Join("; ",t.Genres),number=t.Track};
  }
 }
 static void ChangeSong(Song song,Request28 q,byte[] picture,string restore){
  if(!Taggable(song.format))throw new InvalidDataException("지원하지 않는 형식");
  var before=new FileInfo(song.path);
  string stamp=before.LastWriteTimeUtc.Ticks+"-"+before.Length;
  if(stamp!=song.tags.stamp||before.IsReadOnly)throw new IOException("파일이 변경되었거나 읽기 전용입니다. 새로 고침 후 다시 시도하세요.");
  string dir=ArchiveFolder("Audio",song),ext=Path.GetExtension(song.path);
  string copy=Path.Combine(song.folder,".syncnote-"+Guid.NewGuid().ToString("N")+ext);
  try{
   File.Copy(restore??song.path,copy);
   if(restore==null){
    using(var file=TagLib.File.Create(copy)){
     if(!file.Writeable||file.PossiblyCorrupt)throw new IOException("파일 형식을 안전하게 수정할 수 없습니다.");
     var t=file.Tag;
     if(q.title!=null)t.Title=q.title;
     if(q.album!=null)t.Album=q.album;
     if(q.artist!=null)t.Performers=Multi(q.artist);
     if(q.albumArtist!=null)t.AlbumArtists=Multi(q.albumArtist);
     if(q.genre!=null)t.Genres=Multi(q.genre);
     if(q.number.HasValue)t.Track=checked((uint)q.number.Value);
     if(q.art){
      var front=new TagLib.Picture(new TagLib.ByteVector(picture)){Type=TagLib.PictureType.FrontCover,MimeType=picture[0]==137?"image/png":"image/jpeg",Description="Cover"};
      t.Pictures=new TagLib.IPicture[]{front}.Concat(t.Pictures.Where(p=>p.Type!=TagLib.PictureType.FrontCover&&p.Type!=TagLib.PictureType.Other)).ToArray();
     }
     file.Save();
    }
    using(var file=TagLib.File.Create(copy)){
     var t=file.Tag;
     if(file.PossiblyCorrupt||q.title!=null&&(t.Title??"")!=q.title||q.album!=null&&(t.Album??"")!=q.album||
      q.number.HasValue&&t.Track!=q.number.Value||q.artist!=null&&!Multi(q.artist).SequenceEqual(t.Performers)||
      q.albumArtist!=null&&!Multi(q.albumArtist).SequenceEqual(t.AlbumArtists)||q.genre!=null&&!Multi(q.genre).SequenceEqual(t.Genres)||
      q.art&&!t.Pictures.Any(p=>p.Data.Data.SequenceEqual(picture)))throw new InvalidDataException("저장값 검증 실패");
    }
   }else using(var file=TagLib.File.Create(copy)){if(file.PossiblyCorrupt)throw new InvalidDataException("백업 파일을 읽을 수 없습니다.");}
   File.SetLastWriteTimeUtc(copy,DateTime.UtcNow);
   before.Refresh();
   if(stamp!=before.LastWriteTimeUtc.Ticks+"-"+before.Length)throw new IOException("편집 중 파일이 바뀌었습니다.");
   string version=ArchiveName(dir,ext);
   File.Copy(song.path,version);
   File.Replace(copy,song.path,null);
   Prune(dir,3);
  }finally{if(File.Exists(copy))File.Delete(copy);}
 }
 object ChoosePicture28(Song t){
  if(Program.Testing)cover28=DemoCover28();
  else using(var d=new OpenFileDialog{Filter="표지 이미지|*.jpg;*.jpeg;*.png",RestoreDirectory=true}){
   if(d.ShowDialog(this)!=DialogResult.OK)return null;
   if(new FileInfo(d.FileName).Length>8000000)throw new IOException("8MB 이하의 JPG 또는 PNG를 선택하세요.");
   byte[] bytes=File.ReadAllBytes(d.FileName);
   using(var img=Image.FromStream(new MemoryStream(bytes))){
    if(img.Width>8192||img.Height>8192||!(bytes[0]==137||bytes[0]==255))throw new IOException("8192px 이하의 JPG 또는 PNG를 선택하세요.");
   }
   cover28=bytes;
  }
  return "data:image/"+(cover28[0]==137?"png":"jpeg")+";base64,"+Convert.ToBase64String(cover28);
 }
 object ExportPicture28(Song t){
  if(!t.cover)throw new InvalidOperationException("추출할 표지가 없습니다.");
  var bytes=t.Image();
  string ext=bytes[0]==137?"png":bytes[0]==82?"webp":bytes[0]==71?"gif":"jpg";
  if(Program.Testing){File.WriteAllBytes(Path.Combine(Program.Home,"export28."+ext),bytes);return bytes.Length;}
  using(var d=new SaveFileDialog{Filter="표지 이미지|*."+ext,FileName=Path.GetFileNameWithoutExtension(t.filename)+"-cover."+ext,OverwritePrompt=true,RestoreDirectory=true}){
   if(d.ShowDialog(this)!=DialogResult.OK)return null;
   if(!d.FileName.EndsWith("."+ext,StringComparison.OrdinalIgnoreCase))throw new IOException("이미지 확장자를 확인하세요.");
   File.WriteAllBytes(d.FileName,bytes);return bytes.Length;
  }
 }

 object Snapshot28(Request28 q){
  var dir=ArchiveFolder("Settings",null);
  if(q.op=="settingsHistory")return ListVersions(dir);
  if(q.op=="saveSettings"){
   string body=json.Serialize(new{library=library,prefs=q.content});
   string prev=Directory.EnumerateFiles(dir,"*.json").OrderByDescending(p=>p).FirstOrDefault();
   if(prev==null||File.ReadAllText(prev)!=body){AtomicText(ArchiveName(dir,".json"),body);Prune(dir,20);}
   return true;
  }
  var data=json.Deserialize<Settings28>(File.ReadAllText(ArchivePath(dir,q.name)));
  if(data==null||data.library==null||data.prefs==null)throw new InvalidDataException("백업 형식을 확인하세요.");
  json.DeserializeObject(data.prefs);
  string current=json.Serialize(new{library=library,prefs=q.content});
  AtomicText(ArchiveName(dir,".json"),current);
  AtomicText(db,json.Serialize(data.library));library=data.library;Prune(dir,20);return data.prefs;
 }
 class Settings28{public Sources library;public string prefs;}
 async void Manage(string raw){
  Request28 q=null;
  try{
   q=json.Deserialize<Request28>(raw);object result=null;
   bool refresh=false;
   Song song=null;if(q.key!=null)catalog.TryGetValue(q.key,out song);
   switch(q.op){
    case "package40":case "system40":case "report40":case "clear40":case "export40":case "integrate40":case "defaults40":case "rollback40":case "event40":result=await System40(q);break;
    case "saveSettings":case "settingsHistory":case "restoreSettings":result=Snapshot28(q);break;
    case "paths35":case "plan35":case "commit35":case "undo35":case "repair35":case "inspect35":case "cue35":case "fixture35":
      result=await LibraryTools35(q,song);break;
    case "export35":case "read35":case "install35":case "cancel35":case "packageTest35":
      result=await PackageTools35(q);break;
    case "screen34":result=Check34();break;
    case "devices34":result=Devices34().Select(x=>new{id=x.Key,name=x.Value}).ToArray();break;
    case "route34":result=OpenOutput34(q);break;
    case "buffers34":result=written34;break;
    case "output33":result=Output31.DefaultKey33();break;
    case "applyUpdate":ApplyRelease28();break;
    case "wasBegin":case "wasData":case "wasPlay":case "wasStop":case "wasProbe":case "wasClock":
     result=await Audio31(q);break;
    case "duplicateTest31":{
     if(!Program.Testing)throw new IOException();
     string path=Path.Combine(Program.Home,Guid.NewGuid().ToString("N")+".wav");
     File.Copy(song.path,path);
     try{
      var copy=new Song(path,new Sources(),new Dictionary<string,TagIndex>());
      result=Duplicates31(new[]{song,copy});
     }finally{File.Delete(path);}
     break;
    }
    case "duplicates31":{
     var tracks=catalog.Values.ToArray();result=await Task.Run(()=>Duplicates31(tracks));break;
    }
    case "separate":result=await Separate30(q.content);break;
    case "stopStems":StopStems();result=true;break;
    case "duration30":{
      string path=song.path;
      result=await Task.Run(()=>{using(var f=TagLib.File.Create(path))return (int)f.Properties.Duration.TotalMilliseconds;});break;
    }
    case "export30":result=SaveFormat30(q.name,q.content);break;
    case "report30":result=SaveReport30(q.content);break;
    case "updates":result=await CheckRelease28(false);break;
    case "download":result=await CheckRelease28(true);break;
    case "backupTest":if(!Program.Testing)throw new IOException();BackupLyrics(song,song.sub);break;
    case "draft":{
      if(song==null||String.IsNullOrEmpty(q.content)||Encoding.UTF8.GetByteCount(q.content)>5242880)throw new IOException("임시 가사를 보관할 수 없습니다.");
      string dir=ArchiveFolder("Lyrics",song);
      string previous=Directory.EnumerateFiles(dir,"*.lrc").OrderByDescending(p=>p).FirstOrDefault();
      if(previous==null||File.ReadAllText(previous)!=q.content){
       AtomicText(ArchiveName(dir,".lrc"),q.content);Prune(dir,30);
      }
      result=true;break;
    }
    case "versions":result=new{audio=ListVersions(ArchiveFolder("Audio",song)),lyrics=ListVersions(ArchiveFolder("Lyrics",song))};break;
    case "lyrics":result=Convert.ToBase64String(File.ReadAllBytes(ArchivePath(ArchiveFolder("Lyrics",song),q.name)));break;
    case "tag":cover28=null;result=ReadTag(song);break;
    case "picture":result=ChoosePicture28(song);break;
    case "export":result=ExportPicture28(song);break;
    case "write":case "undoTag":{
     if(scanning||writing28)throw new InvalidOperationException("보관함 작업이 끝나면 다시 시도하세요.");
     if(q.art&&cover28==null)throw new IOException("표지 이미지를 다시 선택하세요.");
     var items=q.ids.Distinct().Select(id=>catalog[id]).ToArray();
     if(items.Length==0||q.op=="undoTag"&&items.Length!=1)throw new IOException("대상 곡을 확인해 주세요.");
     var picture=cover28;var failed=new List<string>();var done=new List<string>();
     writing28=true;
     try{
      await Task.Run(delegate{
       foreach(var t in items)try{
        ChangeSong(t,q,picture,q.op=="undoTag"?ArchivePath(ArchiveFolder("Audio",t),q.name):null);
        done.Add(t.id);
       }catch(Exception ex){failed.Add(t.filename+" · "+ex.Message);}
      });
     }finally{writing28=false;}
     if(q.art&&done.Count>0){foreach(string id in done)library.covers.Remove(id);WriteDb();}
     result=new{done=done,failed=failed};refresh=done.Count>0;lastArt28=null;
     break;
    }
    default:throw new IOException("알 수 없는 작업입니다.");
   }
   if(IsDisposed)return;
   Send(new{type="manage28",token=q.token,result=result});
   if(refresh)Scan("tags");
  }catch(Exception ex){Log40(q!=null&&(q.op=="updates"||q.op=="download")?"update":"native");if(!IsDisposed&&q!=null)Send(new{type="manage28",token=q.token,error=ex.GetBaseException().Message});}
  finally{Pump40();}
 }
}

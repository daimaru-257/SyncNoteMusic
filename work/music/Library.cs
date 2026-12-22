using System;
using System.IO;
using System.Linq;
using System.Text;
using System.Drawing;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using System.Web.Script.Serialization;

internal class TagIndex {
 public int disc,year;public string[] performers;
 public double? gain31,peak31,albumGain31,albumPeak31;
 public string title,artist,album,albumArtist,stamp,genre;
 public string path35;public int missing35,trackCount35;
 public int number,artSize;
 public long artPos,added;
 public bool embedded;
}
internal class Song {
 public int disc,year;public string[] performers;
 public long size;
 public double? gain31,peak31,albumGain31,albumPeak31;
 static double? Finite31(double n){return double.IsNaN(n)||double.IsInfinity(n)?(double?)null:n;}
 public string portable,id,title,album,artist,folder,folderName,filename,format,lyric;
 public long date;
 public string albumArtist,revision,genre;
 public bool embedded,customCover;
 [ScriptIgnore] public TagIndex tags;
 public int missing35,trackCount35;
 public int number;
 public bool cover;
 [ScriptIgnore] public string path,art,sub;
 [ScriptIgnore] public long artPos;
 [ScriptIgnore] public int artSize;
 public void Text(string key,string value){
    if(String.IsNullOrWhiteSpace(value))return;
    value=value.Trim('\uFEFF','\0',' ','\r','\n').Replace('\0',' ');
    if(value.Length>350)value=value.Substring(0,350);
    switch(key.ToUpperInvariant()){
      case "TITLE":case "TIT2":case "©NAM":title=value;break;
      case "ARTIST":case "TPE1":case "©ART":artist=value;break;
      case "ALBUMARTIST":case "ALBUM ARTIST":case "TPE2":case "AART":albumArtist=value;break;
      case "ALBUM":case "TALB":case "©ALB":album=value;break;
      case "TRACKNUMBER":case "TRCK":int.TryParse(value.Split('/')[0],out number);break;
    }
 }
 public void SetCover(long pos,long size){
    if(size>16 && size<=16000000){artPos=pos;artSize=(int)size;cover=true;art=path;}
 }
 static int Big(BinaryReader b,int count=4,bool safe=false){
    int n=0;while(count-->0)n=checked(n*(safe?128:256)+b.ReadByte());return n;
 }
 static string Code(BinaryReader b){return Encoding.GetEncoding(28591).GetString(b.ReadBytes(4));}
 static string Decode(byte[] bytes,int enc){
    Encoding e=enc==1?((bytes.Length>1&&bytes[0]==254&&bytes[1]==255)?Encoding.BigEndianUnicode:Encoding.Unicode):enc==2?Encoding.BigEndianUnicode:enc==3?Encoding.UTF8:Encoding.GetEncoding(28591);
    return e.GetString(bytes);
 }
 void Mp3(BinaryReader b){
    var s=b.BaseStream;
    if(Encoding.ASCII.GetString(b.ReadBytes(3))!="ID3")return;
    int v=b.ReadByte();if(v!=3&&v!=4)return;
    b.ReadByte();int flags=b.ReadByte(),len=Big(b,4,true);
    long end=Math.Min(s.Length,10L+len);
    if((flags&64)!=0){int ext=Big(b,4,v==4);s.Position=10L+ext+(v==4?0:4);}
    while(s.Position+10<=end){
        string tag=Code(b);int n=Big(b,4,v==4);b.ReadUInt16();
        long next=s.Position+n;if(n<1||next>end)break;
        if(tag=="SYLT"||tag=="USLT")embedded=true;
        if(tag=="APIC"&&n>8&&n<16000000){
            int enc=b.ReadByte();
            while(s.Position<next&&b.ReadByte()!=0){}
            int type=b.ReadByte();
            if(enc==1||enc==2){while(s.Position+1<next&&b.ReadUInt16()!=0){}}
            else while(s.Position<next&&b.ReadByte()!=0){}
            if(type==3||!cover)SetCover(s.Position,next-s.Position);
        }else if((tag=="TIT2"||tag=="TPE1"||tag=="TPE2"||tag=="TALB"||tag=="TRCK")&&n<64000){
            int enc=b.ReadByte();Text(tag,Decode(b.ReadBytes(n-1),enc));
        }
        s.Position=next;
    }
 }
 void Flac(BinaryReader b){
    if(Code(b)!="fLaC")return;
    var s=b.BaseStream;bool last=false;
    while(!last&&s.Position+4<=s.Length){
        int type=b.ReadByte();last=(type&128)!=0;type&=127;
        int size=Big(b,3);long next=s.Position+size;if(next>s.Length)break;
        if(type==4){
            long vendor=b.ReadUInt32();s.Position+=vendor;
            uint n=b.ReadUInt32();
            for(int j=0;j<n&&s.Position+4<=next;j++){
                long l=b.ReadUInt32();if(l>next-s.Position)break;
                if(l>64000){s.Position+=l;continue;}
                string data=Encoding.UTF8.GetString(b.ReadBytes((int)l));int split=data.IndexOf('=');
                if(split>0)Text(data.Substring(0,split),data.Substring(split+1));
            }
        }else if(type==6){
            int role=Big(b);int mime=Big(b);s.Position+=mime;int desc=Big(b);s.Position+=desc+16L;
            int count=Big(b);if((role==3||!cover)&&count<=next-s.Position)SetCover(s.Position,count);
        }
        s.Position=next;
    }
 }
 void Atoms(BinaryReader b,long end,int depth,string parent){
    var s=b.BaseStream;
    while(s.Position+8<=end&&depth<9){
        long begin=s.Position,n=Big(b);string tag=Code(b);
        if(n==1)n=((long)Big(b)<<32)+Big(b);
        if(n<8||n>end-begin)return;
        long next=begin+n;
        if(tag=="data"&&n>=16){
            s.Position+=8;
            if(parent=="covr")SetCover(s.Position,next-s.Position);
            else if(parent=="trkn"&&next-s.Position>=4){s.Position+=2;number=Big(b,2);}
            else if(next-s.Position<64000)Text(parent,Encoding.UTF8.GetString(b.ReadBytes((int)(next-s.Position))));
        }else if(tag=="moov"||tag=="udta"||tag=="meta"||tag=="ilst"||parent=="ilst"){
            if(tag=="meta")s.Position+=4;
            Atoms(b,next,depth+1,tag);
        }
        s.Position=next;
    }
 }
 public static string Key(string file){return Convert.ToBase64String(Encoding.UTF8.GetBytes(file.ToUpperInvariant())).TrimEnd('=').Replace('+','-').Replace('/','_');}
 public Song(string file,Sources sources,Dictionary<string,TagIndex> cache){
    var bindings=sources.bindings;
    path=file;id=sources.Id35(file);folder=Path.GetDirectoryName(file);folderName=new DirectoryInfo(folder).Name;filename=Path.GetFileName(file);
    title=Path.GetFileNameWithoutExtension(path);format=Path.GetExtension(path).Substring(1).ToLowerInvariant();album=folderName;artist="알 수 없는 아티스트";
    var info=new FileInfo(file);size=info.Length;
    portable=PlayerWindow.PortableKey(filename,info.Length);
    string stamp=info.LastWriteTimeUtc.Ticks+"-"+info.Length;
    TagIndex old;
    cache.TryGetValue(id,out old);
    date=old!=null&&old.added>0?old.added:DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
    if(old!=null&&old.stamp==stamp&&old.performers!=null&&old.path35==file){
        missing35=old.missing35;trackCount35=old.trackCount35;
        disc=old.disc;year=old.year;performers=old.performers;
        gain31=old.gain31;peak31=old.peak31;albumGain31=old.albumGain31;albumPeak31=old.albumPeak31;
        genre=old.genre;title=old.title;artist=old.artist;album=old.album;albumArtist=old.albumArtist;number=old.number;embedded=old.embedded;
        if(old.artPos>=0&&old.artSize>0&&old.artPos<=info.Length-old.artSize)SetCover(old.artPos,old.artSize);
    }else{
    try{
        using(var b=new BinaryReader(Open(path))){
            if(format=="mp3")Mp3(b);else if(format=="flac")Flac(b);else if(format=="m4a"||format=="mp4")Atoms(b,b.BaseStream.Length,0,"");
        }
    }catch(Exception){}
    }
    if(old==null||old.stamp!=stamp||old.performers==null||old.path35!=file){
      missing35=15;
      try{
        if(PlayerWindow.Taggable(format))using(var f=TagLib.File.Create(path,TagLib.ReadStyle.None)){
            var m=f.Tag;
            missing35=(String.IsNullOrWhiteSpace(m.Title)?1:0)|(String.IsNullOrWhiteSpace(m.FirstPerformer)?2:0)|(String.IsNullOrWhiteSpace(m.Album)?4:0)|(m.Track==0?8:0);
            trackCount35=(int)m.TrackCount;
            if(!String.IsNullOrWhiteSpace(m.Title))title=m.Title;
            if(!String.IsNullOrWhiteSpace(m.FirstPerformer))artist=m.JoinedPerformers;
            if(!String.IsNullOrWhiteSpace(m.Album))album=m.Album;
            if(!String.IsNullOrWhiteSpace(m.FirstAlbumArtist))albumArtist=m.FirstAlbumArtist;
            genre=m.JoinedGenres;number=(int)m.Track;
            disc=(int)m.Disc;year=(int)m.Year;performers=m.Performers;
            gain31=Finite31(m.ReplayGainTrackGain);peak31=Finite31(m.ReplayGainTrackPeak);
            albumGain31=Finite31(m.ReplayGainAlbumGain);albumPeak31=Finite31(m.ReplayGainAlbumPeak);
            if(!cover&&m.Pictures.Length>0&&m.Pictures[0].Data.Count<=16000000){art=path;artSize=-1;cover=true;}
        }
      }catch{}
    }else if(old.artSize==-1){art=path;artSize=-1;cover=true;}
    if(String.IsNullOrWhiteSpace(albumArtist))albumArtist=artist;
    if(performers==null||performers.Length==0)performers=new[]{artist};
    tags=new TagIndex{path35=path,missing35=missing35,trackCount35=trackCount35,disc=disc,year=year,performers=performers,gain31=gain31,peak31=peak31,albumGain31=albumGain31,albumPeak31=albumPeak31,genre=genre,title=title,artist=artist,album=album,albumArtist=albumArtist,number=number,artSize=artSize,artPos=artPos,added=date,stamp=stamp,embedded=embedded};
    string chosen;
    if(sources.covers.TryGetValue(id,out chosen)&&File.Exists(chosen)){
        art=chosen;cover=customCover=true;artSize=0;artPos=0;
    }
    if(!cover)foreach(string a in new[]{"cover.jpg","folder.jpg","cover.png","folder.png","front.jpg","cover.webp"}){
        string p=Path.Combine(folder,a);if(File.Exists(p)){art=p;cover=true;break;}
    }
    string custom;
    if(bindings.TryGetValue(id,out custom)&&File.Exists(custom))sub=custom;
    else foreach(string ext in new[]{".lrc",".srt",".vtt",".ttml",".ass",".yrc"}){string p=Path.ChangeExtension(file,ext);if(File.Exists(p)){sub=p;break;}}
    lyric=Path.GetFileName(sub);
    revision=stamp+"-"+(sub==null?"":File.GetLastWriteTimeUtc(sub).Ticks+"-"+lyric);
 }
 public static FileStream Open(string path){return new FileStream(path,FileMode.Open,FileAccess.Read,FileShare.ReadWrite|FileShare.Delete);}
 public byte[] Image(){
    if(artSize==-1)using(var f=TagLib.File.Create(path,TagLib.ReadStyle.None)){return f.Tag.Pictures[0].Data.Data;}
    using(var stream=Open(art)){
        int count=artSize>0?artSize:(int)Math.Min(stream.Length,16000000);
        stream.Position=artPos;
        return new BinaryReader(stream).ReadBytes(count);
    }
 }
}
internal class Sources{
 public Dictionary<string,string> identity35=new Dictionary<string,string>();
 public string base35;
 [ScriptIgnore] public HashSet<string> assigned35;
 public string Id35(string file){
  string key=Song.Key(file),id;
  if(identity35.TryGetValue(key,out id))return id;
  if(assigned35==null)assigned35=new HashSet<string>(identity35.Values);
  while(assigned35.Contains(key))key="new_"+key;
  return key;
 }
 public List<string> roots=new List<string>();
 public List<string> files=new List<string>();
 public Dictionary<string,string> covers=new Dictionary<string,string>();
 public Dictionary<string,string> bindings=new Dictionary<string,string>();
}
internal sealed partial class PlayerWindow{
 static readonly JavaScriptSerializer json=new JavaScriptSerializer{MaxJsonLength=Int32.MaxValue};
 Dictionary<string,Song> catalog=new Dictionary<string,Song>();
 Sources library=new Sources();
 static string db{get{return Path.Combine(Program.Home,"library.json");}}
 static readonly string[] audioExtensions=Shell40.Audio;
 bool scanning=false;
 FormWindowState oldState;
 bool full=false;
 void WriteDb(){
    try{
      string copy=db+"."+Guid.NewGuid().ToString("N")+".tmp";
      File.WriteAllText(copy,json.Serialize(library),new UTF8Encoding(false));
      if(File.Exists(db))File.Replace(copy,db,null);else File.Move(copy,db);
    }catch{Notify("보관함 경로를 저장하지 못했습니다.");}
 }
 void Send(object value){if(!IsDisposed&&view.CoreWebView2!=null)view.CoreWebView2.PostWebMessageAsJson(json.Serialize(value));}
 void Notify(string msg){Send(new{type="notice",message=msg});}
 static IEnumerable<string> Under(string root){
    var pending=new Stack<string>();pending.Push(root);
    while(pending.Count>0){
        string top=pending.Pop();
        string[] files;
        try{files=Directory.GetFiles(top);}catch{continue;}
        foreach(string p in files)if(audioExtensions.Contains(Path.GetExtension(p).ToLowerInvariant()))yield return p;
        try{foreach(string d in Directory.GetDirectories(top))if((File.GetAttributes(d)&FileAttributes.ReparsePoint)==0)pending.Push(d);}catch{}
    }
 }
 async void Scan(string selected){
    if(writing28||scanning){Notify("보관함을 읽고 있습니다.");return;}
    scanning=true;
    Send(new{type="scanning"});
    try{
      var snapshot=json.Deserialize<Sources>(json.Serialize(library));
      var next=await Task.Run(delegate{
          return Catalog40.Load(snapshot,Under,SaveIndex35,Program.Home,Program.Testing);
      });
      if(IsDisposed)return;
      catalog=next;
      Song[] last;
      if(catalog.Count>4000){
       var tracks=catalog.Values.ToArray();int i=0;
       for(;i+2000<tracks.Length;i+=2000){
        if(IsDisposed)return;
        var chunk=new Song[2000];Array.Copy(tracks,i,chunk,0,chunk.Length);
        Send(new{type="chunk35",first=i==0,items=chunk});
        await Task.Yield();
       }
       last=tracks.Skip(i).ToArray();
      }else last=catalog.Values.ToArray();
      Send(new{type="catalog",action40=action40,ids40=ids40,chunks=catalog.Count>4000,songs=last,roots=library.roots,files=library.files.Count,selected=selected,missing=library.roots.Count(x=>!Directory.Exists(x))});
    }catch(Exception ex){Log40("scan");Notify("보관함 읽기 실패  "+ex.Message);}
    finally{scanning=false;action40=null;ids40=null;Pump40();}
 }
 void AddPaths(IEnumerable<string> paths){
    if(scanning){Notify("스캔이 끝난 뒤 다시 시도하세요.");return;}
    string first=null,lyrics=null;
    int songs=0;bool changed=false;
    foreach(string p in paths){
        if(Directory.Exists(p)){
            if(!library.roots.Contains(p,StringComparer.OrdinalIgnoreCase))library.roots.Add(p);
            changed=true;
        }else if(File.Exists(p)){
            string ext=Path.GetExtension(p).ToLowerInvariant();
            if(audioExtensions.Contains(ext)){
                if(!library.files.Contains(p,StringComparer.OrdinalIgnoreCase))library.files.Add(p);
                if(first==null)first=library.Id35(p);
                changed=true;songs++;
            }else if(new[]{".lrc",".vtt",".ttml",".ass",".yrc",".srt",".txt"}.Contains(ext))lyrics=p;
        }
    }
    if(songs==1&&lyrics!=null)library.bindings[first]=lyrics;
    if(changed){
       WriteDb();
       if(Program.Testing){
          library=json.Deserialize<Sources>(File.ReadAllText(db));
          Console.WriteLine("Folder configuration round-trip: "+library.roots.Count);
       }
       Scan(first??"added");
    }
    else Notify("지원하는 음악 파일이나 폴더를 선택해 주세요.");
 }
 void Choose(bool folder){
    if(folder){
        using(var d=new FolderBrowserDialog{Description="보관함에 추가할 음악 폴더를 선택하세요. 하위 폴더도 함께 읽습니다.",ShowNewFolderButton=false}){
            if(d.ShowDialog(this)==DialogResult.OK)AddPaths(new[]{d.SelectedPath});
        }
    }else{
        using(var d=new OpenFileDialog{Title="보관함에 음원 추가",Multiselect=true,RestoreDirectory=true,Filter="음원 파일|*.mp3;*.wav;*.flac;*.m4a;*.ogg;*.opus;*.aac;*.webm;*.weba;*.mp4"}){
            if(d.ShowDialog(this)==DialogResult.OK)AddPaths(d.FileNames);
        }
    }
 }
 bool Commands(string msg,CoreWebView2WebMessageReceivedEventArgs e){
    if(msg=="init"){
        if(Program.Testing){Send(new{type="test"});return true;}
        try{if(File.Exists(db))library=json.Deserialize<Sources>(File.ReadAllText(db))??new Sources();}catch{Notify("보관함 설정을 열지 못했습니다.");}
        Rebase35();
        primed40=true;var first=Session40.args??new string[0];Session40.args=new string[0];
        try{Open40(first,true);}catch{Log40("native");Scan(null);}return true;
    }
    if(msg=="fullscreen"){
        if(!full){oldState=WindowState;WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.None;WindowState=FormWindowState.Maximized;}
        else{WindowState=FormWindowState.Normal;FormBorderStyle=FormBorderStyle.Sizable;WindowState=oldState;}
        full=!full;Send(new{type="full",full=full});return true;
    }
    if(msg=="files"||msg=="folder"){BeginInvoke(new Action(delegate{Choose(msg=="folder");}));return true;}
    if(msg=="drop"){
        try{AddPaths(e.AdditionalObjects.OfType<CoreWebView2File>().Select(x=>x.Path).ToArray());}catch{Notify("파일 또는 폴더 추가 버튼을 이용하세요.");}
        return true;
    }
    if(msg.StartsWith("cover:")||msg.StartsWith("uncover:")){
        if(scanning)return true;
        var ids=msg.Substring(msg.IndexOf(':')+1).Split(',').Where(k=>catalog.ContainsKey(k)).ToArray();
        if(ids.Length==0)return true;
        if(msg.StartsWith("cover:")){
          using(var picker=new OpenFileDialog{Title="보관함 표지 선택",Filter="표지 이미지|*.jpg;*.jpeg;*.png;*.webp",RestoreDirectory=true}){
            if(picker.ShowDialog(this)!=DialogResult.OK)return true;
            if(new FileInfo(picker.FileName).Length>16000000){Notify("16MB 이하 이미지를 선택해 주세요.");return true;}
            foreach(var id in ids)library.covers[id]=picker.FileName;
          }
        }else foreach(var id in ids)library.covers.Remove(id);
        WriteDb();Scan("art");return true;
    }
    if(msg=="refresh"){Scan("refresh");return true;}
    if(msg.StartsWith("remove:")){
        if(scanning)return true;
        int i;if(int.TryParse(msg.Substring(7),out i)){
            if(i==-1)library.files.Clear();else if(i>=0&&i<library.roots.Count)library.roots.RemoveAt(i);
            WriteDb();Scan("refresh");
        }
        return true;
    }
    return false;
 }
 CoreWebView2WebResourceResponse Response(CoreWebView2Environment env,string url){
    try{
        var uri=new Uri(url);
        if(Program.Testing&&uri.AbsolutePath=="/test-vocal.mp3")
            return env.CreateWebResourceResponse(Song.Open(Path.Combine(Program.Home,"vocal-test.mp3")),200,"OK","Content-Type: audio/mpeg");string[] parts=uri.AbsolutePath.Split('/');
        Song song;
        if(uri.Host=="syncnote.invalid"&&parts.Length==3&&catalog.TryGetValue(parts[2],out song)){
            string h="Cache-Control: no-store\r\nContent-Type: ";
            if(parts[1]=="art"&&song.cover){
                byte[] img=song.Image();
                string mime=img[0]==137?"png":img[0]==82?"webp":"jpeg";
                return env.CreateWebResourceResponse(new MemoryStream(img,false),200,"OK",h+"image/"+mime);
            }
            if(parts[1]=="sub"&&song.sub!=null&&new FileInfo(song.sub).Length<=5242880)
                return env.CreateWebResourceResponse(Song.Open(song.sub),200,"OK",h+"application/octet-stream");
            if(parts[1]=="music"){
                string kind=song.format=="mp3"?"mpeg":song.format=="m4a"?"mp4":song.format=="opus"?"ogg":song.format;
                return env.CreateWebResourceResponse(Song.Open(song.path),200,"OK",h+"audio/"+kind);
            }
        }
    }catch{}
    return env.CreateWebResourceResponse(null,404,"Not Found","");
 }
}

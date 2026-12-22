using System;
using System.IO;
using System.Text;
using System.Linq;
using System.Text.RegularExpressions;
using System.Collections.Generic;
using System.Web.Script.Serialization;
using System.Security.Cryptography;
using System.Windows.Forms;
using System.Threading.Tasks;

internal sealed partial class PlayerWindow{
 static readonly StringComparer paths35=StringComparer.OrdinalIgnoreCase;
 static string MissingFile35{get{return Path.Combine(Program.Home,"missing35.json");}}
 static string Journal35{get{return Path.Combine(Program.Home,"moves35.json");}}
 class Known35{public string path,id;public long bytes;}
 class Move35{
  public string from,to,key,hash;
  public long size,ticks;
  public Move35(){}
  public Move35(string source,string dest,string id){
   from=source;to=dest;key=id;
   var f=new FileInfo(source);size=f.Length;ticks=f.LastWriteTimeUtc.Ticks;
  }
 }
 class Plan35{
  public string kind,token=Guid.NewGuid().ToString("N"),target;
  public List<Move35> moves=new List<Move35>();
  public List<string> skipped=new List<string>();
 }
 Plan35 pending35;
 static string Folder35(string p){return Path.GetFullPath(p).TrimEnd('\\')+"\\";}
 static bool Below35(string path,string root){return path.StartsWith(Folder35(root),StringComparison.OrdinalIgnoreCase);}
 static string ReplaceRoot35(string path,string root,string dest){
  if(paths35.Equals(path.TrimEnd('\\'),root.TrimEnd('\\')))return dest;
  return Below35(path,root)?Path.Combine(dest,path.Substring(Folder35(root).Length)):path;
 }
 static string DecodeKey35(string id){
  try{string b=id.Replace('-','+').Replace('_','/');return Encoding.UTF8.GetString(Convert.FromBase64String(b.PadRight((b.Length+3)/4*4,'=')));}catch{return "";}
 }
 static List<Known35> Missing35(){
  if(!File.Exists(MissingFile35))return new List<Known35>();
  return json.Deserialize<List<Known35>>(File.ReadAllText(MissingFile35))??new List<Known35>();
 }
 static void SaveIndex35(Sources sources,Dictionary<string,Song> map,Dictionary<string,TagIndex> cache){
  var prior=Missing35().ToDictionary(t=>t.id);
  var files=new HashSet<string>(sources.files,paths35);
  foreach(var entry in cache){
   if(map.ContainsKey(entry.Key)||entry.Value==null)continue;
   string path=entry.Value.path35??DecodeKey35(entry.Key);long bytes;
   if(String.IsNullOrEmpty(path)||String.IsNullOrEmpty(entry.Value.stamp)||!long.TryParse(entry.Value.stamp.Split('-').Last(),out bytes))continue;
   if(!File.Exists(path)&&(files.Contains(path)||sources.roots.Any(root=>Below35(path,root))))
    prior[entry.Key]=new Known35{path=path,id=entry.Key,bytes=bytes};
  }
  var keep=prior.Values.Where(t=>!map.ContainsKey(t.id)&&(files.Contains(t.path)||sources.roots.Any(root=>Below35(t.path,root)))).ToArray();
  if(keep.Length!=0||File.Exists(MissingFile35))AtomicText(MissingFile35,json.Serialize(keep));
 }
 static void RebaseSources35(Sources src,string root,string dest,IEnumerable<Known35> known){
  Func<string,string> map=p=>ReplaceRoot35(p,root,dest);
  src.files=src.files.Select(map).ToList();src.roots=src.roots.Select(map).ToList();
  foreach(var dict in new[]{src.bindings,src.covers})foreach(var key in dict.Keys.ToList())dict[key]=map(dict[key]);
  foreach(var t in known)if(Below35(t.path,root)){
    src.identity35.Remove(Song.Key(t.path));src.identity35[Song.Key(map(t.path))]=t.id;
  }
  src.assigned35=null;
 }
 void Rebase35(){
  if(!Program.Portable35)return;
  string here=Program.Base35;
  if(!String.IsNullOrEmpty(library.base35)&&!paths35.Equals(library.base35,here)){
   var index=Path.Combine(Program.Home,"tags-v31.json");
   if(File.Exists(index)){
    var old=json.Deserialize<Dictionary<string,TagIndex>>(File.ReadAllText(index));
    RebaseSources35(library,library.base35,here,old.Where(k=>k.Value.path35!=null).Select(k=>new Known35{id=k.Key,path=k.Value.path35}));
   }
  }
  library.base35=here;WriteDb();
 }
 static string Safe35(string value){
  string name=new string((value??"").Select(c=>Path.GetInvalidFileNameChars().Contains(c)?'_':c).ToArray()).Trim().TrimEnd('.',' ');
  if(name.Length>90)name=name.Substring(0,90).TrimEnd('.',' ');
  if(name.Length==0)name="기타";
  if(Regex.IsMatch(name,@"^(CON|PRN|AUX|NUL|COM\d|LPT\d)(\.|$)",RegexOptions.IgnoreCase))name="_"+name;
  return name;
 }
 static string Digest35(string file){
  using(var stream=File.OpenRead(file))using(var h=SHA256.Create())return Convert.ToBase64String(h.ComputeHash(stream));
 }
 static bool Ordinary35(string path){
  for(var d=new DirectoryInfo(Path.GetDirectoryName(path));d!=null;d=d.Parent)
   if(d.Exists&&(d.Attributes&FileAttributes.ReparsePoint)!=0)return false;
  return !File.Exists(path)||(File.GetAttributes(path)&FileAttributes.ReparsePoint)==0;
 }
 static Plan35 Organize35(IEnumerable<Song> songs,string root,bool namesOnly){
  var plan=new Plan35{kind="move",target=root};
  var used=new HashSet<string>(paths35);
  var cueFolders=new Dictionary<string,bool>(paths35);
  foreach(var t in songs){
   try{
    string dir=namesOnly?t.folder:Path.Combine(root,Safe35(t.albumArtist),Safe35(t.album));
    string stem=(t.disc>1?t.disc+"-":"")+(t.number>0?t.number.ToString("D2")+" ":"")+Safe35(t.title);
    string dest=Path.Combine(dir,stem+"."+t.format);
    if(paths35.Equals(dest,t.path)){plan.skipped.Add(t.filename+" · 이미 정리됨");continue;}
    if(!cueFolders.ContainsKey(t.folder))cueFolders[t.folder]=Directory.EnumerateFiles(t.folder,"*.cue").Any();
    if(cueFolders[t.folder])throw new IOException("CUE가 있는 폴더는 제외합니다.");
    if(!paths35.Equals(Path.GetPathRoot(dest),Path.GetPathRoot(t.path)))throw new IOException("같은 드라이브를 선택하세요.");
    var group=new List<Move35>{new Move35(t.path,dest,t.id)};
    foreach(string ext in new[]{".lrc",".srt",".vtt",".txt",".ttml",".ass",".yrc"}){
     string src=Path.ChangeExtension(t.path,ext),outPath=Path.ChangeExtension(dest,ext);
     if(File.Exists(outPath))throw new IOException("대상에 같은 이름의 가사 파일이 있습니다.");
     if(File.Exists(src)&&(!paths35.Equals(ext,".txt")||paths35.Equals(src,t.sub))){
      if(audioExtensions.Any(a=>!paths35.Equals(a,"."+t.format)&&File.Exists(Path.ChangeExtension(t.path,a))))throw new IOException("다른 음원과 가사 이름이 같습니다.");
      group.Add(new Move35(src,outPath,null));
     }
    }
    if(group.Any(r=>r.to.Length>245||used.Contains(r.to)||File.Exists(r.to)||Directory.Exists(r.to)||!Ordinary35(r.to)||!Ordinary35(r.from)))
     throw new IOException("이름 충돌, 긴 경로 또는 연결 폴더");
    foreach(var r in group){used.Add(r.to);plan.moves.Add(r);}
   }catch(Exception e){plan.skipped.Add(t.filename+" · "+e.Message);}
  }
  return plan;
 }
 static Plan35 Repair35(List<Known35> missing,string dest){
  var plan=new Plan35{kind="repair",target=dest};
  Func<string,long,string> signature=(path,n)=>Path.GetFileName(path)+"|"+n;
  var incoming=new Dictionary<string,List<string>>(paths35);
  foreach(var file in Under(dest)){
   try{
    string key=signature(file,new FileInfo(file).Length);
    if(!incoming.ContainsKey(key))incoming[key]=new List<string>();incoming[key].Add(file);
   }catch{}
  }
  foreach(var g in missing.GroupBy(t=>signature(t.path,t.bytes),paths35)){
   List<string> hit;
   if(g.Count()!=1||!incoming.TryGetValue(g.Key,out hit)||hit.Count!=1){plan.skipped.Add(g.First().path+" · 일치 파일 없음 또는 중복");continue;}
   var t=g.First();var f=new FileInfo(hit[0]);
   plan.moves.Add(new Move35{from=t.path,to=f.FullName,key=t.id,size=f.Length,ticks=f.LastWriteTimeUtc.Ticks});
  }
  return plan;
 }
 static void Remap35(Sources src,Plan35 plan){
  var paths=plan.moves.ToDictionary(m=>m.from,m=>m.to,paths35);
  src.files=src.files.Select(p=>paths.ContainsKey(p)?paths[p]:p).Distinct(paths35).ToList();
  var files=new HashSet<string>(src.files,paths35);
  foreach(var m in plan.moves.Where(x=>x.key!=null)){
   string next=Song.Key(m.to);
   src.identity35.Remove(Song.Key(m.from));
   if(next!=m.key)src.identity35[next]=m.key;
   if(!src.roots.Any(root=>Below35(m.to,root))&&files.Add(m.to))src.files.Add(m.to);
   string binding;
   if(src.bindings.TryGetValue(m.key,out binding)){
    if(paths.ContainsKey(binding))src.bindings[m.key]=paths[binding];
    else if(!File.Exists(binding)&&paths35.Equals(Path.GetDirectoryName(binding),Path.GetDirectoryName(m.from))){
     string found=Path.Combine(Path.GetDirectoryName(m.to),Path.GetFileName(binding));
     if(File.Exists(found))src.bindings[m.key]=found;
    }
   }
  }
  src.assigned35=null;
 }
 static Plan35 Reverse35(Plan35 last){
  var plan=new Plan35{kind="undo"};
  foreach(var m in last.moves){
   if(!File.Exists(m.to)&&File.Exists(m.from))continue;
   if(!File.Exists(m.to)||File.Exists(m.from))throw new IOException("파일이 없거나 원래 위치에 같은 파일이 있습니다.");
   plan.moves.Add(new Move35(m.to,m.from,m.key){hash=m.hash});
  }
  return plan;
 }
 static void ApplyFiles35(Plan35 plan,string journal,Action commit){
  bool repair=plan.kind=="repair";
  if(plan.moves.Count==0)throw new IOException("적용할 항목이 없습니다.");
  foreach(var m in plan.moves){
   var f=new FileInfo(repair?m.to:m.from);
   if(!f.Exists||f.Length!=m.size||f.LastWriteTimeUtc.Ticks!=m.ticks||File.Exists(repair?m.from:m.to)||Directory.Exists(m.to)||!Ordinary35(m.to)||!Ordinary35(m.from))
    throw new IOException("미리보기 이후 경로 또는 파일이 바뀌었습니다. 다시 확인하세요.");
   if(!repair){
    string hash=Digest35(m.from);if(m.hash!=null&&m.hash!=hash)throw new IOException("정리 후 변경된 파일입니다. "+m.from);m.hash=hash;
   }
  }
  var done=new Stack<Move35>();string previous=File.Exists(journal)?File.ReadAllText(journal):null;
  if(plan.kind=="move")AtomicText(journal,json.Serialize(plan));
  try{
   if(!repair)foreach(var m in plan.moves){
    Directory.CreateDirectory(Path.GetDirectoryName(m.to));File.Move(m.from,m.to);done.Push(m);
   }
   commit();
  }catch{
   bool complete=true;
   foreach(var m in done)try{File.Move(m.to,m.from);}catch{complete=false;}
   if(!complete)throw new IOException("일부 이동을 복원하지 못했습니다. 이동 기록을 확인하세요. "+journal);
   if(plan.kind=="move"&&previous!=null)AtomicText(journal,previous);
   throw;
  }
  if(plan.kind=="undo")try{File.Delete(journal);}catch{}
 }

 static object Quality35(Song t){
  using(var f=TagLib.File.Create(t.path)){
   var p=f.Properties;
   return new{rate=p.AudioSampleRate,depth=p.BitsPerSample,bitrate=p.AudioBitrate,channels=p.AudioChannels,ms=p.Duration.TotalMilliseconds,bytes=t.size};
  }
 }
 string Pick35(string prompt){
  using(var d=new FolderBrowserDialog{Description=prompt})return d.ShowDialog(this)==DialogResult.OK?d.SelectedPath:null;
 }
 object ReadCue35(){
  using(var d=new OpenFileDialog{Filter="CUE 시트|*.cue",RestoreDirectory=true}){
   if(d.ShowDialog(this)!=DialogResult.OK)return null;
   if(new FileInfo(d.FileName).Length>2097152)throw new IOException("2MB 이하의 CUE를 선택하세요.");
   string text;
   try{text=File.ReadAllText(d.FileName,new UTF8Encoding(false,true));}catch(DecoderFallbackException){text=File.ReadAllText(d.FileName,Encoding.GetEncoding(949));}
   string dir=Path.GetDirectoryName(d.FileName);
   return new{text=text,files=catalog.Values.Where(t=>paths35.Equals(t.folder,dir)).Select(t=>new{t.id,t.filename}).ToArray()};
  }
 }
 async Task<object> LibraryTools35(Request28 q,Song song){
  if(q.op=="paths35")return new{portable=Program.Portable35,missing=Missing35().Count,undo=File.Exists(Journal35)};
  if(q.op=="inspect35"){if(song==null)throw new IOException("개인 보관함에서 곡을 선택하세요.");return await Task.Run(()=>Quality35(song));}
  if(q.op=="cue35")return ReadCue35();
  if(q.op=="fixture35"){if(!Program.Testing)throw new IOException();return await Task.Run(()=>Fixture35(song));}
  if(scanning||writing28)throw new IOException("현재 보관함 작업이 끝날 때까지 기다려 주세요.");
  writing28=true;
  try{
   if(q.op=="commit35"){
    Plan35 plan=pending35;pending35=null;
    if(plan==null||plan.token!=q.key)throw new IOException("다시 미리보기를 열어 주세요.");
    var copy=json.Deserialize<Sources>(json.Serialize(library));
    Remap35(copy,plan);
    await Task.Run(()=>ApplyFiles35(plan,Journal35,()=>AtomicText(db,json.Serialize(copy))));
    library=copy;return plan.moves.Count;
   }
   pending35=null;
   if(q.op=="plan35"){
    var selected=q.ids.Distinct().Select(k=>catalog[k]).ToArray();
    bool names=q.name=="names";string dest=names?"":Pick35("같은 드라이브에서 정리할 상위 폴더를 선택하세요.");
    if(dest==null)return null;
    pending35=await Task.Run(()=>Organize35(selected,dest,names));
   }else if(q.op=="repair35"){
    string dest=Pick35("이동한 음원이 있는 폴더를 선택하세요.");if(dest==null)return null;
    var missing=Missing35();
    pending35=await Task.Run(()=>Repair35(missing,dest));
   }else if(q.op=="undo35"){
    if(!File.Exists(Journal35))throw new IOException("이동 기록이 없습니다.");
    pending35=Reverse35(json.Deserialize<Plan35>(File.ReadAllText(Journal35)));
   }
   return pending35;
  }finally{writing28=false;}
 }
 static object Fixture35(Song song){
  string dir=Directory.CreateDirectory(Path.Combine(Program.Home,"Files35-"+Guid.NewGuid().ToString("N"))).FullName;
  string file=Path.Combine(dir,"song.wav"),sub=Path.ChangeExtension(file,".lrc");
  File.Copy(song.path,file);File.WriteAllText(sub,"[00:00.50]hello");
  var s=new Sources();s.files.Add(file);
  var t=new Song(file,s,new Dictionary<string,TagIndex>());t.title="테스트 / 곡";t.number=1;
  string dest=Path.Combine(dir,"sorted"),journal=Path.Combine(dir,"undo.json");
  var plan=Organize35(new[]{t},dest,false);
  if(plan.moves.Count!=2)throw new IOException("Plan failed");
  bool rollback=false;
  try{ApplyFiles35(plan,journal,()=>{throw new IOException("simulated");});}catch{rollback=File.Exists(file)&&File.Exists(sub);}
  ApplyFiles35(plan,journal,()=>Remap35(s,plan));
  string target=plan.moves[0].to;
  bool moved=s.Id35(target)==t.id&&File.Exists(target)&&File.Exists(plan.moves[1].to)&&!File.Exists(file);
  var reverse=Reverse35(plan);ApplyFiles35(reverse,journal,()=>Remap35(s,reverse));
  bool undo=File.Exists(file)&&File.Exists(sub)&&s.Id35(file)==t.id;
  File.Copy(file,target);bool collision=Organize35(new[]{t},dest,false).moves.Count==0;
  var known=new List<Known35>{new Known35{path=Path.Combine(dir,"missing","song.wav"),bytes=t.size,id="old"}};
  var repair=Repair35(known,dir);var clean=new Sources();Remap35(clean,repair);
  bool recovered=repair.moves.Count==1&&clean.Id35(file)=="old";
  var second=Directory.CreateDirectory(Path.Combine(dir,"copy")).FullName;File.Copy(file,Path.Combine(second,"song.wav"));
  bool ambiguous=Repair35(known,dir).moves.Count==0;
  var portable=new Sources();portable.roots.Add(dir);
  RebaseSources35(portable,dir,dest,new[]{new Known35{path=file,id=t.id}});
  return new{rollback,moved,undo,collision,recovered,ambiguous,portable=portable.Id35(Path.Combine(dest,"song.wav"))==t.id};
 }
}

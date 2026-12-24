package com.syncnote.music;

import android.content.*;
import android.database.Cursor;
import android.graphics.*;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.OpenableColumns;
import android.util.AtomicFile;
import org.json.*;
import java.io.*;
import java.nio.ByteBuffer;
import java.nio.charset.*;
import java.security.MessageDigest;
import java.util.*;
import java.util.concurrent.*;

final class Catalog {
    static final ExecutorService WORK = Executors.newSingleThreadExecutor();
    static final String[] TITLES={"여름의 끝","잔향","파동","숲의 기억","새벽 두 시","일요일"};
    static final String[] ARTISTS={"서하","윤슬","도윤","온유림","한결","하루"};
    static final String[] SUMMER_TRANSLATION={
        "By the window at day's end","A red glow settles over us","As the distant sun sinks low","The breeze lingers for a moment",
        "Our summer fades away","Over a sea of red","I write your name","Lights guide us one by one"
    };
    static final String[] VERSES={
        "<00:00.00>하루가 <00:01.50>저무는 창가에|붉은 노을이 내려앉아|저 멀리 해가 기울면|바람이 잠시 머물고|우리의 여름이 저물어|붉게 물든 바다 위로|너의 이름을 적어 봐|하나둘 길을 비추네",
        "하얀 꽃이 피어난 자리|햇살이 잠시 머물고|어제의 나를 안아 줘|너의 잔향을 따라서",
        "너와 나의 주파수|댓잎을 스치는 소리|서로의 파동이 되어|파랗게 깨어나는 밤",
        "길을 잃은 오후의 숲|나뭇잎 사이로 웃던|오래된 봄의 목소리|걷던 길을 기억해",
        "시계가 두 시를 가리켜|잠들지 못한 나의 마음|창밖에 별을 세다가|한 줄의 노래로 남겨",
        "천천히 눈을 떠봐|향긋한 차 한 잔과|조금 늦어도 좋아|우리의 느린 일요일"};
    static final class Song {
        final String id,originalTitle,originalArtist,originalAlbum;
        volatile String title,artist,album;
        boolean edited;long custom;
        volatile String uri;
        volatile boolean missing;
        long size=-1,modified=-1,cover,revision;
        String sub="",fileName="";
        final long duration;
        Song(String i,String t,String a,String b,String u,long d){id=i;originalTitle=title=t;originalArtist=artist=a;originalAlbum=album=b;uri=u;duration=d;}
        JSONObject json(boolean privateData) throws Exception {
            JSONObject j=new JSONObject().put("id",id).put("title",title).put("artist",artist).put("album",album).put("duration",duration);
            j.put("missing",missing).put("cover",cover).put("lyrics",revision>0).put("revision",revision);
            if(privateData)j.put("title",originalTitle).put("artist",originalArtist).put("album",originalAlbum);
            else j.put("edited",edited).put("custom",custom>0).put("cover",custom>0?custom:cover);
            j.put("file",fileName);
            if(!privateData&&!uri.isEmpty()){
                String path="";
                try{path=DocumentsContract.getDocumentId(Uri.parse(uri));}catch(Exception ignored){}
                String folder=path.contains("/")?path.substring(0,path.lastIndexOf('/')):"";
                if(!folder.isEmpty())j.put("folder",folder.replaceFirst("^primary:","내장 저장소/").replaceFirst(":","/"));
                if(j.optString("file").isEmpty()&&path.contains("/"))j.put("file",path.substring(path.lastIndexOf('/')+1));
            }
            if(privateData)j.put("uri",uri).put("size",size).put("modified",modified).put("sub",sub);
            return j;
        }
    }
    private static Catalog instance;
    static synchronized Catalog get(Context c){
        if(instance==null)instance=new Catalog(c.getApplicationContext());
        return instance;
    }
    final Context ctx;
    final ContentResolver resolver;
    final File dir;
    final AtomicFile db;
    final Map<String,Song> songs=new ConcurrentHashMap<>();
    // Preserve the original id (including pre-1.0.2 ids) so edits and playlists remain linked.
    private final Map<String,String> identities=new HashMap<>();
    private final ArrayList<String> order=new ArrayList<>();
    private Catalog(Context c){
        ctx=c;resolver=c.getContentResolver();
        dir=new File(c.getFilesDir(),"music");dir.mkdirs();db=new AtomicFile(new File(dir,"index.json"));
        for(int i=0;i<6;i++)songs.put("d"+i,applyInfo(new Song("d"+i,TITLES[i],ARTISTS[i],TITLES[i],"",82000)));
        SharedPreferences settings=c.getSharedPreferences("sources",0);
        roots.addAll(settings.getStringSet("trees",Collections.emptySet()));
        excluded.addAll(settings.getStringSet("excluded",Collections.emptySet()));
        try{
            JSONArray items=new JSONArray(new String(db.readFully(),StandardCharsets.UTF_8));
            for(int i=0;i<items.length();i++){
                JSONObject x=items.getJSONObject(i);
                Song t=new Song(x.getString("id"),x.getString("title"),x.getString("artist"),x.getString("album"),x.getString("uri"),x.optLong("duration"));
                if(t.id.matches("[0-9a-f]{32}")){
                    t.size=x.optLong("size",-1);t.modified=x.optLong("modified",-1);t.missing=x.optBoolean("missing");
                    t.cover=x.has("cover")?x.optLong("cover"):art(t.id).lastModified();
                    t.revision=x.has("revision")?x.optLong("revision"):lyric(t.id).lastModified();
                    t.sub=x.optString("sub");t.fileName=x.optString("file");
                    String tree=root(Uri.parse(t.uri));if(!tree.isEmpty())roots.add(tree);
                    songs.put(t.id,applyInfo(t));order.add(t.id);identities.putIfAbsent(key(Uri.parse(t.uri)),t.id);
                }
            }
        }catch(Exception ignored){}
    }
    File art(String id){return new File(dir,id+".jpg");}
    File manual(String id){return new File(dir,id+".manual");}
    File lyric(String id){return new File(dir,id+".lrc");}
    JSONArray list() throws Exception {
        JSONArray a=new JSONArray();
        for(String key:order){
            Song t=songs.get(key);
            if(t!=null)a.put(t.json(false).put("bytes",t.size).put("manual",t.revision>0&&manual(key).exists()));
        }
        for(int i=0;i<6;i++)a.put(songs.get("d"+i).json(false).put("demo",i).put("lyrics",true));
        return a;
    }
    static void write(AtomicFile file,byte[] data)throws IOException{
        FileOutputStream out=file.startWrite();
        try{out.write(data);file.finishWrite(out);}catch(IOException e){file.failWrite(out);throw e;}
    }
    void save()throws Exception{
        JSONArray a=new JSONArray();
        for(String key:order)if(songs.containsKey(key))a.put(songs.get(key).json(true));
        write(db,a.toString().getBytes(StandardCharsets.UTF_8));remember();
    }
    static String nameKey(String name){
        int i=name.lastIndexOf('.');
        return java.text.Normalizer.normalize((i<1?name:name.substring(0,i)).trim(),java.text.Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
    }
    static String key(Uri uri)throws Exception{
        try{
            String document=DocumentsContract.getDocumentId(uri);
            uri=DocumentsContract.buildDocumentUri(uri.getAuthority(),document);
        }catch(IllegalArgumentException ignored){} // Non-SAF providers retain their own URI.
        byte[] b=MessageDigest.getInstance("SHA-256").digest(uri.toString().getBytes(StandardCharsets.UTF_8));
        final String hex="0123456789abcdef";
        StringBuilder s=new StringBuilder(32);
        for(int i=0;i<16;i++)s.append(hex.charAt((b[i]&255)>>>4)).append(hex.charAt(b[i]&15));
        return s.toString();
    }
    static String field(MediaMetadataRetriever m,int k,String fallback){
        try{String v=m.extractMetadata(k);if(v!=null&&!v.trim().isEmpty())return v.trim();}catch(Exception ignored){}
        return fallback;
    }
    String display(Uri u){
        try(Cursor c=resolver.query(u,new String[]{OpenableColumns.DISPLAY_NAME},null,null,null)){
            if(c!=null&&c.moveToFirst()&&!c.isNull(0))return c.getString(0);
        }catch(Exception ignored){}
        return "로컬 음악";
    }
    static String decode(byte[] data){return LyricInput.decode(data);}
    final Map<String,Uri> lyricCandidates=new HashMap<>();
    void checkEmbedded(Song song,Uri uri){
        if(manual(song.id).exists()||lyric(song.id).isFile())return;
        if(!song.fileName.toLowerCase(Locale.ROOT).matches(".*\\.(flac|mp3)$"))return;
        try(InputStream in=resolver.openInputStream(uri)){
            if(in==null)return;
            String text=LyricInput.read(in);
            if(!text.isEmpty()&&text.indexOf('\0')<0&&text.getBytes(StandardCharsets.UTF_8).length<=LyricInput.LIMIT){
                write(new AtomicFile(lyric(song.id)),text.getBytes(StandardCharsets.UTF_8));
                song.revision=lyric(song.id).lastModified();song.sub="embedded";
            }
        }catch(Exception ignored){}
    }
    void importLyrics(String id,Uri uri)throws Exception{
        cacheLyrics(id,uri);
        write(new AtomicFile(manual(id)),new byte[]{1});save();
    }
    void cacheLyrics(String id,Uri uri)throws Exception{
        if(!songs.containsKey(id))throw new IOException();
        try(InputStream in=resolver.openInputStream(uri);ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
            if(in==null)throw new IOException();
            byte[] buffer=new byte[8192];int n;
            while((n=in.read(buffer))!=-1){if(bytes.size()+n>2*1024*1024)throw new IOException("2MB");bytes.write(buffer,0,n);}
            String text=decode(bytes.toByteArray());
            if(text.trim().isEmpty()||text.indexOf('\0')>=0)throw new IOException();
            AtomicFile file=new AtomicFile(lyric(id));
            byte[] normalized=text.getBytes(StandardCharsets.UTF_8);
            if(lyric(id).isFile()&&Arrays.equals(file.readFully(),normalized))return;
            write(file,normalized);songs.get(id).revision=lyric(id).lastModified();
        }
    }
    String lyrics(String id)throws Exception{
        Song t=songs.get(id);if(t==null)return "";
        if(lyric(id).exists())return new String(new AtomicFile(lyric(id)).readFully(),StandardCharsets.UTF_8);
        if(t.uri.isEmpty()){
            int i=id.charAt(1)-'0';
            StringBuilder s=new StringBuilder("[ti:"+t.title+"]\n[ar:"+t.artist+"]\n");
            String[] lines=VERSES[i].split("\\|");
            for(int j=0;j<20;j++){
                int sec=1+j*4;
                String line=lines[j%lines.length];
                if(i==0&&j%lines.length==0)line="<"+stamp(sec)+">하루가 <"+stamp(sec+1)+">저무는 <"+stamp(sec+2)+">창가에";
                if(i==0&&j%lines.length==4)line="<"+stamp(sec)+">우리의 <"+stamp(sec+1)+">여름이 <"+stamp(sec+2)+">저물어";
                if(i==0){
                    int n=j%lines.length;
                    String sub=SUMMER_TRANSLATION[n];
                    if(n==0)sub="<"+stamp(sec)+">By the <"+stamp(sec+1)+">window <"+stamp(sec+2)+">at day's end";
                    if(n==4)sub="<"+stamp(sec)+">Our <"+stamp(sec+1)+">summer <"+stamp(sec+2)+">fades away";
                    line+="||"+sub;
                }
                s.append("[").append(stamp(sec)).append("]").append(line).append('\n');
            }
            return s.toString();
        }
        return "";
    }
    static String stamp(int s){return String.format(Locale.ROOT,"%02d:%02d.00",s/60,s%60);}
    private void thumbnail(String id,byte[] bytes){
        if(bytes==null||bytes.length>16000000)return;
        BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
        BitmapFactory.decodeByteArray(bytes,0,bytes.length,o);o.inJustDecodeBounds=false;o.inSampleSize=1;
        while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>800)o.inSampleSize*=2;
        Bitmap b=BitmapFactory.decodeByteArray(bytes,0,bytes.length,o);
        if(b!=null)try(FileOutputStream out=new FileOutputStream(art(id))){b.compress(Bitmap.CompressFormat.JPEG,88,out);}catch(IOException ignored){}finally{b.recycle();}
    }
    private static final String[] COLUMNS={"document_id","_display_name","mime_type","_size","last_modified"};
    final android.util.LruCache<String,byte[]> images=new android.util.LruCache<String,byte[]>(4*1024*1024){
        protected int sizeOf(String k,byte[] v){return v.length;}
    };
    File custom(String id){return new File(dir,id+".custom.jpg");}
    Song applyInfo(Song t){
        String data=ctx.getSharedPreferences("track-info",0).getString(t.id,null);
        JSONObject info=null;
        if(data!=null)try{info=new JSONObject(data);}catch(Exception ignored){}
        t.edited=info!=null;
        t.title=info==null?t.originalTitle:info.optString("title",t.originalTitle);
        t.artist=info==null?t.originalArtist:info.optString("artist",t.originalArtist);
        t.album=info==null?t.originalAlbum:info.optString("album",t.originalAlbum);
        t.custom=custom(t.id).lastModified();return t;
    }
    void updateInfo(String id,JSONObject j)throws Exception{
        Song t=songs.get(id);if(t==null)throw new IOException();
        SharedPreferences.Editor editor=ctx.getSharedPreferences("track-info",0).edit();
        if(j.optBoolean("reset"))editor.remove(id);
        else{
            JSONObject values=new JSONObject();
            for(String k:new String[]{"title","artist","album"}){
                String value=j.getString(k).trim();
                if(value.isEmpty()||value.length()>250)throw new IOException();
                values.put(k,value);
            }
            editor.putString(id,values.toString());
        }
        if(!editor.commit())throw new IOException();
        applyInfo(t);
    }
    void updateArt(String id,Uri source)throws Exception{
        Song t=songs.get(id);if(t==null)throw new IOException();
        byte[] jpg=null;
        if(source!=null){
            byte[] data;
            try(InputStream in=resolver.openInputStream(source)){data=Backup.read(in,16*1024*1024);}
            BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
            BitmapFactory.decodeByteArray(data,0,data.length,o);o.inJustDecodeBounds=false;o.inSampleSize=1;
            if(o.outWidth<=0||o.outHeight<=0)throw new IOException();
            while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>1200)o.inSampleSize*=2;
            Bitmap b=BitmapFactory.decodeByteArray(data,0,data.length,o);
            if(b==null)throw new IOException();
            try(ByteArrayOutputStream out=new ByteArrayOutputStream()){
                if(!b.compress(Bitmap.CompressFormat.JPEG,90,out))throw new IOException();jpg=out.toByteArray();
            }finally{b.recycle();}
        }
        installArt(id,jpg);
    }
    void installArt(String id,byte[] jpg)throws Exception{
        Song t=songs.get(id);if(t==null)throw new IOException();
        synchronized(images){
            AtomicFile f=new AtomicFile(custom(id));
            if(jpg==null)f.delete();else write(f,jpg);
            t.custom=custom(id).lastModified();
            images.remove("s"+id);images.remove("l"+id);new File(dir,id+".small").delete();
        }
    }
    void forgetExtras(String id){
        ctx.getSharedPreferences("track-info",0).edit().remove(id).apply();
        custom(id).delete();new Revisions(this,id).clear();
    }
    InputStream image(String id,boolean small)throws IOException{
        String k=(small?"s":"l")+id;
        synchronized(images){
            byte[] bytes=images.get(k);
            if(bytes==null){
                File full=custom(id).isFile()?custom(id):art(id);
                File f=small?new File(dir,id+".small"):full;
                if(small&&!f.exists()){
                    BitmapFactory.Options opts=new BitmapFactory.Options();opts.inSampleSize=4;
                    Bitmap b=BitmapFactory.decodeFile(full.getPath(),opts);
                    if(b==null)throw new IOException();
                    try(ByteArrayOutputStream out=new ByteArrayOutputStream()){
                        b.compress(Bitmap.CompressFormat.JPEG,82,out);bytes=out.toByteArray();
                        write(new AtomicFile(f),bytes);
                    }finally{b.recycle();}
                }else bytes=new AtomicFile(f).readFully();
                images.put(k,bytes);
            }
            return new ByteArrayInputStream(bytes);
        }
    }
    void dropImage(String id){
        synchronized(images){
            images.remove("s"+id);images.remove("l"+id);
            new File(dir,id+".small").delete();art(id).delete();
        }
    }
    static String root(Uri u){
        if(!DocumentsContract.isTreeUri(u))return "";
        return DocumentsContract.buildTreeDocumentUri(u.getAuthority(),DocumentsContract.getTreeDocumentId(u)).toString();
    }
    final Set<String> roots=new LinkedHashSet<>(),excluded=new HashSet<>();
    void remember(){
        ctx.getSharedPreferences("sources",0).edit().putStringSet("trees",new HashSet<>(roots))
            .putStringSet("excluded",new HashSet<>(excluded)).apply();
    }
    static final class Stats{int read,failed,added,changed,lost,found;String first="";boolean dirty(){return added+changed+lost+found>0;}}
    interface Progress{void update(int n);}
    static long number(Cursor c,int i){return c.getColumnCount()>i&&!c.isNull(i)?c.getLong(i):-1;}
    long[] stat(Uri uri)throws IOException{
        try(Cursor c=resolver.query(uri,COLUMNS,null,null,null)){
            if(c==null||!c.moveToFirst())throw new IOException();
            return new long[]{number(c,3),number(c,4)};
        }
    }
    String add(Uri uri,String name,Uri sub)throws Exception{
        long[] info={-1,-1};try{info=stat(uri);}catch(Exception ignored){}
        return register(uri,name,info,sub,"",false,"",new Stats());
    }
    String register(Uri uri,String name,long[] info,Uri sub,String subTag,boolean auto,String target,Stats stats)throws Exception{
        if(!"content".equals(uri.getScheme()))throw new IOException();
        String canonical=key(uri),id=identities.get(canonical);
        if(auto&&excluded.contains(canonical))return "";
        if(!target.isEmpty()){
            if(id!=null&&!id.equals(target))throw new IllegalArgumentException("duplicate");
            id=target;
        }
        if(id==null)id=songs.containsKey(canonical)?UUID.randomUUID().toString().replace("-",""):canonical;
        Song old=songs.get(id),t=old;
        if(old==null||!target.isEmpty()||info[0]!=old.size||info[1]!=old.modified||old.missing||!auto&&info[1]<=0){
            MediaMetadataRetriever m=new MediaMetadataRetriever();
            try{
                m.setDataSource(ctx,uri);
                long len=Long.parseLong(field(m,MediaMetadataRetriever.METADATA_KEY_DURATION,"0"));
                String title=name.lastIndexOf('.')>0?name.substring(0,name.lastIndexOf('.')):name;
                t=new Song(id,field(m,MediaMetadataRetriever.METADATA_KEY_TITLE,title),field(m,MediaMetadataRetriever.METADATA_KEY_ARTIST,"알 수 없는 아티스트"),field(m,MediaMetadataRetriever.METADATA_KEY_ALBUM,"기타 앨범"),uri.toString(),len);
                t.size=info[0];t.modified=info[1];t.fileName=name;
                if(old!=null)dropImage(id);
                try{thumbnail(id,m.getEmbeddedPicture());}catch(Exception ignored){}
                t.cover=art(id).lastModified();t.revision=lyric(id).lastModified();
            }finally{m.release();}
            if(old==null){order.add(id);stats.added++;}
            else{
                if(old.missing)stats.found++;else stats.changed++;
                String previous=key(Uri.parse(old.uri));
                if(!previous.equals(canonical)){identities.remove(previous);excluded.add(previous);}
            }
            songs.put(id,applyInfo(t));identities.put(canonical,id);
        }else if(!old.uri.equals(uri.toString())&&!auto){
            old.uri=uri.toString();stats.changed++;
        }
        excluded.remove(canonical);
        if(sub==null&&(old!=t||!auto))checkEmbedded(t,uri);
        if(sub!=null&&(!auto||!subTag.equals(t.sub))&&!manual(id).isFile())try{
            cacheLyrics(id,sub);t.sub=subTag;stats.changed++;
        }catch(Exception e){stats.failed++;}
        return id;
    }
    void adopt(String id,String source)throws Exception{
        Song t=songs.get(id),from=songs.get(source);
        if(t==null||!t.missing||from==null||from.missing||from.uri.isEmpty()||manual(source).exists())throw new IOException();
        Uri u=Uri.parse(from.uri);
        String k=key(u);long[] info=stat(u);
        identities.remove(k,source);
        try{register(u,display(u),info,null,"",false,id,new Stats());}
        catch(Exception e){identities.put(k,source);throw e;}
        order.remove(source);songs.remove(source);save();
        forgetExtras(source);dropImage(source);lyric(source).delete();
    }
    void relink(String id,Uri u)throws Exception{
        Song t=songs.get(id);if(t==null||t.uri.isEmpty())throw new IOException();
        register(u,display(u),stat(u),null,"",false,id,new Stats());save();
    }
    void remove(String id)throws Exception{
        Song t=songs.get(id);if(t==null||t.uri.isEmpty())return;
        String k=key(Uri.parse(t.uri));excluded.add(k);
        order.remove(id);songs.remove(id);identities.remove(k,id);save();
        forgetExtras(id);dropImage(id);lyric(id).delete();manual(id).delete();
        if(root(Uri.parse(t.uri)).isEmpty())try{resolver.releasePersistableUriPermission(Uri.parse(t.uri),Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(Exception ignored){}
    }
    void scan(Uri tree,Stats stats,Progress progress)throws Exception{scan(tree,stats,progress,false);}
    void scan(Uri tree,Stats stats,Progress progress,boolean auto)throws Exception{
        ArrayDeque<String> folders=new ArrayDeque<>();Set<String> seen=new HashSet<>(),present=new HashSet<>();
        folders.add(DocumentsContract.getTreeDocumentId(tree));roots.add(tree.toString());
        while(!folders.isEmpty()){
            String parent=folders.remove();if(!seen.add(parent))continue;
            Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,parent);
            Map<String,Uri> subs=new HashMap<>();Map<Uri,String> tracks=new LinkedHashMap<>();
            Map<Uri,long[]> info=new HashMap<>();
            try(Cursor c=resolver.query(children,COLUMNS,null,null,null)){
                if(c==null)throw new IOException();
                while(c.moveToNext()){
                    String id=c.getString(0),name=c.getString(1),mime=c.getString(2);
                    if(DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)){folders.add(id);continue;}
                    if(name==null)continue;
                    Uri uri=DocumentsContract.buildDocumentUriUsingTree(tree,id);
                    String lower=name.toLowerCase(Locale.ROOT);
                    info.put(uri,new long[]{number(c,3),number(c,4)});
                    if(lower.endsWith(".lrc"))subs.put(nameKey(lower),uri);
                    else if(lower.matches(".*\\.(srt|vtt)$"))subs.putIfAbsent(nameKey(lower),uri);
                    else if((mime!=null&&mime.startsWith("audio/"))||lower.matches(".*\\.(mp3|wav|ogg|opus|m4a|flac|aac|webm)$"))tracks.put(uri,name);
                }
            }catch(Exception e){stats.failed++;continue;}
            Map<String,Uri> possible=new HashMap<>();
            for(Map.Entry<String,Uri> e:subs.entrySet()){
                String key=LyricInput.key(e.getKey());
                if(!key.isEmpty())LyricBatch.unique(possible,key,e.getValue());
            }
            for(Map.Entry<Uri,String> item:tracks.entrySet()){
                try{
                    Uri u=item.getKey(),sub=subs.get(nameKey(item.getValue()));
                    String tag=sub==null?"":sub.toString()+Arrays.toString(info.get(sub));
                    String id=register(u,item.getValue(),info.get(u),sub,tag,auto,"",stats);
                    if(id.isEmpty())continue;
                    lyricCandidates.remove(id);
                    if(sub==null){
                        Uri candidate=possible.get(LyricInput.key(nameKey(item.getValue())));
                        if(candidate!=null)lyricCandidates.put(id,candidate);
                    }
                    present.add(id);
                    if(stats.first.isEmpty())stats.first=id;
                    if(++stats.read%50==0)progress.update(stats.read);
                }catch(Exception e){stats.failed++;}
            }
        }
        for(Song t:songs.values())if(!t.uri.isEmpty()&&tree.toString().equals(root(Uri.parse(t.uri)))&&!present.contains(t.id))offline(t,stats);
    }
    void offline(Song t,Stats stats){if(!t.missing){t.missing=true;stats.lost++;}}
    Stats refresh()throws Exception{
        Stats s=new Stats();
        Set<String> granted=new HashSet<>();
        for(UriPermission p:resolver.getPersistedUriPermissions())if(p.isReadPermission())granted.add(p.getUri().toString());
        for(String tree:new ArrayList<>(roots)){
            if(granted.contains(tree))scan(Uri.parse(tree),s,n->{},true);
            else for(Song t:songs.values())if(!t.uri.isEmpty()&&tree.equals(root(Uri.parse(t.uri))))offline(t,s);
        }
        for(Song t:songs.values()){
            if(t.uri.isEmpty())continue;
            Uri u=Uri.parse(t.uri);if(!root(u).isEmpty())continue;
            try{
                if(t.missing&&!granted.contains(t.uri))continue;
                long[] info=stat(u);
                if(t.missing||info[0]!=t.size||info[1]!=t.modified)register(u,display(u),info,null,"",true,"",s);
            }catch(Exception e){offline(t,s);}
        }
        if(s.dirty())save();return s;
    }
    void merge(JSONArray list)throws Exception{
        for(int i=0;i<list.length();i++){
            JSONObject x=list.getJSONObject(i);String id=x.getString("id");Uri u=Uri.parse(x.getString("uri"));
            String k=key(u);if(songs.containsKey(id)||identities.containsKey(k))continue;
            Song t=new Song(id,x.getString("title"),x.getString("artist"),x.getString("album"),u.toString(),x.optLong("duration"));
            t.missing=true;t.fileName=x.optString("file");
            songs.put(id,applyInfo(t));order.add(id);identities.put(k,id);excluded.remove(k);
            String tree=root(u);if(!tree.isEmpty())roots.add(tree);
        }
    }
    JSONObject findLyrics(String query)throws Exception{
        JSONArray result=new JSONArray();int failures=0;
        String q=query.trim().toLowerCase(Locale.ROOT);
        for(Song t:songs.values())if(t.uri.isEmpty()||t.revision>0)try{
            String raw=lyrics(t.id).replaceAll("<\\d{1,5}:\\d{1,2}(?:[.,:]\\d{1,3})?>","");
            int index=raw.toLowerCase(Locale.ROOT).indexOf(q);
            if(index>=0)result.put(new JSONObject().put("key",t.id).put("excerpt",raw.substring(Math.max(0,index-18),Math.min(raw.length(),index+q.length()+28))));
        }catch(Exception e){failures++;}
        return new JSONObject().put("hits",result).put("failed",failures).put("query",query);
    }
    JSONObject duplicates()throws Exception{
        Map<Long,List<Song>> sizes=new HashMap<>();
        int failed=0;
        for(Song t:songs.values())if(!t.uri.isEmpty()&&!t.missing)sizes.computeIfAbsent(t.size,k->new ArrayList<>()).add(t);
        JSONArray groups=new JSONArray();byte[] buffer=new byte[65536];
        for(Map.Entry<Long,List<Song>> bucket:sizes.entrySet()){
            if(bucket.getValue().size()<2&&bucket.getKey()>0)continue;
            Map<String,JSONArray> hashes=new HashMap<>();
            for(Song t:bucket.getValue())try(InputStream in=resolver.openInputStream(Uri.parse(t.uri))){
                MessageDigest hash=MessageDigest.getInstance("SHA-256");int n;long bytes=0;
                while((n=in.read(buffer))!=-1){hash.update(buffer,0,n);bytes+=n;}
                if(bytes==0||t.size>0&&bytes!=t.size)throw new IOException();
                hashes.computeIfAbsent(Arrays.toString(hash.digest()),k->new JSONArray()).put(t.id);
            }catch(Exception e){failed++;}
            for(JSONArray group:hashes.values())if(group.length()>1)groups.put(group);
        }
        return new JSONObject().put("groups",groups).put("failed",failed);
    }
}

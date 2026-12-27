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
    static String documentFolder(String path,String fallback){
        int slash=path.lastIndexOf('/');
        String parent=slash<0?"":path.substring(0,slash);
        if(slash<0&&path.matches("(?i)^(primary|[a-f0-9]{4}-[a-f0-9]{4}):.*"))
            parent=path.substring(0,path.indexOf(':')+1);
        return parent.isEmpty()?(fallback==null?"":fallback):
            parent.replaceFirst("(?i)^primary:","내장 저장소/").replaceFirst(":","/");
    }
    static final class Song {
        final String id,originalTitle,originalArtist,originalAlbum;
        volatile String title,artist,album;
        boolean edited;long custom;
        volatile String uri;
        volatile boolean missing;
        String mediaRow,sameAs;
        volatile String alternate;
        String playbackUri(){String s=alternate;return s==null?uri:s;}
        long size=-1,modified=-1,cover,revision;
        String sub="",fileName="",genre,mediaFolder,releaseDate;
        final long duration;
        Song(String i,String t,String a,String b,String u,long d){id=i;originalTitle=title=t;originalArtist=artist=a;originalAlbum=album=b;uri=u;duration=d;}
        JSONObject json(boolean privateData) throws Exception {
            JSONObject j=new JSONObject().put("id",id).put("title",title).put("artist",artist).put("album",album).put("duration",duration);
            j.put("missing",missing).put("cover",cover).put("lyrics",revision>0).put("revision",revision);
            if(privateData)j.put("title",originalTitle).put("artist",originalArtist).put("album",originalAlbum);
            else j.put("edited",edited).put("custom",custom>0).put("cover",custom>0?custom:cover);
            j.put("file",fileName).put("genre",genre).put("releaseDate",releaseDate);
            if(!privateData&&size>0)j.put("fileBytes",size);
            if(!privateData&&sameAs!=null)j.put("sameAs",sameAs);
            if(!privateData&&!uri.isEmpty()){
                String path="";
                try{path=DocumentsContract.getDocumentId(Uri.parse(uri));}catch(Exception ignored){}
                String folder=documentFolder(path,mediaFolder);
                if(!folder.isEmpty())j.put("folder",folder);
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
        try{new RestoreGuard(ctx,dir).recover();}
        catch(Exception e){throw new IllegalStateException("restore recovery failed",e);}
        reloadCatalog();
    }
    void reloadCatalog(){
        Context c=ctx;
        indexed=false;images.evictAll();identities.clear();order.clear();songs.clear();roots.clear();excluded.clear();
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
                    t.sub=x.optString("sub");t.fileName=x.optString("file");t.genre=x.optString("genre",null);t.releaseDate=x.optString("releaseDate",null);
                    String tree=root(Uri.parse(t.uri));if(!tree.isEmpty())roots.add(tree);
                    songs.put(t.id,applyInfo(t));order.add(t.id);identities.putIfAbsent(key(Uri.parse(t.uri)),t.id);
                }
            }
        }catch(Exception ignored){}
    }
    File art(String id){return new File(dir,id+".jpg");}
    File manual(String id){return new File(dir,id+".manual");}
    File lyric(String id){return new File(dir,id+".lrc");}
    private Set<String> readGrants(){
        Set<String> grants=new HashSet<>();
        for(UriPermission p:resolver.getPersistedUriPermissions())if(p.isReadPermission())grants.add(p.getUri().toString());
        return grants;
    }
    // A MediaStore URI has no parent document ID. Read the relative folder
    // using the existing grant for this single file. No filesystem path access.
    private String relativeFolder(Uri uri){
        if(android.os.Build.VERSION.SDK_INT<29||!AudioSource.MEDIA.equals(uri.getAuthority()))return "";
        try(Cursor c=resolver.query(uri,new String[]{"relative_path","volume_name"},null,null,null)){
            if(c!=null&&c.moveToFirst()&&!c.isNull(0)){
                String folder=c.getString(0).replaceFirst("/+$","");
                String volume=c.isNull(1)?"":c.getString(1);
                if("external_primary".equals(volume))volume="내장 저장소";
                if(folder.isEmpty()&&!"내장 저장소".equals(volume)&&!volume.matches("(?i)[a-f0-9]{4}-[a-f0-9]{4}"))return "";
                return volume.isEmpty()?folder:volume+"/"+folder;
            }
        }catch(RuntimeException ignored){}
        return "";
    }
    JSONArray list() throws Exception {
        Set<String> granted=readGrants();
        linkLegacy();
        JSONArray a=new JSONArray();
        for(String key:order){
            Song t=songs.get(key);
            if(t!=null&&t.mediaFolder==null&&!t.missing&&t.uri.startsWith("content://media/"))
                t.mediaFolder=relativeFolder(Uri.parse(t.uri));
            if(t!=null)a.put(t.json(false).put("temporary",t.sameAs==null&&!granted.contains(t.uri)&&root(Uri.parse(t.uri)).isEmpty()).put("bytes",t.size).put("manual",t.revision>0&&manual(key).exists()));
        }
        for(int i=0;i<6;i++)a.put(songs.get("d"+i).json(false).put("demo",i).put("lyrics",true));
        return a;
    }
    static void write(AtomicFile file,byte[] data)throws IOException{
        FileOutputStream out=file.startWrite();
        try{out.write(data);file.finishWrite(out);}catch(IOException e){file.failWrite(out);throw e;}
    }
    void save()throws Exception{writeCatalog(null);remember();}
    private void writeCatalog(String omit)throws Exception{
        JSONArray a=new JSONArray();
        for(String key:order)if(!key.equals(omit)&&songs.containsKey(key))a.put(songs.get(key).json(true));
        write(db,a.toString().getBytes(StandardCharsets.UTF_8));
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
            while((n=in.read(buffer))!=-1){if(bytes.size()+n>LyricInput.LIMIT)throw new IOException("2MB");bytes.write(buffer,0,n);}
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
    void bulkInfo(JSONArray changes)throws Exception{
        if(changes.length()==0||changes.length()>10000)throw new IOException();
        SharedPreferences prefs=ctx.getSharedPreferences("track-info",0);
        SharedPreferences.Editor edit=prefs.edit();
        Set<String> keys=new HashSet<>();
        // Validate every edited field and check the preview before committing once.
        for(int n=0;n<changes.length();n++){
            JSONObject row=changes.getJSONObject(n),patch=row.getJSONObject("set"),before=row.getJSONObject("before");
            String key=row.getString("id");
            Song t=songs.get(key);
            if(t==null||!keys.add(key)||patch.length()==0)throw new IOException();
            JSONObject info=new JSONObject(prefs.getString(key,"{}"));
            int accepted=0;
            for(String field:new String[]{"title","artist","album"}){
                if(!patch.has(field))continue;
                String current=field.equals("title")?t.title:field.equals("album")?t.album:t.artist;
                String value=patch.getString(field).trim();
                if(!current.equals(before.getString(field))||value.isEmpty()||value.length()>250||value.indexOf('\0')>=0)throw new IOException();
                info.put(field,value);accepted++;
            }
            if(accepted!=patch.length())throw new IOException();
            edit.putString(key,info.toString());
        }
        if(!edit.commit())throw new IOException();
        for(String key:keys)applyInfo(songs.get(key));
    }
    void updateArt(String id,Uri source)throws Exception{
        if(!songs.containsKey(id))throw new IOException();
        installArt(id,readArt(source));
    }
    byte[] readArt(Uri source)throws Exception{return readArt(source,1200);}
    byte[] readArt(Uri source,int edge)throws Exception{
        byte[] jpg=null;
        if(source!=null){
            byte[] data;
            try(InputStream in=resolver.openInputStream(source)){data=Backup.read(in,16*1024*1024);}
            BitmapFactory.Options o=new BitmapFactory.Options();o.inJustDecodeBounds=true;
            BitmapFactory.decodeByteArray(data,0,data.length,o);o.inJustDecodeBounds=false;o.inSampleSize=1;
            if(o.outWidth<=0||o.outHeight<=0)throw new IOException();
            while(Math.max(o.outWidth,o.outHeight)/o.inSampleSize>edge)o.inSampleSize*=2;
            Bitmap b=BitmapFactory.decodeByteArray(data,0,data.length,o);
            if(b==null)throw new IOException();
            try(ByteArrayOutputStream out=new ByteArrayOutputStream()){
                if(!b.compress(Bitmap.CompressFormat.JPEG,90,out))throw new IOException();jpg=out.toByteArray();
            }finally{b.recycle();}
        }
        return jpg;
    }
    int bulkArt(JSONArray ids,Uri source)throws Exception{
        if(ids.length()==0||ids.length()>500)throw new IOException();
        Set<String> keys=new LinkedHashSet<>();
        for(int i=0;i<ids.length();i++){
            String key=ids.getString(i);
            if(!songs.containsKey(key)||!keys.add(key))throw new IOException();
        }
        byte[] jpg=readArt(source);
        if(jpg!=null){
            long size=(long)jpg.length*keys.size();
            for(Song t:songs.values())if(!keys.contains(t.id)&&t.custom>0)size+=custom(t.id).length();
            if(size>96L*1024*1024||dir.getUsableSpace()<(long)jpg.length*(keys.size()+1))throw new IOException();
        }
        int done=0;
        for(String key:keys)try{installArt(key,jpg);done++;}catch(IOException e){break;}
        return done;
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
    static final class Stats{int read,failed,added,changed,lost,found,permission;String first="";boolean dirty(){return added+changed+lost+found>0;}}
    interface Progress{void update(int n);}
    static long number(Cursor c,int i){return c.getColumnCount()>i&&!c.isNull(i)?c.getLong(i):-1;}
    private static final String[] MEDIA_FIELDS={OpenableColumns.SIZE,android.provider.MediaStore.MediaColumns.DATE_MODIFIED};
    private static final String[] DOCUMENT_FIELDS={OpenableColumns.SIZE,DocumentsContract.Document.COLUMN_LAST_MODIFIED};
    private static final String[] SIZE_ONLY={OpenableColumns.SIZE};
    private long column(Cursor c,String name){
        int index=c.getColumnIndex(name);
        return index<0?-1:number(c,index);
    }
    long[] stat(Uri uri)throws IOException{
        boolean media=AudioSource.MEDIA.equals(uri.getAuthority());
        String[] fields=media?MEDIA_FIELDS:DOCUMENT_FIELDS;
        try(Cursor c=resolver.query(uri,fields,null,null,null)){
            if(c!=null&&c.moveToFirst()){
                long size=column(c,fields[0]),stamp=column(c,fields[1]);
                if(size>=0||stamp>=0)return new long[]{size,media?AudioSource.millis(stamp):stamp};
            }
        }catch(RuntimeException ignored){}
        // Optional metadata may not be exposed even when playback works.
        // Verify the actual descriptor before treating this as a disconnected file.
        try(android.content.res.AssetFileDescriptor fd=resolver.openAssetFileDescriptor(uri,"r")){
            if(fd==null)throw new IOException("No descriptor");
            long size=fd.getLength();
            if(size<0)try(Cursor c=resolver.query(uri,SIZE_ONLY,null,null,null)){
                if(c!=null&&c.moveToFirst())size=column(c,OpenableColumns.SIZE);
            }catch(RuntimeException ignored){}
            return new long[]{size,-1};
        }
    }
    private boolean durable(Uri u){
        String tree=root(u),key=tree.isEmpty()?u.toString():tree;
        for(UriPermission p:resolver.getPersistedUriPermissions())
            if(p.isReadPermission()&&key.equals(p.getUri().toString()))return true;
        return false;
    }
    private boolean readable(Uri u){
        try(android.content.res.AssetFileDescriptor fd=resolver.openAssetFileDescriptor(u,"r")){
            return fd!=null;
        }catch(Exception e){return false;}
    }
    private String rowFor(Song song){
        if(song.mediaRow==null)song.mediaRow=AudioSource.equivalent(ctx,Uri.parse(song.uri));
        return song.mediaRow;
    }
    // Lazily index only ambiguous providers. A normal recursive folder scan
    // must never make an extra MediaStore call for every file in the tree.
    private final Map<String,String> mediaRows=new HashMap<>();
    private final Map<String,List<String>> pathsByName=new HashMap<>();
    private boolean indexed;
    private void indexSource(Song t){
        if(t.uri.isEmpty())return;
        Uri u=Uri.parse(t.uri);
        String direct=AudioSource.direct(u);
        if(!direct.isEmpty())mediaRows.putIfAbsent(direct,t.id);
        else if(AudioSource.STORAGE.equals(u.getAuthority()))
            pathsByName.computeIfAbsent(t.fileName,k->new ArrayList<>()).add(t.id);
    }
    private void ensureSources(){
        if(indexed)return;
        mediaRows.clear();pathsByName.clear();
        for(String id:order){Song t=songs.get(id);if(t!=null)indexSource(t);}
        indexed=true;
    }
    // v2.2.0 could store the same physical row twice. Preserve both historical
    // ids and their edits. Choose a readable, durable URI without rewriting them.
    private void linkLegacy(){
        ensureSources();
        Map<String,List<Song>> groups=new HashMap<>();
        Set<String> names=new HashSet<>();
        for(String key:order){
            Song t=songs.get(key);if(t==null)continue;
            t.sameAs=null;t.alternate=null;
            String row=AudioSource.direct(Uri.parse(t.uri));
            if(row.isEmpty())continue;
            groups.computeIfAbsent(row,k->new ArrayList<>()).add(t);
            names.add(t.fileName);
        }
        for(String name:names)for(String k:pathsByName.getOrDefault(name,Collections.emptyList())){
            Song t=songs.get(k);if(t==null)continue;
            List<Song> group=groups.get(rowFor(t));if(group!=null)group.add(t);
        }
        for(List<Song> group:groups.values()){
            if(group.size()<2)continue;
            Song best=null;int highest=-1;
            for(Song t:group){
                Uri u=Uri.parse(t.uri);
                if(!readable(u))continue;
                int rank=(durable(u)?4:0)+(!root(u).isEmpty()?2:0)+(AudioSource.MEDIA.equals(u.getAuthority())?0:1);
                if(rank>highest){best=t;highest=rank;}
            }
            if(best==null)continue;
            for(Song t:group){
                t.missing=false;
                if(t!=best){t.sameAs=best.id;t.alternate=best.uri;}
            }
        }
    }
    private String otherSource(Uri u,String name){
        ensureSources();
        String row=AudioSource.direct(u);
        if(!row.isEmpty()){
            // Search only same-name candidates but require Android's actual media ID.
            for(String key:pathsByName.getOrDefault(name,Collections.emptyList())){
                Song t=songs.get(key);if(t!=null&&row.equals(rowFor(t)))return key;
            }
            return mediaRows.get(row);
        }
        if(mediaRows.isEmpty()||!AudioSource.STORAGE.equals(u.getAuthority()))return null;
        String mapped=AudioSource.equivalent(ctx,u);
        return mapped.isEmpty()?null:mediaRows.get(mapped);
    }
    String add(Uri uri,String name,Uri sub)throws Exception{
        long[] info={-1,-1};try{info=stat(uri);}catch(Exception ignored){}
        return register(uri,name,info,sub,"",false,"",new Stats());
    }
    String register(Uri uri,String name,long[] info,Uri sub,String subTag,boolean auto,String target,Stats stats)throws Exception{
        if(!"content".equals(uri.getScheme()))throw new IOException();
        String canonical=key(uri),id=identities.get(canonical);
        if(auto&&excluded.contains(canonical))return "";
        boolean equivalent=false;
        if(id!=null&&target.isEmpty()&&!auto){
            Song old=songs.get(id);
            if(old!=null&&old.sameAs!=null&&songs.containsKey(old.sameAs)&&readable(Uri.parse(old.playbackUri())))return old.sameAs;
        }
        if(id==null&&target.isEmpty()){
            String other=otherSource(uri,name);
            if(other!=null&&songs.containsKey(other)){id=other;equivalent=true;}
        }
        if(!target.isEmpty()){
            if(id!=null&&!id.equals(target))throw new IllegalArgumentException("duplicate");
            id=target;
        }
        if(id==null)id=songs.containsKey(canonical)?UUID.randomUUID().toString().replace("-",""):canonical;
        Song old=songs.get(id),t=old;
        if(old!=null&&!target.isEmpty()&&!old.uri.equals(uri.toString())){
            String row=AudioSource.equivalent(ctx,uri);
            equivalent=!row.isEmpty()&&row.equals(rowFor(old));
        }
        if(old!=null&&target.isEmpty()&&!old.uri.equals(uri.toString())){
            Uri prior=Uri.parse(old.uri);
            if(AudioSource.keepOld(!old.missing&&readable(prior),!root(prior).isEmpty(),!root(uri).isEmpty(),durable(prior),durable(uri))){
                excluded.remove(canonical);
                if(sub!=null&&!manual(id).exists()&&(!auto||!subTag.equals(old.sub)))try{
                    cacheLyrics(id,sub);old.sub=subTag;stats.changed++;
                }catch(Exception ex){stats.failed++;}
                return id;
            }
        }
        if(old==null||!old.uri.equals(uri.toString())||!target.isEmpty()||info[0]!=old.size||info[1]!=old.modified||old.missing||!auto&&info[1]<=0){
            MediaMetadataRetriever m=new MediaMetadataRetriever();
            try{
                m.setDataSource(ctx,uri);
                long len=Long.parseLong(field(m,MediaMetadataRetriever.METADATA_KEY_DURATION,"0"));
                String title=name.lastIndexOf('.')>0?name.substring(0,name.lastIndexOf('.')):name;
                t=new Song(id,field(m,MediaMetadataRetriever.METADATA_KEY_TITLE,title),field(m,MediaMetadataRetriever.METADATA_KEY_ARTIST,"알 수 없는 아티스트"),field(m,MediaMetadataRetriever.METADATA_KEY_ALBUM,"기타 앨범"),uri.toString(),len);
                t.size=info[0];t.modified=info[1];t.fileName=name;
                t.genre=field(m,MediaMetadataRetriever.METADATA_KEY_GENRE,"");
                t.releaseDate=MediaFacts.date(m);
                if(old!=null)dropImage(id);
                try{thumbnail(id,m.getEmbeddedPicture());}catch(Exception ignored){}
                t.cover=art(id).lastModified();t.revision=lyric(id).lastModified();
            }finally{m.release();}
            if(old==null){order.add(id);stats.added++;}
            else{
                if(old.missing)stats.found++;else stats.changed++;
                String previous=key(Uri.parse(old.uri));
                if(!previous.equals(canonical)){identities.remove(previous,id);if(!equivalent)excluded.add(previous);}
                if(!old.uri.equals(t.uri)||!old.fileName.equals(t.fileName))indexed=false;
                if(equivalent||old.uri.equals(t.uri))t.sub=old.sub;
            }
            songs.put(id,applyInfo(t));identities.put(canonical,id);
            if(old==null&&indexed)indexSource(t);
        }
        excluded.remove(canonical);
        if(sub==null&&(old!=t||!auto))checkEmbedded(t,uri);
        if(sub!=null&&(!auto||!subTag.equals(t.sub))&&!manual(id).isFile())try{
            cacheLyrics(id,sub);t.sub=subTag;stats.changed++;
        }catch(Exception e){stats.failed++;}
        return id;
    }
    // Catalog.WORK serializes scans and repairs. Keep the old ids so edits,
    // bookmarks and playlists never need rewriting. Commit the index once.
    Map<String,String> repair(JSONArray pairs,String current)throws Exception{
        indexed=false;
        Map<String,String> done=new LinkedHashMap<>();
        Map<String,Song> before=new HashMap<>();
        ArrayList<String> originalOrder=new ArrayList<>(order);
        Set<String> addedLyrics=new HashSet<>();
        SharedPreferences plays=ctx.getSharedPreferences("listening",0);
        Map<String,Integer> counts=new HashMap<>();
        for(Song t:songs.values()){
            String k=t.missing+"/"+t.size+"/"+t.duration;
            counts.put(k,counts.getOrDefault(k,0)+1);
        }
        try{
            for(int i=0;i<pairs.length();i++){
                JSONObject pair=pairs.getJSONObject(i);
                String id=pair.getString("id"),from=pair.getString("from");
                Song old=songs.get(id),src=songs.get(from);
                if(old==null||src==null||!old.missing||src.missing||src.uri.isEmpty()||src.edited||src.custom>0||
                   src.size<=0||src.duration<=0||src.size!=old.size||src.duration!=old.duration||
                   from.equals(current)||manual(from).exists()||plays.contains("count."+from)||
                   new Revisions(this,from).files().length!=0)continue;
                String signature="/"+src.size+"/"+src.duration;
                if(counts.getOrDefault("true"+signature,0)!=1||counts.getOrDefault("false"+signature,0)!=1)continue;
                try{
                    long[] actual=stat(Uri.parse(src.uri));
                    if(actual[0]!=src.size||actual[1]!=src.modified)continue;
                }catch(Exception unavailable){continue;}
                Song next=new Song(id,src.originalTitle,src.originalArtist,src.originalAlbum,src.uri,src.duration);
                next.genre=src.genre;next.releaseDate=src.releaseDate;next.fileName=src.fileName;next.modified=src.modified;next.size=src.size;next.sub=src.sub;
                next.cover=old.cover;
                if(!lyric(id).exists()&&lyric(from).isFile()){
                    write(new AtomicFile(lyric(id)),new AtomicFile(lyric(from)).readFully());addedLyrics.add(id);
                }
                next.revision=lyric(id).lastModified();
                before.put(id,old);before.put(from,src);
                songs.put(id,applyInfo(next));songs.remove(from);done.put(from,id);
            }
            if(done.isEmpty())return done;
            order.removeAll(done.keySet());
            save();
        }catch(Exception e){
            songs.putAll(before);order.clear();order.addAll(originalOrder);
            for(String id:addedLyrics)new AtomicFile(lyric(id)).delete();
            throw e;
        }
        for(Map.Entry<String,String> pair:done.entrySet()){
            String from=pair.getKey(),id=pair.getValue();
            String prior=key(Uri.parse(before.get(id).uri));
            identities.remove(prior);excluded.add(prior);
            identities.put(key(Uri.parse(before.get(from).uri)),id);
            Uri candidate=lyricCandidates.remove(from);lyricCandidates.remove(id);
            if(candidate!=null)lyricCandidates.put(id,candidate);
            if(!art(id).exists()&&art(from).renameTo(art(id)))songs.get(id).cover=art(id).lastModified();
            dropImage(from);lyric(from).delete();
        }
        remember();return done;
    }
    void adopt(String id,String source)throws Exception{
        Song t=songs.get(id),from=songs.get(source);
        if(t==null||!t.missing||from==null||from.missing||from.uri.isEmpty()||manual(source).exists())throw new IOException();
        Uri u=Uri.parse(from.uri);
        String k=key(u);long[] info=stat(u);
        identities.remove(k,source);
        try{register(u,display(u),info,null,"",false,id,new Stats());}
        catch(Exception e){identities.put(k,source);throw e;}
        indexed=false;order.remove(source);songs.remove(source);save();
        forgetExtras(source);dropImage(source);lyric(source).delete();
    }
    void relink(String id,Uri u)throws Exception{
        Song t=songs.get(id);if(t==null||t.uri.isEmpty())throw new IOException();
        register(u,display(u),stat(u),null,"",false,id,new Stats());save();
    }
    // Capture exact linked registrations before removing the catalog entry.
    // A new catalog no longer knows the deleted id (even after a clean restart).
    JSONArray relatedRegistrations(String id){
        JSONArray related=new JSONArray();
        Song source=songs.get(id);
        if(source==null)return related;
        String primary=source.sameAs==null?id:source.sameAs;
        if(!id.equals(primary)&&songs.containsKey(primary))related.put(primary);
        for(String other:order){
            Song candidate=songs.get(other);
            if(candidate!=null&&!id.equals(other)&&primary.equals(candidate.sameAs))related.put(other);
        }
        return related;
    }
    void remove(String id)throws Exception{
        Song t=songs.get(id);if(t==null||t.uri.isEmpty())throw new IOException("Unknown registration");
        String k=key(Uri.parse(t.uri));
        // Publish the new index only after the atomic file write has succeeded.
        writeCatalog(id);
        excluded.add(k);indexed=false;order.remove(id);songs.remove(id);identities.remove(k,id);remember();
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
                    else if(lower.matches(".*\\.(srt|vtt|ttml)$"))subs.putIfAbsent(nameKey(lower),uri);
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
        for(Song t:songs.values())t.mediaRow=null;
        linkLegacy();
        Set<String> granted=readGrants();
        for(String tree:new ArrayList<>(roots)){
            if(granted.contains(tree))scan(Uri.parse(tree),s,n->{},true);
            else for(Song t:songs.values())if(!t.uri.isEmpty()&&tree.equals(root(Uri.parse(t.uri))))offline(t,s);
        }
        for(Song t:songs.values()){
            if(t.uri.isEmpty())continue;
            if(t.sameAs!=null&&readable(Uri.parse(t.playbackUri())))continue;
            Uri u=Uri.parse(t.uri);if(!root(u).isEmpty())continue;
            try{
                if(t.missing&&!granted.contains(t.uri)&&!readable(u))continue;
                long[] info=stat(u);
                if(AudioSource.MEDIA.equals(u.getAuthority())){
                    String path=relativeFolder(u);
                    if(!path.equals(t.mediaFolder)){t.mediaFolder=path;s.changed++;}
                }
                if(t.missing||info[0]!=t.size||info[1]!=t.modified)register(u,display(u),info,null,"",true,"",s);
            }catch(Exception e){if(!readable(u)){
                if(!t.missing&&!granted.contains(t.uri))s.permission++;
                offline(t,s);
            }else s.failed++;}
        }
        if(s.dirty())save();return s;
    }
    void merge(JSONArray list)throws Exception{
        indexed=false;
        for(int i=0;i<list.length();i++){
            JSONObject x=list.getJSONObject(i);String id=x.getString("id");Uri u=Uri.parse(x.getString("uri"));
            String k=key(u);if(songs.containsKey(id)||identities.containsKey(k))continue;
            Song t=new Song(id,x.getString("title"),x.getString("artist"),x.getString("album"),u.toString(),x.optLong("duration"));
            t.missing=true;t.fileName=x.optString("file");t.genre=x.optString("genre",null);t.releaseDate=x.optString("releaseDate",null);
            songs.put(id,applyInfo(t));order.add(id);identities.put(k,id);excluded.remove(k);
            String tree=root(u);if(!tree.isEmpty())roots.add(tree);
        }
    }
    // Old catalogs predate genre tags. Only inspect requested library rows,
    // in small batches on the catalog worker, never on the playback thread.
    JSONObject albumDates(JSONArray ids,boolean finish)throws Exception{
        JSONObject dates=new JSONObject();
        for(int i=0;i<Math.min(32,ids.length());i++){
            Song t=songs.get(ids.optString(i));
            if(t==null||t.missing||t.uri.isEmpty())continue;
            if(t.releaseDate==null){
                MediaMetadataRetriever m=new MediaMetadataRetriever();
                try{m.setDataSource(ctx,Uri.parse(t.playbackUri()));t.releaseDate=MediaFacts.date(m);}
                catch(RuntimeException ignored){continue;}
                finally{try{m.release();}catch(Exception ignored){}}
            }
            dates.put(t.id,t.releaseDate);
        }
        if(finish)save();
        return dates;
    }
    JSONObject genres(JSONArray ids,boolean finish)throws Exception{
        JSONObject values=new JSONObject();
        for(int i=0;i<Math.min(ids.length(),32);i++){
            Song t=songs.get(ids.optString(i));
            if(t==null||t.missing||t.uri.isEmpty())continue;
            if(t.genre==null){
                MediaMetadataRetriever m=new MediaMetadataRetriever();
                try{
                    m.setDataSource(ctx,Uri.parse(t.playbackUri()));
                    t.genre=field(m,MediaMetadataRetriever.METADATA_KEY_GENRE,"");
                }catch(RuntimeException ignored){continue;}
                finally{try{m.release();}catch(Exception ignored){}}
            }
            values.put(t.id,t.genre);
        }
        if(finish)save();
        return values;
    }
    JSONObject findLyrics(String query)throws Exception{
        JSONArray result=new JSONArray();int failures=0;
        String q=LyricInput.searchForm(query.trim()).toLowerCase(Locale.ROOT);
        for(Song t:songs.values())if(t.uri.isEmpty()||t.revision>0)try{
            String raw=LyricInput.searchable(lyrics(t.id));
            int index=raw.toLowerCase(Locale.ROOT).indexOf(q);
            if(index>=0)result.put(new JSONObject().put("key",t.id).put("excerpt",raw.substring(Math.max(0,index-18),Math.min(raw.length(),index+q.length()+28))));
        }catch(Exception e){failures++;}
        return new JSONObject().put("hits",result).put("failed",failures).put("query",query);
    }
    JSONObject duplicates()throws Exception{
        Map<Long,List<Song>> sizes=new HashMap<>();
        int failed=0;
        for(Song t:songs.values())if(!t.uri.isEmpty()&&t.sameAs==null&&!t.missing)sizes.computeIfAbsent(t.size,k->new ArrayList<>()).add(t);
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

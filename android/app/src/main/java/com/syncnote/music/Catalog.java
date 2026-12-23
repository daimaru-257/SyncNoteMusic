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
    static final String[] VERSES={
        "<00:00.00>하루가 <00:01.50>저무는 창가에|붉은 노을이 내려앉아|저 멀리 해가 기울면|바람이 잠시 머물고|우리의 여름이 저물어|붉게 물든 바다 위로|너의 이름을 적어 봐|하나둘 길을 비추네",
        "하얀 꽃이 피어난 자리|햇살이 잠시 머물고|어제의 나를 안아 줘|너의 잔향을 따라서",
        "너와 나의 주파수|댓잎을 스치는 소리|서로의 파동이 되어|파랗게 깨어나는 밤",
        "길을 잃은 오후의 숲|나뭇잎 사이로 웃던|오래된 봄의 목소리|걷던 길을 기억해",
        "시계가 두 시를 가리켜|잠들지 못한 나의 마음|창밖에 별을 세다가|한 줄의 노래로 남겨",
        "천천히 눈을 떠봐|향긋한 차 한 잔과|조금 늦어도 좋아|우리의 느린 일요일"};
    static final class Song {
        final String id,title,artist,album,uri;
        final long duration;
        Song(String i,String t,String a,String b,String u,long d){id=i;title=t;artist=a;album=b;uri=u;duration=d;}
        JSONObject json(boolean privateData) throws Exception {
            JSONObject j=new JSONObject().put("id",id).put("title",title).put("artist",artist).put("album",album).put("duration",duration);
            if(privateData)j.put("uri",uri);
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
        for(int i=0;i<6;i++)songs.put("d"+i,new Song("d"+i,TITLES[i],ARTISTS[i],TITLES[i],"",82000));
        try{
            JSONArray items=new JSONArray(new String(db.readFully(),StandardCharsets.UTF_8));
            for(int i=0;i<items.length();i++){
                JSONObject x=items.getJSONObject(i);
                Song t=new Song(x.getString("id"),x.getString("title"),x.getString("artist"),x.getString("album"),x.getString("uri"),x.optLong("duration"));
                if(t.id.matches("[0-9a-f]{32}")){songs.put(t.id,t);order.add(t.id);identities.putIfAbsent(key(Uri.parse(t.uri)),t.id);}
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
            if(t!=null)a.put(t.json(false).put("cover",art(key).isFile()).put("lyrics",lyric(key).isFile()).put("revision",lyric(key).lastModified()));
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
        write(db,a.toString().getBytes(StandardCharsets.UTF_8));
    }
    static String nameKey(String name){
        int i=name.lastIndexOf('.');
        return (i<1?name:name.substring(0,i)).trim().toLowerCase(Locale.ROOT);
    }
    static String key(Uri uri)throws Exception{
        try{
            String document=DocumentsContract.getDocumentId(uri);
            uri=DocumentsContract.buildDocumentUri(uri.getAuthority(),document);
        }catch(IllegalArgumentException ignored){} // Non-SAF providers retain their own URI.
        byte[] b=MessageDigest.getInstance("SHA-256").digest(uri.toString().getBytes(StandardCharsets.UTF_8));
        StringBuilder s=new StringBuilder();for(int i=0;i<16;i++)s.append(String.format(Locale.ROOT,"%02x",b[i]&255));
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
    static String decode(byte[] data){
        if(data.length>=2&&((data[0]==-1&&data[1]==-2)||(data[0]==-2&&data[1]==-1)))return new String(data,StandardCharsets.UTF_16);
        try{return StandardCharsets.UTF_8.newDecoder().decode(ByteBuffer.wrap(data)).toString();}
        catch(CharacterCodingException e){return new String(data,Charset.forName("EUC-KR"));}
    }
    void importLyrics(String id,Uri uri)throws Exception{
        cacheLyrics(id,uri);
        write(new AtomicFile(manual(id)),new byte[]{1});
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
            write(file,normalized);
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
    String add(Uri uri,String name,Uri sub)throws Exception{
        if(!"content".equals(uri.getScheme()))throw new IOException();
        String canonical=key(uri),id=identities.getOrDefault(canonical,canonical);Song t=songs.get(id);
        if(t==null){
            MediaMetadataRetriever m=new MediaMetadataRetriever();
            try{
                m.setDataSource(ctx,uri);
                long len=Long.parseLong(field(m,MediaMetadataRetriever.METADATA_KEY_DURATION,"0"));
                String title=name.lastIndexOf('.')>0?name.substring(0,name.lastIndexOf('.')):name;
                t=new Song(id,field(m,MediaMetadataRetriever.METADATA_KEY_TITLE,title),field(m,MediaMetadataRetriever.METADATA_KEY_ARTIST,"알 수 없는 아티스트"),field(m,MediaMetadataRetriever.METADATA_KEY_ALBUM,"기타 앨범"),uri.toString(),len);
                try{thumbnail(id,m.getEmbeddedPicture());}catch(Exception ignored){}
            }finally{m.release();}
            songs.put(id,t);order.add(id);identities.put(canonical,id);
        }else if(!t.uri.equals(uri.toString())){
            // A file may have been re-granted via a different folder or picker.
            songs.put(id,new Song(id,t.title,t.artist,t.album,uri.toString(),t.duration));
        }
        if(sub!=null&&!manual(id).isFile())try{cacheLyrics(id,sub);}catch(Exception ignored){}
        return id;
    }
    void remove(String id)throws Exception{
        Song t=songs.get(id);if(t==null||t.uri.isEmpty())return;
        order.remove(id);songs.remove(id);identities.remove(key(Uri.parse(t.uri)),id);save();
        art(id).delete();lyric(id).delete();manual(id).delete();
        try{resolver.releasePersistableUriPermission(Uri.parse(t.uri),Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(Exception ignored){}
    }
    static final class Stats{int read,failed;String first="";}
    interface Progress{void update(int n);}
    void scan(Uri tree,Stats stats,Progress progress)throws Exception{
        ArrayDeque<String> folders=new ArrayDeque<>();Set<String> seen=new HashSet<>();
        folders.add(DocumentsContract.getTreeDocumentId(tree));
        while(!folders.isEmpty()){
            String parent=folders.remove();if(!seen.add(parent))continue;
            Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,parent);
            Map<String,Uri> subs=new HashMap<>();Map<Uri,String> tracks=new LinkedHashMap<>();
            String[] projection={"document_id","_display_name","mime_type"};
            try(Cursor c=resolver.query(children,projection,null,null,null)){
                if(c==null)throw new IOException();
                while(c.moveToNext()){
                    String id=c.getString(0),name=c.getString(1),mime=c.getString(2);
                    if(DocumentsContract.Document.MIME_TYPE_DIR.equals(mime)){folders.add(id);continue;}
                    if(name==null)continue;
                    Uri uri=DocumentsContract.buildDocumentUriUsingTree(tree,id);
                    String lower=name.toLowerCase(Locale.ROOT);
                    if(lower.endsWith(".lrc"))subs.put(nameKey(lower),uri);
                    else if(lower.matches(".*\\.(srt|vtt)$"))subs.putIfAbsent(nameKey(lower),uri);
                    else if((mime!=null&&mime.startsWith("audio/"))||lower.matches(".*\\.(mp3|wav|ogg|opus|m4a|flac|aac|webm)$"))tracks.put(uri,name);
                }
            }catch(Exception e){stats.failed++;continue;}
            for(Map.Entry<Uri,String> item:tracks.entrySet()){
                try{String id=add(item.getKey(),item.getValue(),subs.get(nameKey(item.getValue())));
                    if(stats.first.isEmpty())stats.first=id;
                    if(++stats.read%20==0)progress.update(stats.read);
                }catch(Exception e){stats.failed++;}
            }
        }
    }
}

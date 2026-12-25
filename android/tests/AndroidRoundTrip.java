package com.syncnote.music;
import java.io.*;
import android.net.Uri;
import android.graphics.Bitmap;
import android.util.Log;
import java.util.*;
import java.util.zip.*;
import org.json.*;
import java.nio.charset.StandardCharsets;

// Run on Catalog.WORK in a disposable test package only, before binding playback.
// The test package resolves display names of file:// fixtures with getLastPathSegment().
final class AndroidRoundTrip {
    static void check(boolean pass,String name)throws Exception{
        if(!pass)throw new IOException(name);
        Log.i("SyncNoteQA140","PASS "+name);
    }
    static void test(Catalog c)throws Exception{
        if(!c.ctx.getPackageName().endsWith(".qa140"))throw new IllegalStateException();
        Backup b=new Backup(c);String id="d0";
        Revisions h=new Revisions(c,id);h.clear();
        JSONArray patches=new JSONArray();
        for(String key:new String[]{id,"d1"}){
            Catalog.Song track=c.songs.get(key);
            patches.put(new JSONObject().put("id",key).put("before",new JSONObject().put("album",track.album)).put("set",new JSONObject().put("album","Batch QA")));
        }
        String before=c.songs.get(id).album;
        boolean rejected=false;
        try{c.bulkInfo(new JSONArray(patches.toString()).put(patches.getJSONObject(0)));}catch(IOException expected){rejected=true;}
        check(rejected&&c.applyInfo(c.songs.get(id)).album.equals(before),"reject repeated IDs without partial update");
        c.bulkInfo(patches);
        check(c.applyInfo(c.songs.get(id)).album.equals("Batch QA")&&c.songs.get("d1").album.equals("Batch QA"),"two track metadata commit");
        rejected=false;
        try{c.bulkInfo(patches);}catch(IOException expected){rejected=true;}
        check(rejected,"reject stale preview");
        c.updateInfo("d1",new JSONObject().put("reset",true));
        for(int n=0;n<13;n++)h.save("note "+n,n);
        for(int n=0;n<12;n++)check(h.named("version "+n,"named "+n,n),"named revision "+n);
        check(!h.named("overflow","extra",13),"named limit");
        c.updateInfo(id,new JSONObject().put("title","test").put("artist","a").put("album","b"));
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        Bitmap image=Bitmap.createBitmap(32,32,Bitmap.Config.ARGB_8888);
        image.compress(Bitmap.CompressFormat.JPEG,90,bytes);image.recycle();
        File photo=new File(c.dir,"bulk-test.jpg");
        try(FileOutputStream stream=new FileOutputStream(photo)){stream.write(bytes.toByteArray());}
        JSONArray coverIds=new JSONArray().put(id).put("d1");
        check(c.bulkArt(coverIds,Uri.fromFile(photo))==2&&c.custom(id).isFile()&&c.custom("d1").isFile(),"set covers together");
        check(c.bulkArt(coverIds,null)==2&&!c.custom(id).exists()&&!c.custom("d1").exists(),"reset covers together");
        photo.delete();
        c.installArt(id,bytes.toByteArray());
        File saved=b.save(new JSONObject().put("prefs",new JSONObject()));
        c.updateInfo(id,new JSONObject().put("reset",true));c.installArt(id,null);h.clear();
        b.prepare(Uri.fromFile(saved),0);
        b.merge(new JSONObject().put("info",true));
        check(c.songs.get(id).title.equals("test")&&!c.custom(id).exists()&&h.files().length==0,"select metadata alone");
        b.prepare(Uri.fromFile(saved),0);
        b.merge(new JSONObject().put("art",true).put("history",true));
        check(Arrays.equals(bytes.toByteArray(),new android.util.AtomicFile(c.custom(id)).readFully()),"restore cover bytes");
        check(h.files().length==24&&h.get(h.files()[12]).getInt("delta")==12&&h.get(h.files()[23]).getString("raw").equals("note 1"),"restore recent twelve revisions");
        b.prepare(Uri.fromFile(saved),0);b.merge(new JSONObject().put("history",true));
        check(h.files().length==24,"idempotent history restore");
        check(h.get(h.files()[0]).getString("name").equals("version 11"),"restore named history");
        h.removeNamed(h.date(h.files()[0]));
        check(h.files().length==23,"remove one named version");
        c.updateInfo(id,new JSONObject().put("reset",true));c.installArt(id,null);h.clear();
        File legacy=new File(c.dir,"legacy.zip");
        try(ZipOutputStream out=new ZipOutputStream(new FileOutputStream(legacy))){
            Backup.entry(out,"syncnote-1.json","{\"prefs\":{}}".getBytes(StandardCharsets.UTF_8));
            Backup.entry(out,"library.json","[]".getBytes(StandardCharsets.UTF_8));
        }
        b.prepare(Uri.fromFile(legacy),0);b.merge(new JSONObject().put("library",true));check(true,"legacy backup read");
        LyricBatch batch=new LyricBatch(c);
        JSONArray ids=new JSONArray();List<Uri> subs=new ArrayList<>();
        for(int i=1;i<=2;i++){
            String k=i==1?"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb";
            c.lyric(k).delete();c.manual(k).delete();
            Catalog.Song t=new Catalog.Song(k,"Same title","a","b","content://test/"+i,8000);
            t.fileName="Track "+i+".mp3";c.songs.put(k,t);ids.put(k);
            File f=new File(c.dir,"track "+i+".LRC");
            Catalog.write(new android.util.AtomicFile(f),("[00:01]가사 "+i).getBytes(StandardCharsets.UTF_8));
            subs.add(Uri.fromFile(f));
        }
        batch.select(ids);String summary=batch.connect(subs);
        check(summary.startsWith("2곡")&&c.lyrics(ids.getString(1)).endsWith("가사 2"),"link two local lyrics by name");
        batch.select(ids);check(batch.connect(subs).startsWith("0곡"),"skip existing connections");
        int count=batch.export(ids,new JSONObject().put(ids.getString(0),"[00:03.00]edited"));
        try(ZipFile zip=new ZipFile(batch.file("export.zip"))){
            check(count==2&&Backup.string(zip,"Track 1.lrc",1024).endsWith("edited")&&Backup.string(zip,"Track 2.lrc",1024).endsWith("가사 2"),"export original and edited lyrics");
        }
        for(int i=0;i<2;i++)c.songs.remove(ids.getString(i));
    }
}

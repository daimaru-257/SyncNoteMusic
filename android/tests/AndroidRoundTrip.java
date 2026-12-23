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
        for(int n=0;n<13;n++)h.save("note "+n,n);
        c.updateInfo(id,new JSONObject().put("title","test").put("artist","a").put("album","b"));
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        Bitmap image=Bitmap.createBitmap(32,32,Bitmap.Config.ARGB_8888);
        image.compress(Bitmap.CompressFormat.JPEG,90,bytes);image.recycle();
        c.installArt(id,bytes.toByteArray());
        File saved=b.save(new JSONObject().put("prefs",new JSONObject()));
        c.updateInfo(id,new JSONObject().put("reset",true));c.installArt(id,null);h.clear();
        b.prepare(Uri.fromFile(saved),0);
        b.merge(new JSONObject().put("info",true));
        check(c.songs.get(id).title.equals("test")&&!c.custom(id).exists()&&h.files().length==0,"select metadata alone");
        b.prepare(Uri.fromFile(saved),0);
        b.merge(new JSONObject().put("art",true).put("history",true));
        check(Arrays.equals(bytes.toByteArray(),new android.util.AtomicFile(c.custom(id)).readFully()),"restore cover bytes");
        check(h.files().length==12&&h.get(h.files()[0]).getInt("delta")==12&&h.get(h.files()[11]).getString("raw").equals("note 1"),"restore recent twelve revisions");
        b.prepare(Uri.fromFile(saved),0);b.merge(new JSONObject().put("history",true));
        check(h.files().length==12,"idempotent history restore");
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

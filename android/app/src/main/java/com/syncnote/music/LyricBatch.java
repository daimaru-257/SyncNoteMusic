package com.syncnote.music;

import android.net.Uri;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.*;
import org.json.*;

final class LyricBatch {
    final Catalog library;
    LyricBatch(Catalog c){library=c;}
    File file(String name){return new File(library.ctx.getCacheDir(),"lyrics-"+name);}
    static String stem(String file,String title){
        int dot=file.lastIndexOf('.');
        return (dot>0?file.substring(0,dot):file.isEmpty()?title:file).trim();
    }
    static String base(Catalog.Song t){return stem(t.fileName,t.title);}
    static <T> void unique(Map<String,T> items,String name,T value){
        String k=java.text.Normalizer.normalize(name,java.text.Normalizer.Form.NFC).toLowerCase(Locale.ROOT);
        items.put(k,items.containsKey(k)?null:value);
    }
    void select(JSONArray ids)throws Exception{
        Catalog.write(new AtomicFile(file("selection")),ids.toString().getBytes(StandardCharsets.UTF_8));
    }
    String connect(List<Uri> files)throws Exception{
        AtomicFile selection=new AtomicFile(file("selection"));
        JSONArray ids=new JSONArray(new String(selection.readFully(),StandardCharsets.UTF_8));selection.delete();
        Map<String,Catalog.Song> songs=new HashMap<>();
        Map<String,Uri> subs=new HashMap<>();
        for(int i=0;i<ids.length();i++){
            Catalog.Song t=library.songs.get(ids.getString(i));
            if(t!=null&&!t.uri.isEmpty())unique(songs,base(t),t);
        }
        for(Uri uri:files){
            String name=library.display(uri);
            if(name!=null&&name.toLowerCase(Locale.ROOT).matches(".+\\.(lrc|srt|vtt|ttml)"))unique(subs,stem(name,""),uri);
        }
        int linked=0,failed=0;
        for(String key:songs.keySet()){
            Catalog.Song t=songs.get(key);Uri uri=subs.get(key);
            if(t==null||uri==null||library.lyric(t.id).exists())continue;
            try{
                library.cacheLyrics(t.id,uri);
                Catalog.write(new AtomicFile(library.manual(t.id)),new byte[]{1});linked++;
            }catch(Exception e){failed++;}
        }
        if(linked>0)library.save();
        return linked+"곡 연결 · "+(ids.length()-linked-failed)+"곡 건너뜀 · "+failed+"곡 실패";
    }
    int export(JSONArray ids,JSONObject edits)throws Exception{
        int count=0;long total=0;Set<String> names=new HashSet<>(),written=new HashSet<>();
        try(ZipOutputStream out=new ZipOutputStream(new BufferedOutputStream(new FileOutputStream(file("export.zip"))))){
            for(int i=0;i<ids.length();i++){
                String id=ids.getString(i);Catalog.Song t=library.songs.get(id);if(t==null||!written.add(id))continue;
                String raw=edits.has(id)?edits.getString(id):library.lyrics(id);
                if(raw.trim().isEmpty())continue;
                String ext=raw.trim().matches("(?is)^(?:<\\?xml\\b.*?\\?>\\s*)?<(?:\\w+:)?tt[\\s>].*")?".ttml":raw.trim().startsWith("WEBVTT")?".vtt":raw.contains(" --> ")?".srt":".lrc";
                String name=base(t).replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]","_");
                if(name.isEmpty())name="lyrics";
                if(name.length()>70)name=name.substring(0,70);
                String safe=name;
                for(int n=2;!names.add(safe.toLowerCase(Locale.ROOT));n++)safe=name+" ("+n+")";
                byte[] data=raw.getBytes(StandardCharsets.UTF_8);total+=data.length;
                if(data.length>LyricInput.LIMIT)throw new IOException("2MB");
                if(total>128L*Backup.MB)throw new IOException();
                Backup.entry(out,safe+ext,data);count++;
            }
        }
        return count;
    }
}

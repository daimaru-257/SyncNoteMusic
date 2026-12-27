package com.syncnote.music;

import android.util.AtomicFile;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.*;

// Per-song snapshots live outside the WebView quota. Only used on Catalog.WORK.
final class Revisions {
    final File folder;
    Revisions(Catalog catalog,String id){
        if(!id.matches("d[0-5]|[0-9a-f]{32}"))throw new IllegalArgumentException();
        folder=new File(catalog.dir,"revisions/"+id);
    }
    File[] files(){
        File[] entries=folder.listFiles((dir,name)->name.matches("[0-9]{13}\\.gz"));
        if(entries==null)return new File[0];
        Arrays.sort(entries,Collections.reverseOrder());return entries;
    }
    long date(File f){return Long.parseLong(f.getName().substring(0,13));}
    JSONObject get(File f)throws Exception{
        try(InputStream in=new GZIPInputStream(new FileInputStream(f))){
            return new JSONObject(new String(Backup.read(in,24*1024*1024),StandardCharsets.UTF_8));
        }
    }
    JSONObject get(long date)throws Exception{
        for(File f:files())if(date(f)==date)return get(f);
        throw new IOException();
    }
    void save(String raw,int delta)throws Exception{
        if(raw.length()>3000000)throw new IOException();
        folder.mkdirs();File[] prev=files();long now=System.currentTimeMillis();
        if(prev.length>0)now=Math.max(now,date(prev[0])+1);
        JSONObject o=new JSONObject().put("raw",raw).put("delta",delta).put("when",now);
        install(o);
    }
    boolean named(String name,String raw,int delta)throws Exception{
        name=name.trim();
        if(name.isEmpty()||name.length()>60||raw.length()>3000000)throw new IOException();
        File[] prev=files();int count=0;
        for(File f:prev)if(!get(f).optString("name","").isEmpty())count++;
        if(count>=12)return false;
        long now=System.currentTimeMillis();
        if(prev.length>0)now=Math.max(now,date(prev[0])+1);
        install(new JSONObject().put("name",name).put("when",now).put("raw",raw).put("delta",delta));
        return true;
    }
    void removeNamed(long when)throws Exception{
        for(File f:files())if(date(f)==when&&!get(f).optString("name","").isEmpty()){
            if(!f.delete())throw new IOException();return;
        }
        throw new IOException();
    }
    // A timestamp is a storage slot, not proof that two edits are identical.
    // Keep the source time when moving an edit so repeat imports are idempotent.
    void merge(JSONObject incoming)throws Exception{
        long requested=incoming.getLong("when");
        long source=incoming.optLong("sourceWhen",requested);
        if(source<1000000000000L||source>9999999999900L)source=requested;
        String name=incoming.optString("name","");
        int named=0;
        for(File f:files()){
            long saved=date(f);
            JSONObject local=get(f);
            if(!local.optString("name","").isEmpty())named++;
            if(local.optLong("sourceWhen",saved)==source &&
               name.equals(local.optString("name","")) &&
               incoming.getInt("delta")==local.getInt("delta") &&
               incoming.getString("raw").equals(local.getString("raw")))return;
        }
        if(!name.isEmpty()&&named>=12)throw new Backup.HistoryFull();
        long target=requested;
        while(new File(folder,target+".gz").exists()){
            if(++target>9999999999900L)throw new Backup.HistoryFull();
        }
        if(target!=requested)incoming.put("sourceWhen",source).put("when",target);
        install(incoming);
    }
    void install(JSONObject o)throws Exception{
        folder.mkdirs();
        long now=o.getLong("when");
        if(new File(folder,now+".gz").exists())return;
        ByteArrayOutputStream bytes=new ByteArrayOutputStream();
        try(GZIPOutputStream gzip=new GZIPOutputStream(bytes)){gzip.write(o.toString().getBytes(StandardCharsets.UTF_8));}
        Catalog.write(new AtomicFile(new File(folder,now+".gz")),bytes.toByteArray());
        File[] stored=files();
        if(stored.length>12){
            int autoCount=0;
            for(File f:stored)if(get(f).optString("name","").isEmpty()&&++autoCount>12)f.delete();
        }
    }
    JSONArray list()throws Exception{
        JSONArray out=new JSONArray();
        for(File f:files())try{
            JSONObject o=get(f);String text=o.getString("raw");
            out.put(o.put("raw",text.substring(0,Math.min(250,text.length()))));
        }catch(Exception ignored){}
        return out;
    }
    void clear(){for(File f:files())f.delete();folder.delete();}
}

package com.syncnote.music;

import android.net.Uri;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.zip.*;
import org.json.*;

// Called only from Catalog.WORK. A rotating pair leaves the last good file intact on failure.
final class Backup {
    static final int MB=1024*1024;
    final Catalog catalog;
    final File[] slots;
    Backup(Catalog c){
        catalog=c;
        slots=new File[]{new File(c.dir,"snapshot-a.zip"),new File(c.dir,"snapshot-b.zip")};
    }
    int latest(){return slots[1].lastModified()>slots[0].lastModified()?1:0;}
    JSONArray dates(){
        int i=latest();return new JSONArray().put(slots[i].lastModified()).put(slots[1-i].lastModified());
    }
    static void entry(ZipOutputStream out,String name,byte[] data)throws Exception{
        out.putNextEntry(new ZipEntry(name));out.write(data);out.closeEntry();
    }
    static byte[] read(InputStream in,int limit)throws IOException{
        try(ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buffer=new byte[16384];int n;
            while((n=in.read(buffer))!=-1){
                if(n+out.size()>limit)throw new IOException();
                out.write(buffer,0,n);
            }
            return out.toByteArray();
        }
    }
    File save(JSONObject values)throws Exception{
        byte[] state=values.toString().getBytes(StandardCharsets.UTF_8);
        if(state.length>20*MB)throw new IOException();
        File dest=slots[1-latest()];
        AtomicFile file=new AtomicFile(dest);FileOutputStream stream=file.startWrite();
        try{
            try(ZipOutputStream zip=new ZipOutputStream(new BufferedOutputStream(stream)){
                @Override public void close()throws IOException{finish();flush();def.end();}
            }){
                zip.setLevel(1);
                entry(zip,"syncnote-1.json",state);
                byte[] data=catalog.db.getBaseFile().exists()?catalog.db.readFully():new byte[]{91,93};
                if(data.length>32*MB)throw new IOException();
                entry(zip,"library.json",data);
                long total=0;
                for(Catalog.Song t:catalog.songs.values()){
                    if(t.edited){
                        byte[] info=new JSONObject().put("title",t.title).put("artist",t.artist).put("album",t.album).toString().getBytes(StandardCharsets.UTF_8);
                        entry(zip,t.id+".info",info);total+=info.length;
                    }
                    if(catalog.custom(t.id).isFile()){
                        byte[] jpg=new AtomicFile(catalog.custom(t.id)).readFully();
                        if(jpg.length>4*MB)throw new IOException();
                        entry(zip,t.id+".jpg",jpg);total+=jpg.length;
                    }
                    Revisions history=new Revisions(catalog,t.id);
                    if(history.folder.isDirectory())for(File f:history.files()){
                        byte[] revision=history.get(f).toString().getBytes(StandardCharsets.UTF_8);
                        entry(zip,t.id+"-"+history.date(f)+".rev",revision);total+=revision.length;
                    }
                    if(total>128L*MB)throw new IOException();
                }
                for(Catalog.Song t:catalog.songs.values())if(t.revision>0||t.uri.isEmpty()&&catalog.lyric(t.id).isFile()){
                    byte[] lyric=new AtomicFile(catalog.lyric(t.id)).readFully();
                    total+=lyric.length;if(total>128L*MB||lyric.length>4*MB)throw new IOException();
                    entry(zip,t.id+(catalog.manual(t.id).exists()?".manual":".lrc"),lyric);
                }
            }
            file.finishWrite(stream);return dest;
        }catch(Exception e){file.failWrite(stream);throw e;}
    }
    File pending(){return new File(catalog.ctx.getCacheDir(),"restore.zip");}
    JSONObject prepare(Uri uri,int index)throws Exception{
        int last=latest();
        try(InputStream in=uri!=null?catalog.resolver.openInputStream(uri):new FileInputStream(slots[index==1?1-last:last]);
            OutputStream out=new FileOutputStream(pending())){
            copy(in,out);
        }
        try(ZipFile zip=new ZipFile(pending())){
            JSONObject values=new JSONObject(string(zip,"syncnote-1.json",20*MB));
            JSONArray songs=new JSONArray(string(zip,"library.json",32*MB));
            Set<String> seen=new HashSet<>();
            for(int i=0;i<songs.length();i++){
                JSONObject obj=songs.getJSONObject(i);String id=obj.getString("id");
                Uri u=Uri.parse(obj.getString("uri"));
                if(!id.matches("[a-f0-9]{32}")||!seen.add(id)||!"content".equals(u.getScheme())||u.getAuthority()==null)throw new IOException();
                obj.getString("title");obj.getString("artist");obj.getString("album");Catalog.root(u);
            }
            long total=0;
            Set<String> names=new HashSet<>();
            Map<String,Integer> counts=new HashMap<>();
            Enumeration<? extends ZipEntry> all=zip.entries();
            while(all.hasMoreElements()){
                ZipEntry e=all.nextElement();String n=e.getName();
                if(!names.add(n))throw new IOException();
                if(n.equals("syncnote-1.json")||n.equals("library.json"))continue;
                if(!n.matches("([a-f0-9]{32}|d[0-5])(\\.(manual|lrc|jpg|info)|-[0-9]{13}\\.rev)"))throw new IOException();
                String key=n.split("[-.]")[0];
                if(key.length()>2&&!seen.contains(key))throw new IOException();
                boolean revision=n.endsWith(".rev");
                byte[] data=bytes(zip,e,revision?24*MB:n.endsWith(".info")?8192:4*MB);
                total+=data.length;if(total>128L*MB)throw new IOException();
                if(revision){
                    JSONObject v=new JSONObject(new String(data,StandardCharsets.UTF_8));
                    String label=v.optString("name","");
                    if(label.length()>60)throw new IOException();
                    String bucket=key+(label.isEmpty()?"/auto":"/named");
                    int count=counts.getOrDefault(bucket,0)+1;counts.put(bucket,count);
                    long date=v.getLong("when");
                    if(count>12||!n.equals(key+"-"+date+".rev")||date>9999999999900L||v.getString("raw").length()>3000000)throw new IOException();
                    v.getInt("delta");
                }else if(n.endsWith(".info")){
                    JSONObject obj=new JSONObject(new String(data,StandardCharsets.UTF_8));
                    if(obj.has("reset"))throw new IOException();
                    for(String k:new String[]{"title","artist","album"}){
                        String value=obj.getString(k).trim();
                        if(value.isEmpty()||value.length()>250)throw new IOException();
                    }
                }else if(n.endsWith(".jpg")){
                    android.graphics.BitmapFactory.Options o=new android.graphics.BitmapFactory.Options();o.inJustDecodeBounds=true;
                    android.graphics.BitmapFactory.decodeByteArray(data,0,data.length,o);
                    if(!"image/jpeg".equals(o.outMimeType)||o.outWidth<1||o.outHeight<1||Math.max(o.outWidth,o.outHeight)>1202)throw new IOException();
                }
            }
            return new JSONObject().put("values",values).put("songs",songs.length());
        }
    }
    static byte[] bytes(ZipFile zip,ZipEntry e,int max)throws Exception{
        try(InputStream in=zip.getInputStream(e)){
            byte[] data=read(in,max);
            CRC32 sum=new CRC32();sum.update(data);
            if(sum.getValue()!=e.getCrc())throw new IOException();
            return data;
        }
    }
    static String string(ZipFile zip,String name,int max)throws Exception{
        return new String(bytes(zip,zip.getEntry(name),max),StandardCharsets.UTF_8);
    }
    void merge(JSONObject parts)throws Exception{
        try(ZipFile zip=new ZipFile(pending())){
            JSONArray list=new JSONArray(string(zip,"library.json",32*MB));
            // Check all version slots before changing the library. Never evict a named edit on merge.
            if(parts.optBoolean("history")){
                Map<String,Integer> sizes=new HashMap<>();
                Enumeration<? extends ZipEntry> entries=zip.entries();
                while(entries.hasMoreElements()){
                    String name=entries.nextElement().getName();if(!name.endsWith(".rev"))continue;
                    String id=name.substring(0,name.indexOf('-'));
                    Revisions h=new Revisions(catalog,id);
                    if(new File(h.folder,name.substring(id.length()+1,name.length()-4)+".gz").exists())continue;
                    if(new JSONObject(string(zip,name,24*MB)).optString("name","").isEmpty())continue;
                    int size=sizes.getOrDefault(id,-1);
                    if(size<0){
                        size=0;
                        for(File f:h.files())if(!h.get(f).optString("name","").isEmpty())size++;
                    }
                    if(++size>12)throw new IOException("Too many named versions");
                    sizes.put(id,size);
                }
            }
            if(parts.optBoolean("library"))catalog.merge(list);
            if(parts.optBoolean("history")){
                Enumeration<? extends ZipEntry> all=zip.entries();
                while(all.hasMoreElements()){
                    String n=all.nextElement().getName();if(!n.endsWith(".rev"))continue;
                    String id=n.substring(0,n.indexOf('-'));
                    if(catalog.songs.containsKey(id))new Revisions(catalog,id).install(new JSONObject(string(zip,n,24*MB)));
                }
            }
            for(Catalog.Song t:catalog.songs.values()){
                if(parts.optBoolean("info")&&zip.getEntry(t.id+".info")!=null)
                    catalog.updateInfo(t.id,new JSONObject(string(zip,t.id+".info",8192)));
                ZipEntry jpg=zip.getEntry(t.id+".jpg");
                if(parts.optBoolean("art")&&jpg!=null)catalog.installArt(t.id,bytes(zip,jpg,4*MB));
                if(!parts.optBoolean("lyrics"))continue;
                ZipEntry entry=zip.getEntry(t.id+".manual");
                boolean manual=entry!=null;
                if(!manual)entry=zip.getEntry(t.id+".lrc");
                if(entry==null||catalog.lyric(t.id).exists())continue;
                Catalog.write(new AtomicFile(catalog.lyric(t.id)),bytes(zip,entry,4*MB));
                if(manual)Catalog.write(new AtomicFile(catalog.manual(t.id)),new byte[]{1});
                t.revision=catalog.lyric(t.id).lastModified();
            }
            catalog.save();
        }finally{pending().delete();}
    }
    static void copy(InputStream in,OutputStream out)throws IOException{
        if(in==null||out==null)throw new IOException();
        byte[] bytes=new byte[65536];int n;long size=0;
        while((n=in.read(bytes))!=-1){
            size+=n;if(size>200L*MB)throw new IOException();out.write(bytes,0,n);
        }
        out.flush();
    }
}

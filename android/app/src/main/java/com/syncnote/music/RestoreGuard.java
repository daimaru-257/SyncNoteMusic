package com.syncnote.music;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.AtomicFile;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;
import org.json.*;

// Run only on Catalog.WORK. Publish the complete before-image first. The
// SQLite transaction that replaces the user's records is the commit point.
final class RestoreGuard {
    private final Context ctx;
    private final File dir,active,staging;
    RestoreGuard(Context context,File music){
        ctx=context;dir=music;
        active=new File(ctx.getFilesDir(),"restore-active");
        staging=new File(ctx.getFilesDir(),"restore-stage");
    }
    private static void clear(File f)throws IOException{
        if(!f.exists())return;
        if(f.isDirectory()){
            File[] files=f.listFiles();
            if(files==null)throw new IOException();
            for(File child:files)clear(child);
        }
        if(!f.delete())throw new IOException();
    }
    // Only app-private records modified by Backup.merge. Never touch media,
    // original artwork, or either rotating backup.
    private List<String> paths()throws IOException{
        List<String> names=new ArrayList<>();
        File[] files=dir.listFiles();
        if(files==null)throw new IOException();
        for(File f:files){
            String name=f.getName();
            if(name.matches("index[.]json|(?:d[0-5]|[a-f0-9]{32})[.](?:custom[.]jpg|lrc|manual)"))names.add(name);
            if(!name.equals("revisions"))continue;
            File[] folders=f.listFiles();if(folders==null)throw new IOException();
            for(File folder:folders){
                if(!folder.getName().matches("d[0-5]|[a-f0-9]{32}"))continue;
                File[] versions=folder.listFiles();if(versions==null)throw new IOException();
                for(File v:versions)if(v.getName().matches("[0-9]{13}[.]gz"))
                    names.add("revisions/"+folder.getName()+"/"+v.getName());
            }
        }
        return names;
    }
    private static void copy(File src,File dst)throws IOException{
        dst.getParentFile().mkdirs();
        AtomicFile af=new AtomicFile(dst);
        try(InputStream in=new AtomicFile(src).openRead()){
            FileOutputStream out=af.startWrite();
            try{
                byte[] b=new byte[32768];int n;
                while((n=in.read(b))!=-1)out.write(b,0,n);
                out.getFD().sync();af.finishWrite(out);
            }catch(IOException e){af.failWrite(out);throw e;}
        }
        if(dst.length()!=src.length())throw new IOException();
        dst.setLastModified(src.lastModified());
    }
    private SharedPreferences prefs(String name){return ctx.getSharedPreferences(name,0);}
    String begin() throws Exception {return begin(null);}
    String begin(File point) throws Exception {
        if(active.exists())throw new IOException("unfinished restore");
        clear(staging);if(!staging.mkdirs())throw new IOException();
        String token=UUID.randomUUID().toString();
        try{
            List<String> files=paths();
            JSONObject info=new JSONObject().put("token",token).put("files",new JSONArray(files))
                .put("track",new JSONObject(prefs("track-info").getAll()));
            for(String key:new String[]{"trees","excluded"})
                info.put(key,new JSONArray(prefs("sources").getStringSet(key,Collections.emptySet())));
            for(String path:files)copy(new File(dir,path),new File(staging,path));
            Catalog.write(new AtomicFile(new File(staging,"state")),info.toString().getBytes(StandardCharsets.UTF_8));
            if(point!=null&&!point.renameTo(new File(staging,"before.zip")))throw new IOException();
            if(!new File(staging,"state").isFile()||!staging.renameTo(active))throw new IOException();
            return token;
        }catch(Exception e){clear(staging);throw e;}
    }
    void recover() throws Exception {
        if(staging.exists())clear(staging);
        if(!active.isDirectory())return;
        JSONObject state=new JSONObject(new String(new AtomicFile(new File(active,"state")).readFully(),StandardCharsets.UTF_8));
        if(!UserRecords.get(ctx).completed(state.getString("token"))){
            Set<String> previous=new HashSet<>();
            JSONArray files=state.getJSONArray("files");
            for(int i=0;i<files.length();i++)previous.add(files.getString(i));
            for(String path:paths())if(!previous.contains(path))new AtomicFile(new File(dir,path)).delete();
            for(String path:previous)copy(new File(active,path),new File(dir,path));
            JSONObject data=state.getJSONObject("track");
            SharedPreferences.Editor track=prefs("track-info").edit().clear();
            for(Iterator<String> it=data.keys();it.hasNext();){
                String key=it.next();track.putString(key,data.getString(key));
            }
            SharedPreferences.Editor sources=prefs("sources").edit();
            for(String key:new String[]{"trees","excluded"}){
                Set<String> set=new HashSet<>();JSONArray entries=state.getJSONArray(key);
                for(int i=0;i<entries.length();i++)set.add(entries.getString(i));
                sources.putStringSet(key,set);
            }
            if(!track.commit()||!sources.commit())throw new IOException();
        }
        else publish();
        finish();
    }
    // The presence of before.zip makes promotion retryable after a restart.
    // Renaming on the same filesystem also consumes the marker atomically.
    private void publish()throws IOException{
        File point=new File(active,"before.zip");
        if(!point.isFile())return;
        File a=new File(dir,"snapshot-a.zip"),b=new File(dir,"snapshot-b.zip");
        long latest=Math.max(a.lastModified(),b.lastModified());
        if(point.lastModified()<=latest&&!point.setLastModified(latest+1))throw new IOException();
        java.nio.file.Files.move(point.toPath(),(a.lastModified()<b.lastModified()?a:b).toPath(),
            java.nio.file.StandardCopyOption.ATOMIC_MOVE,java.nio.file.StandardCopyOption.REPLACE_EXISTING);
    }
    void commit()throws IOException{publish();finish();}
    void finish()throws IOException{
        if(!active.renameTo(staging))throw new IOException();
        clear(staging);
    }
}

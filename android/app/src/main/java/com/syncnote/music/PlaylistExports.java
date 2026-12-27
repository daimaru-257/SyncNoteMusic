package com.syncnote.music;
import android.os.Bundle;
import java.io.*;
import java.util.UUID;

// Accessed only on the activity's main thread. A result consumes its own token once.
final class PlaylistExports {
    private static final int FIRST=4096, LIMIT=8192;
    private final Bundle tokens=new Bundle();
    private int next=FIRST;
    static boolean owns(int code){return code>=FIRST&&code<LIMIT;}
    int allocate()throws IOException{
        for(int i=FIRST;i<LIMIT;i++){
            int code=next++;
            if(next==LIMIT)next=FIRST;
            String key=Integer.toString(code);
            if(tokens.containsKey(key))continue;
            tokens.putString(key,UUID.randomUUID().toString());
            return code;
        }
        throw new IOException("Too many pending exports");
    }
    File file(File cache,int code){
        String token=tokens.getString(Integer.toString(code));
        return token!=null&&token.matches("[0-9a-f-]{36}")?new File(cache,"playlist-"+token+".m3u8"):null;
    }
    File take(File cache,int code){
        File result=file(cache,code);
        tokens.remove(Integer.toString(code));
        return result;
    }
    void save(Bundle out){
        out.putBundle("playlistExports",new Bundle(tokens));
        out.putInt("nextPlaylist",next);
    }
    void restore(Bundle in){
        Bundle saved=in.getBundle("playlistExports");
        if(saved!=null)tokens.putAll(saved);
        int code=in.getInt("nextPlaylist",FIRST);
        next=owns(code)?code:FIRST;
    }
}

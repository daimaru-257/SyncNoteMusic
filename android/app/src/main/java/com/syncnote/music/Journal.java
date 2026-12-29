package com.syncnote.music;
import android.content.*;
import android.os.Build;
import org.json.*;

final class Journal {
    static synchronized void record(Context c,String code){
        try{
            SharedPreferences p=c.getSharedPreferences("diagnostics",0);
            JSONArray log=new JSONArray(p.getString("events","[]"));
            while(log.length()>=80)log.remove(0);
            log.put(new JSONObject().put("time",System.currentTimeMillis()).put("event",code));
            p.edit().putString("events",log.toString()).apply();
        }catch(Exception ignored){}
    }
    static JSONObject report(Catalog c)throws Exception{
        int missing=0;
        for(Catalog.Song s:c.songs.values())if(s.missing)missing++;
        return new JSONObject().put("version","4.3.24").put("sdk",Build.VERSION.SDK_INT)
            .put("songs",c.songs.size()-6).put("unavailable",missing).put("folders",c.roots.size())
            .put("artCacheBytes",c.images.size()).put("cacheHits",c.images.hitCount())
            .put("events",new JSONArray(c.ctx.getSharedPreferences("diagnostics",0).getString("events","[]")));
    }
}

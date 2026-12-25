package com.syncnote.music;
import android.content.*;
import android.content.res.AssetFileDescriptor;
import android.media.*;
import android.media.audiofx.*;
import android.net.Uri;
import android.os.*;
import java.nio.*;
import java.util.concurrent.*;
import org.json.*;

final class Sound {
    static final ExecutorService ANALYSIS=Executors.newSingleThreadExecutor();
    static final int[] HZ={60,230,910,3600,14000};
    final Playback service;
    final SharedPreferences cache;
    final SharedPreferences trims;
    void setTrims(JSONObject values){
        SharedPreferences.Editor editor=trims.edit().clear();
        java.util.Iterator<String> keys=values.keys();
        while(keys.hasNext()){
            String k=keys.next();int db=values.optInt(k);
            if(db!=0&&db>=-18&&db<=6&&k.matches("d[0-5]|[a-f0-9]{32}"))editor.putInt(k,db);
        }
        editor.apply();
    }
    final int[] bands=new int[5];
    boolean normalize,enabled;
    int seconds;
    Sound(Playback s){
        trims=s.getSharedPreferences("song-trims",0);
        service=s;cache=s.getSharedPreferences("sound",0);
        normalize=cache.getBoolean("level",false);enabled=cache.getBoolean("eq",false);
        seconds=cache.getInt("fade",0);
        for(int i=0;i<5;i++)bands[i]=cache.getInt("b"+i,0);
    }
    void set(JSONObject obj){
        normalize=obj.optBoolean("level");enabled=obj.optBoolean("eq");
        seconds=Math.max(-1,Math.min(10,obj.optInt("fade")));
        SharedPreferences.Editor e=cache.edit().putBoolean("level",normalize).putBoolean("eq",enabled).putInt("fade",seconds);
        JSONArray values=obj.optJSONArray("bands");
        if(values!=null)for(int i=0;i<5;i++){
            bands[i]=Math.max(-10,Math.min(10,values.optInt(i,0)));e.putInt("b"+i,bands[i]);
        }
        e.apply();
    }
    JSONObject json()throws Exception{
        return new JSONObject().put("eq",enabled).put("level",normalize).put("fade",seconds).put("bands",new JSONArray(bands));
    }
    final class Channel {
        final MediaPlayer player;
        final Catalog.Song song;
        final String key;
        Equalizer eq;
        LoudnessEnhancer boost;
        float attenuation=1;
        void adjust(){
            if(boost!=null){boost.release();boost=null;}
            int db=trims.getInt(song.id,0);
            attenuation=(float)Math.pow(10.0,Math.min(0,db)/20.0);
            if(db<=0)return;
            try{
                boost=new LoudnessEnhancer(player.getAudioSessionId());
                boost.setTargetGain(db*100);
                if(boost.setEnabled(true)!=AudioEffect.SUCCESS)throw new IllegalStateException();
            }catch(Exception e){
                if(boost!=null){boost.release();boost=null;}
                if(player==service.player)service.error("이 기기는 양수 음량 보정을 지원하지 않아 기본 음량으로 재생합니다.");
            }
        }
        float adjustedGain(){return gain*attenuation;}
        volatile boolean closed;
        boolean analyzing;
        float gain=1;
        Channel(MediaPlayer media,Catalog.Song track){
            player=media;song=track;key="rms."+song.id+"."+song.modified+"."+song.size;
        }
        void configure(){
            adjust();
            if(eq!=null){eq.release();eq=null;}
            if(enabled)try{
                eq=new Equalizer(0,player.getAudioSessionId());
                short[] range=eq.getBandLevelRange();
                for(short i=0;i<eq.getNumberOfBands();i++){
                    double hz=eq.getCenterFreq(i)/1000.0;
                    int best=0;
                    for(int j=1;j<5;j++)if(Math.abs(Math.log(hz/HZ[j]))<Math.abs(Math.log(hz/HZ[best])))best=j;
                    eq.setBandLevel(i,(short)Math.max(range[0],Math.min(range[1],bands[best]*100)));
                }
                if(eq.setEnabled(true)!=AudioEffect.SUCCESS)throw new IllegalStateException();
            }catch(Exception e){
                if(eq!=null){eq.release();eq=null;}
                if(player==service.player)service.error("이 기기의 이퀄라이저를 사용할 수 없습니다.");
            }
            gain=normalize?cache.getFloat(key,1f):1;
            if(normalize&&!cache.contains(key)&&!analyzing){
                analyzing=true;
                ANALYSIS.execute(()->{
                    if(closed)return;
                    try{
                        float factor=analyze();
                        cache.edit().putFloat(key,factor).apply();
                        service.h.post(()->{
                            analyzing=false;
                            if(closed||!normalize)return;
                            gain=factor;service.volumes();
                        });
                    }catch(Exception ex){
                        service.h.post(()->{analyzing=false;if(!closed&&player==service.player&&normalize)service.error("음량 분석을 지원하지 않는 곡입니다.");});
                    }
                });
            }
        }
        void close(){closed=true;if(eq!=null)eq.release();if(boost!=null)boost.release();}
        // Decode an excerpt away from typical silent intros. Never boost above the source volume.
        float analyze()throws Exception{
            Pcm region=Pcm.read(service,song,Math.max(0,song.duration)*35/100,6000,0,()->closed);
            return level(region.sum,(int)region.count);
        }
    }
    static float level(double sum,int count){return (float)Math.max(.1,Math.min(1,.10/Math.sqrt(sum/count)));}
}

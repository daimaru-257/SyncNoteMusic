package com.syncnote.music;
import android.app.*;
import android.os.*;
import android.content.*;
import android.content.res.AssetFileDescriptor;
import android.media.*;
import android.media.session.*;
import android.net.Uri;
import org.json.*;
import java.util.*;

public final class Playback extends Service {
    static final int NOTICE=46;
    static final String CHANNEL="music";
    final class Connection extends Binder{Playback get(){return Playback.this;}}
    final Connection connection=new Connection();
    interface Listener{void changed(boolean full);void error(String message);}
    Listener listener;
    final Handler h=new Handler(Looper.getMainLooper());
    Catalog library;
    SharedPreferences prefs;
    AudioManager audio;
    AudioFocusRequest focus;
    MediaSession session;
    NotificationManager notices;
    MediaPlayer player,nextPlayer;
    String nextId="",route="",routeLabel="재생 시 출력 기기를 확인합니다";
    boolean linked,shuffled,queueDirty=true;
    final ArrayList<String> linear=new ArrayList<>();
    final ArrayList<String> queue=new ArrayList<>();
    String id="";
    int initial,repeat,a=-1,b=-1;
    long sleepEnd,storedAt;
    float speed=1;
    boolean ready,want,foreground,interrupted;
    final AudioAttributes attrs=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    final BroadcastReceiver noisy=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent i){if(AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(i.getAction()))pause();}
    };
    @Override public IBinder onBind(Intent i){return connection;}
    @Override public void onCreate(){
        super.onCreate();library=Catalog.get(this);prefs=getSharedPreferences("transport",0);
        audio=getSystemService(AudioManager.class);notices=getSystemService(NotificationManager.class);
        notices.createNotificationChannel(new NotificationChannel(CHANNEL,"음악 재생",NotificationManager.IMPORTANCE_LOW));
        id=prefs.getString("song","");if(!library.songs.containsKey(id))id="";
        initial=prefs.getInt("position",0);repeat=prefs.getInt("repeat",0);speed=prefs.getFloat("speed",1);
        for(String key:prefs.getString("queue","").split(","))if(library.songs.containsKey(key))queue.add(key);
        if(!id.isEmpty()&&!queue.contains(id))queue.add(id);
        shuffled=prefs.getBoolean("shuffled",false);
        if(shuffled){
            Set<String> remaining=new LinkedHashSet<>(queue);
            for(String k:prefs.getString("linear","").split(","))if(remaining.remove(k))linear.add(k);
            linear.addAll(remaining);
        }
        a=prefs.getInt("a",-1);b=prefs.getInt("b",-1);
        focus=new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN).setAudioAttributes(attrs)
            .setOnAudioFocusChangeListener(change->{
                if(change==AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK){if(player!=null&&ready)player.setVolume(.24f,.24f);}
                else if(change==AudioManager.AUDIOFOCUS_GAIN){
                    if(player!=null&&ready)player.setVolume(1,1);
                    if(interrupted){interrupted=false;play();}
                }else if(change==AudioManager.AUDIOFOCUS_LOSS_TRANSIENT){if(want){pauseInternal(false);interrupted=true;}}
                else if(change==AudioManager.AUDIOFOCUS_LOSS)pause();
            },h).build();
        session=new MediaSession(this,"SyncNote");
        session.setCallback(new MediaSession.Callback(){
            @Override public void onPlay(){play();}
            @Override public void onPause(){pause();}
            @Override public void onStop(){stopPlayback();}
            @Override public void onSkipToNext(){skip(1,false);}
            @Override public void onSkipToPrevious(){skip(-1,false);}
            @Override public void onSeekTo(long ms){seek((int)ms);}
        },h);
        IntentFilter f=new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(noisy,f,RECEIVER_NOT_EXPORTED);else registerReceiver(noisy,f);
        h.post(tick);
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        String cmd=intent==null?"":intent.getAction();
        if("stop".equals(cmd)){stopPlayback();return START_NOT_STICKY;}
        if("pause".equals(cmd))pause();
        else if("next".equals(cmd))skip(1,false);
        else if("prev".equals(cmd))skip(-1,false);
        else if("open".equals(cmd))load(intent.getStringExtra("id"),true,0);
        else if("play".equals(cmd))play();
        return START_NOT_STICKY;
    }
    int position(){
        if(ready&&player!=null)try{return player.getCurrentPosition();}catch(Exception ignored){}
        return initial;
    }
    int duration(){
        if(ready&&player!=null)try{return Math.max(0,player.getDuration());}catch(Exception ignored){}
        Catalog.Song t=library.songs.get(id);
        return t==null?0:(int)t.duration;
    }
    void persist(){
        SharedPreferences.Editor edit=prefs.edit().putString("song",id).putInt("position",position())
            .putInt("repeat",repeat).putFloat("speed",speed).putInt("a",a).putInt("b",b);
        if(queueDirty){
            edit.putString("queue",String.join(",",queue)).putString("linear",shuffled?String.join(",",linear):"").putBoolean("shuffled",shuffled);
            queueDirty=false;
        }
        edit.apply();
    }
    JSONObject snapshot(boolean full)throws Exception{
        JSONObject s=new JSONObject().put("id",id).put("at",position()).put("duration",duration())
            .put("playing",want).put("ready",ready).put("repeat",repeat).put("speed",(double)speed)
            .put("a",a).put("b",b).put("timer",Math.max(0,sleepEnd-SystemClock.elapsedRealtime()));
        s.put("route",route).put("routeLabel",routeLabel);
        if(full)s.put("queue",new JSONArray(queue)).put("shuffled",shuffled).put("linear",new JSONArray(linear));
        return s;
    }
    // Use the playback clock independently of UI refresh and background updates.
    final Runnable loopBoundary=new Runnable(){
        @Override public void run(){
            if(!ready||!want||a<0||b<=a||player==null)return;
            int remaining=b-position();
            if(remaining<=0){seek(a);return;}
            long delay=Math.max(1,Math.min(500,(long)(remaining/speed)-3));
            h.postDelayed(this,delay);
        }
    };
    void scheduleLoop(){
        h.removeCallbacks(loopBoundary);
        if(ready&&want&&a>=0&&b>a)h.post(loopBoundary);
    }
    final Runnable tick=new Runnable(){
        @Override public void run(){
            long now=SystemClock.elapsedRealtime();
            if(sleepEnd>0&&now>=sleepEnd){sleepEnd=0;pause();}
            if(want&&ready){

                if(now-storedAt>5000){persist();storedAt=now;}
            }
            if(listener!=null&&(want||sleepEnd>0))listener.changed(false);
            if(want||sleepEnd>0){
                long delay=listener==null?5000:want?110:1000;
                if(sleepEnd>0)delay=Math.min(delay,Math.max(1,sleepEnd-now));
                h.postDelayed(this,delay);
            }
        }
    };
    void wake(){h.removeCallbacks(tick);if(want||sleepEnd>0)h.post(tick);}
    void signal(){boolean changed=queueDirty;persist();wake();if(listener!=null)listener.changed(changed);}
    PendingIntent action(String name,int code){
        Intent i=new Intent(this,Playback.class).setAction(name);
        return PendingIntent.getService(this,code,i,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE);
    }
    Notification notification(){
        Catalog.Song song=library.songs.get(id);
        Intent show=new Intent(this,MainActivity.class).setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP|Intent.FLAG_ACTIVITY_CLEAR_TOP);
        return new Notification.Builder(this,CHANNEL).setSmallIcon(R.drawable.small)
            .setContentTitle(song==null?"SyncNote Music":song.title).setContentText(song==null?"":song.artist)
            .setContentIntent(PendingIntent.getActivity(this,0,show,PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE))
            .setVisibility(Notification.VISIBILITY_PUBLIC).setOngoing(want).setOnlyAlertOnce(true).setShowWhen(false)
            .setDeleteIntent(action("stop",5)).setCategory(Notification.CATEGORY_TRANSPORT)
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2))
            .addAction(android.R.drawable.ic_media_previous,"이전 곡",action("prev",1))
            .addAction(want?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play,want?"일시 정지":"재생",action(want?"pause":"play",2))
            .addAction(android.R.drawable.ic_media_next,"다음 곡",action("next",3))
            .addAction(android.R.drawable.ic_menu_close_clear_cancel,"종료",action("stop",4)).build();
    }
    void state(){
        if(!session.isActive())return;
        long actions=PlaybackState.ACTION_PLAY|PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_SKIP_TO_NEXT|
            PlaybackState.ACTION_SKIP_TO_PREVIOUS|PlaybackState.ACTION_SEEK_TO|PlaybackState.ACTION_STOP;
        int status=want?(ready?PlaybackState.STATE_PLAYING:PlaybackState.STATE_BUFFERING):PlaybackState.STATE_PAUSED;
        session.setPlaybackState(new PlaybackState.Builder().setActions(actions).setState(status,position(),want&&ready?speed:0).build());
    }
    void publish(){
        Catalog.Song t=library.songs.get(id);if(t==null)return;
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,t.title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST,t.artist).putString(MediaMetadata.METADATA_KEY_ALBUM,t.album)
            .putLong(MediaMetadata.METADATA_KEY_DURATION,duration()).build());
        state();if(session.isActive())notices.notify(NOTICE,notification());
    }
    boolean promote(){
        try{
            session.setActive(true);want=true;
            startForeground(NOTICE,notification());foreground=true;
            if(audio.requestAudioFocus(focus)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED)return true;
        }catch(Exception ignored){}
        pause();error("오디오 재생을 시작할 수 없습니다. 앱을 열고 다시 시도하세요.");return false;
    }
    void error(String msg){if(listener!=null)listener.error(msg);}
    void release(){
        clearNext();h.removeCallbacks(loopBoundary);MediaPlayer old=player;player=null;ready=false;
        if(old!=null){old.setOnCompletionListener(null);old.setOnPreparedListener(null);old.release();}
    }
    void fail(){
        initial=position();release();pause();Journal.record(this,"playback_error");error("재생할 수 없습니다. 폴더 접근 권한이나 음원 형식을 확인하세요.");
    }
    void source(MediaPlayer p,String key)throws Exception{
        Catalog.Song t=library.songs.get(key);
        p.setAudioAttributes(attrs);p.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK);
        if(t.uri.isEmpty()){
            try(AssetFileDescriptor fd=getAssets().openFd("demo"+key.substring(1)+".wav")){
                p.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
            }
        }else p.setDataSource(this,Uri.parse(t.uri));
    }
    void updateRoute(){
        if(player==null||!ready)return;
        try{
            AudioDeviceInfo device=player.getRoutedDevice();if(device==null)return;
            int type=device.getType();
            boolean bt=type==7||type==8||type==23||type==26||type==27||type==30;
            String label=bt?"블루투스":type==2||type==24?"스피커":type==3||type==4?"유선 이어폰":type==11||type==12||type==22?"USB 오디오":"기타 출력";
            String address=Build.VERSION.SDK_INT>=28?device.getAddress():"";
            String name=String.valueOf(device.getProductName());
            String next=Catalog.key(Uri.parse("route:"+type+":"+Uri.encode(address.isEmpty()?name:address)));
            if(!next.equals(route)){
                route=next;routeLabel=label+(bt&&!name.isEmpty()?" · "+name:"");
                if(listener!=null)listener.changed(false);
            }
        }catch(Exception ignored){}
    }
    void watch(MediaPlayer p){
        p.addOnRoutingChangedListener((AudioRouting.OnRoutingChangedListener)router->{if(router==player)updateRoute();},h);
        p.setOnErrorListener((mp,w,x)->{if(mp==player)fail();return true;});
        p.setOnSeekCompleteListener(mp->{if(mp==player&&ready){scheduleLoop();state();persist();if(listener!=null)listener.changed(false);}});
        p.setOnCompletionListener(mp->{
            if(mp!=player||!want)return;
            if(a>=0&&b>a){seek(a);begin();}
            else if(repeat==2){seek(0);begin();}
            else if(linked&&nextPlayer!=null&&nextId.equals(candidate(1,true))){
                MediaPlayer next=nextPlayer;nextPlayer=null;linked=false;
                player=next;id=nextId;nextId="";initial=0;a=b=-1;mp.release();
                watch(next);begin();
            }else skip(1,true);
        });
    }
    String candidate(int step,boolean ended){
        int n=queue.size(),i=queue.indexOf(id);
        for(int count=0;count<n;count++){
            i+=step;
            if(ended&&repeat==0&&i>=n)return "";
            i=(i+n)%n;
            Catalog.Song t=library.songs.get(queue.get(i));
            if(t!=null&&!t.missing)return t.id;
        }
        return "";
    }
    void clearNext(){
        h.removeCallbacks(prime);
        if(nextPlayer!=null){
            if(linked&&player!=null)try{player.setNextMediaPlayer(null);}catch(Exception ignored){}
            nextPlayer.setOnPreparedListener(null);nextPlayer.release();nextPlayer=null;
        }
        linked=false;nextId="";
    }
    final Runnable prime=()->{
        if(!ready||!want||player==null||repeat==2||a>=0||speed!=1||nextPlayer!=null)return;
        nextId=candidate(1,true);if(nextId.isEmpty()||nextId.equals(id))return;
        MediaPlayer p=nextPlayer=new MediaPlayer();
        try{
            source(p,nextId);
            p.setOnErrorListener((mp,w,x)->{if(mp==nextPlayer)clearNext();return true;});
            p.setOnPreparedListener(mp->{
                if(mp!=nextPlayer)return;
                try{player.setNextMediaPlayer(mp);linked=true;}catch(Exception e){clearNext();}
            });
            p.prepareAsync();
        }catch(Exception e){clearNext();}
    };
    void reprime(){
        clearNext();if(ready&&want)h.post(prime);
    }
    void libraryChanged(String relinked){
        if(id.equals(relinked)&&!id.isEmpty()){load(id,want,position());return;}
        Catalog.Song t=library.songs.get(id);
        if(t!=null&&t.missing&&player!=null){initial=position();release();pause();}
        reprime();publish();
    }
    void load(String key,boolean autoplay,int start){
        Catalog.Song t=library.songs.get(key==null?"":key);
        if(t==null){stopPlayback();return;}
        boolean keepLoop=key.equals(id)&&a>=0&&b>a;
        release();id=key;initial=Math.max(0,start);interrupted=false;
        if(!keepLoop)a=b=-1;
        else if(initial<a||initial>=b)initial=a;
        if(!queue.contains(key)){queue.add(key);if(shuffled)linear.add(key);queueDirty=true;}
        if(t.missing){pause();if(autoplay)error("저장장치를 연결하거나 음원을 다시 지정해 주세요.");return;}
        if(autoplay){if(!promote())return;}else pause();
        MediaPlayer p=player=new MediaPlayer();
        try{
            source(p,key);watch(p);
            p.setOnPreparedListener(mp->{
                if(mp!=player)return;
                ready=true;
                if(initial>0&&initial<duration())mp.seekTo(initial,MediaPlayer.SEEK_CLOSEST);
                if(want)begin();else{publish();signal();}
            });
            p.prepareAsync();publish();signal();
        }catch(Exception e){fail();}
    }
    void begin(){
        if(!ready||player==null||!want)return;
        try{
            player.start();player.setVolume(1,1);
            try{player.setPlaybackParams(player.getPlaybackParams().setSpeed(speed));}catch(Exception e){speed=1;}
            scheduleLoop();updateRoute();reprime();
            publish();signal();
        }catch(Exception e){fail();}
    }
    void play(){
        interrupted=false;
        if(player==null){load(id,true,initial);return;}
        if(!promote())return;
        if(ready)begin();else{publish();signal();}
    }
    void pauseInternal(boolean abandon){
        h.removeCallbacks(loopBoundary);
        clearNext();want=false;
        if(ready&&player!=null)try{if(player.isPlaying())player.pause();}catch(Exception ignored){}
        if(abandon)audio.abandonAudioFocusRequest(focus);
        if(foreground){stopForeground(STOP_FOREGROUND_DETACH);foreground=false;}
        publish();signal();
    }
    void pause(){interrupted=false;pauseInternal(true);}
    void stopPlayback(){
        sleepEnd=0;pause();release();initial=prefs.getInt("position",0);
        session.setActive(false);notices.cancel(NOTICE);stopSelf();signal();
    }
    void skip(int step,boolean ended){
        String next=candidate(step,ended);
        if(next.isEmpty()){pause();if(ended)seek(0);return;}
        load(next,ended||want,0);
    }
    void seek(int ms){
        int len=duration();initial=Math.max(0,len>0?Math.min(ms,len):ms);
        h.removeCallbacks(loopBoundary);
        if(ready&&player!=null)player.seekTo(initial,MediaPlayer.SEEK_CLOSEST);
        prefs.edit().putInt("position",initial).apply();
        state();if(listener!=null)listener.changed(false);
    }
    void setQueue(JSONArray items){
        if(items==null)return;
        LinkedHashSet<String> unique=new LinkedHashSet<>();
        for(int i=0;i<items.length();i++){String k=items.optString(i);if(library.songs.containsKey(k))unique.add(k);}
        queue.clear();queue.addAll(unique);
    }
    void command(JSONObject j){
        String op=j.optString("op"),key=j.optString("id");
        int value=j.optInt("value");
        if(j.has("queue")){
            setQueue(j.optJSONArray("queue"));queueDirty=true;shuffled=j.optBoolean("shuffled");linear.clear();
            if(shuffled){
                LinkedHashSet<String> keys=new LinkedHashSet<>(queue);
                JSONArray order=j.optJSONArray("linear");
                if(order!=null)for(int i=0;i<order.length();i++)if(keys.remove(order.optString(i)))linear.add(order.optString(i));
                linear.addAll(keys);
            }
            clearNext();
        }
        switch(op){
            case "open":case "play":
                Catalog.Song requested=library.songs.get(op.equals("play")?id:key);
                if(requested==null)return;
                if(requested.missing){error("저장장치를 연결하거나 음원을 다시 지정해 주세요.");return;}
                startForegroundService(new Intent(this,Playback.class).setAction(op).putExtra("id",key));return;
            case "select":load(key,false,0);return;
            case "pause":pause();return;
            case "stop":stopPlayback();return;
            case "prev":case "next":skip(op.equals("prev")?-1:1,false);return;
            case "seek":seek(value);return;
            case "repeat":repeat=Math.max(0,Math.min(2,value));break;
            case "timer":sleepEnd=value>0?SystemClock.elapsedRealtime()+Math.min(180,value)*60000L:0;break;
            case "loop":
                a=j.optInt("a",-1);b=j.optInt("b",-1);
                if(a<0||b-a<300||(duration()>0&&b>duration())){a=b=-1;scheduleLoop();}
                else seek(a);
                break;
            case "speed":speed=Math.max(.5f,Math.min(2f,(float)j.optDouble("value",1)));if(ready&&want)begin();break;
            case "queue":if(!queue.contains(id)&&!id.isEmpty()){queue.add(0,id);if(shuffled)linear.add(0,id);}break;
        }
        if(!op.equals("timer"))reprime();
        signal();
    }
    @Override public void onTaskRemoved(Intent root){
        if(!want)stopPlayback();
        super.onTaskRemoved(root);
    }
    @Override public void onDestroy(){
        h.removeCallbacksAndMessages(null);unregisterReceiver(noisy);persist();release();
        audio.abandonAudioFocusRequest(focus);session.release();notices.cancel(NOTICE);super.onDestroy();
    }
}

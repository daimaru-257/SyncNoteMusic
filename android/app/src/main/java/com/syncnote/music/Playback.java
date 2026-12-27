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
    static volatile boolean active;
    Sound sound;
    Sound.Channel currentChannel,nextChannel;
    float duck=1,blend=0;
    int sleepFade=30000;
    float sleepGain(){
        if(sleepEnd==0||sleepFade==0)return 1;
        return Math.max(0,Math.min(1,(sleepEnd-SystemClock.elapsedRealtime())/(float)sleepFade));
    }
    boolean fading,nextReady,counted;
    long since;
    SharedPreferences stats;
    void recordTime(){
        if(since==0)return;
        long now=SystemClock.elapsedRealtime();
        String key="ms."+id;
        stats.edit().putLong(key,stats.getLong(key,0)+Math.max(0,now-since)).apply();
        since=now;
    }
    long statsRevision;
    void countPlay(){
        statsRevision++;
        if(since==0)since=SystemClock.elapsedRealtime();
        SharedPreferences.Editor editor=stats.edit().putLong("last."+id,System.currentTimeMillis());
        if(!counted){
            // The service also receives starts from the notification and widget.
            SharedPreferences days=getSharedPreferences("daily-plays",0);
            int slot=days.getInt("next",0);
            String stamp=new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm",Locale.US).format(new Date());
            days.edit().putString("p"+slot,stamp+" "+id).putInt("next",(slot+1)%3000).apply();
            editor.putLong("count."+id,stats.getLong("count."+id,0)+1);counted=true;}
        editor.apply();
    }
    void volumes(){
        if(ready&&player!=null)try{
            float g=sleepGain()*duck*(currentChannel==null?1:currentChannel.adjustedGain())*(float)Math.cos(blend*Math.PI/2);
            player.setVolume(g,g);
            if(loop!=null&&loop.track!=null)loop.track.setVolume(g);
            if(nextReady&&nextPlayer!=null){
                float n=sleepGain()*duck*(nextChannel==null?1:nextChannel.adjustedGain())*(fading?(float)Math.sin(blend*Math.PI/2):1);
                nextPlayer.setVolume(n,n);
            }
        }catch(Exception ignored){}
    }
    int mixOverlap(){
        Catalog.Song left=library.songs.get(id),right=library.songs.get(nextId);
        boolean album=left!=null&&right!=null&&!left.album.isEmpty()&&!"기타 앨범".equals(left.album)
                &&left.album.equals(right.album)&&left.artist.equals(right.artist);
        return MixPlan.overlap(sound.seconds,duration(),nextPlayer.getDuration(),album);
    }
    final Runnable fadeStep=new Runnable(){
        public void run(){
            if(!ready||!want||!nextReady||nextPlayer==null||sound.seconds==0||linked||a>=0||repeat==2||speed!=1)return;
            try{
                int span=mixOverlap();
                int remain=duration()-position();
                if(span<150)return;
                if(remain>span){h.postDelayed(this,Math.max(10,remain-span));return;}
                if(!fading){
                    fading=true;blend=0;volumes();nextPlayer.start();
                }
                blend=Math.max(0,Math.min(1,1f-(float)remain/span));volumes();
                if(remain>0)h.postDelayed(this,40);
            }catch(Exception e){clearNext();}
        }
    };
    void handoff(MediaPlayer previous){
        recordTime();since=0;counted=false;
        h.removeCallbacks(fadeStep);
        if(currentChannel!=null)currentChannel.close();
        currentChannel=nextChannel;nextChannel=null;
        MediaPlayer next=nextPlayer;nextPlayer=null;linked=fading=nextReady=false;blend=0;
        player=next;outputRate=1;id=nextId;nextId="";initial=0;a=b=-1;previous.release();
        watch(next);begin();
    }
    MediaPlayer player,nextPlayer;
    float outputRate;
    String nextId="",route="",routeLabel="재생 시 출력 기기를 확인합니다";
    boolean linked,shuffled,queueDirty=true;
    final Continuation continuation=new Continuation();
    final ArrayList<String> linear=new ArrayList<>();
    final ArrayList<String> queue=new ArrayList<>();
    String id="";
    int initial,repeat,a=-1,b=-1;
    boolean sleepAfter,pauseUnplug=true;
    int lastOutput;
    Rehearsal rehearsal;
    long waitingUntil;
    PowerManager.WakeLock practiceLock;
    final Runnable resumePractice=()->{
        waitingUntil=0;
        try{if(rehearsal!=null&&this.want&&this.ready)begin();}
        finally{releasePracticeLock();}
    };
    void releasePracticeLock(){
        if(practiceLock!=null&&practiceLock.isHeld())practiceLock.release();
    }
    void cancelWait(){
        h.removeCallbacks(resumePractice);waitingUntil=0;releasePracticeLock();
    }
    void endPractice(){
        cancelWait();rewinding=false;
        if(rehearsal!=null){
            if(loop!=null){initial=position();discardLoop();}
            rehearsal=null;a=b=-1;h.removeCallbacks(loopBoundary);
        }
    }
    void startPractice(Intent i){
        if(!id.equals(i.getStringExtra("id")))return;
        int start=i.getIntExtra("a",-1),end=i.getIntExtra("b",-1);
        if(start<0||end-start<300||end>duration()){error("구간이 곡 길이를 벗어납니다.");return;}
        endPractice();clearNext();sleepAfter=false;
        a=start;b=end;
        rehearsal=new Rehearsal(i.getIntExtra("count",1),i.getIntExtra("lead",0),
            i.getIntExtra("gap",0),i.getIntExtra("step",0),i.getIntExtra("base",100));
        speed=rehearsal.speed();seek(a);play();
    }
    void nextRound(){
        if(waitingUntil>0)return;
        if(rehearsal!=null){
            if(!rehearsal.advance()){
                int start=a;pause();endPractice();seek(start);signal();return;
            }
            speed=rehearsal.speed();
        }
        seek(a);begin();
    }
    boolean waitForPractice(){
        if(waitingUntil>0)return true;
        if(rehearsal==null||rehearsal.delay==0)return false;
        h.removeCallbacks(loopBoundary);
        // MediaPlayer drops its wake lock while paused between rounds.
        if(practiceLock==null){
            practiceLock=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"SyncNote:Practice");
            practiceLock.setReferenceCounted(false);
        }
        practiceLock.acquire(rehearsal.delay+2000L);
        if(player.isPlaying())player.pause();
        recordTime();since=0;
        waitingUntil=SystemClock.elapsedRealtime()+rehearsal.delay;
        h.postDelayed(resumePractice,rehearsal.delay);rehearsal.delay=0;
        publish();signal();return true;
    }
    boolean rewinding;
    boolean lowPower;
    long sleepEnd,storedAt;
    float speed=1;
    boolean ready,want,foreground,interrupted;
    final AudioAttributes attrs=new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    final BroadcastReceiver noisy=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent i){if(pauseUnplug&&AudioManager.ACTION_AUDIO_BECOMING_NOISY.equals(i.getAction()))pause();}
    };
    @Override public IBinder onBind(Intent i){return connection;}
    @Override public void onCreate(){
        super.onCreate();library=Catalog.get(this);prefs=getSharedPreferences("transport",0);
        pauseUnplug=prefs.getBoolean("pauseUnplug",true);
        stats=getSharedPreferences("listening",0);sound=new Sound(this);audio=getSystemService(AudioManager.class);notices=getSystemService(NotificationManager.class);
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
                if(change==AudioManager.AUDIOFOCUS_LOSS_TRANSIENT_CAN_DUCK){duck=.24f;volumes();}
                else if(change==AudioManager.AUDIOFOCUS_GAIN){
                    duck=1;volumes();
                    if(interrupted){interrupted=false;play();}
                }else if(change==AudioManager.AUDIOFOCUS_LOSS_TRANSIENT){if(want){interrupted=true;pauseInternal(false);}}
                else if(change==AudioManager.AUDIOFOCUS_LOSS)pause();
            },h).build();
        session=new MediaSession(this,"SyncNote");
        session.setCallback(new MediaSession.Callback(){
            @Override public void onPlay(){play();}
            @Override public void onPause(){pause();}
            @Override public void onStop(){stopPlayback();}
            @Override public void onSkipToNext(){skip(1,false);}
            @Override public void onSkipToPrevious(){skip(-1,false);}
            @Override public void onSeekTo(long ms){userSeek(ms);}
        },h);
        IntentFilter f=new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(noisy,f,RECEIVER_NOT_EXPORTED);else registerReceiver(noisy,f);
        h.post(tick);
    }
    @Override public int onStartCommand(Intent intent,int flags,int startId){
        String cmd=intent==null?"":intent.getAction();
        if(cmd!=null&&cmd.startsWith("widget")){
            if(want&&cmd.equals("widgetToggle"))pause();
            else{
                if(id.isEmpty()){id="d0";if(!queue.contains(id))queue.add(id);queueDirty=true;}
                if(cmd.equals("widgetToggle"))play();
                else{
                    String k=skipTarget(cmd.equals("widgetPrev")?-1:1,false);
                    if(!k.isEmpty())load(k,true,0);
                }
            }
            return START_NOT_STICKY;
        }
        if("train".equals(cmd)){startPractice(intent);return START_NOT_STICKY;}
        if("stop".equals(cmd)){stopPlayback();return START_NOT_STICKY;}
        if("pause".equals(cmd))pause();
        else if("next".equals(cmd))skip(1,false);
        else if("prev".equals(cmd))skip(-1,false);
        else if("open".equals(cmd))load(intent.getStringExtra("id"),true,0);
        else if("play".equals(cmd))play();
        return START_NOT_STICKY;
    }
    int position(){
        LoopBuffer current=loop;
        if(current!=null)return current.track==null?initial:current.position();
        if(ready&&player!=null)try{return player.getCurrentPosition();}catch(Exception ignored){}
        return initial;
    }
    int duration(){
        if(ready&&player!=null)try{return Math.max(0,player.getDuration());}catch(Exception ignored){}
        Catalog.Song t=library.songs.get(id);
        return t==null?0:(int)t.duration;
    }
    void persist(){
        recordTime();
        SharedPreferences.Editor edit=prefs.edit().putString("song",id).putInt("position",position())
            .putInt("repeat",repeat).putFloat("speed",speed).putInt("a",rehearsal==null?a:-1).putInt("b",rehearsal==null?b:-1);
        if(queueDirty){
            edit.putString("queue",String.join(",",queue)).putString("linear",shuffled?String.join(",",linear):"").putBoolean("shuffled",shuffled);
            queueDirty=false;
        }
        edit.apply();
    }
    JSONObject snapshot(boolean full)throws Exception{
        JSONObject s=new JSONObject().put("id",id).put("at",position()).put("duration",duration())
            .put("continuation",continuation.active()).put("playing",want).put("ready",ready).put("repeat",repeat).put("speed",(double)speed)
            .put("a",a).put("b",b).put("timer",Math.max(0,sleepEnd-SystemClock.elapsedRealtime())).put("fadeSeconds",sleepFade/1000);
        s.put("statsRevision",statsRevision).put("sleepAfter",sleepAfter).put("round",rehearsal==null?0:rehearsal.round)
            .put("limit",rehearsal==null?0:rehearsal.limit)
            .put("waiting",Math.max(0,waitingUntil-SystemClock.elapsedRealtime()));
        s.put("route",route).put("routeLabel",routeLabel);
        if(fading&&nextPlayer!=null){
            try{s.put("overlapAt",Math.max(0,nextPlayer.getCurrentPosition()));}
            catch(IllegalStateException ignored){}
        }
        if(full)s.put("sound",sound.json()).put("queue",new JSONArray(queue)).put("shuffled",shuffled).put("linear",new JSONArray(linear));
        return s;
    }
    // The native mixer owns the boundary. The UI, media session and practice
    // countdown only observe its frame counter. A cancelled decode cannot take
    // ownership of a different song, interval or player.
    volatile LoopBuffer loop;
    boolean loopUnavailable;
    void discardLoop(){
        h.removeCallbacks(observeLoop);
        LoopBuffer old=loop;loop=null;
        if(old!=null&&(old.track!=null||old instanceof StreamLoop))old.close();
    }
    boolean bufferLoop(boolean reset){
        if(loopUnavailable||a<0||b-a<300||b>duration())return false;
        if(loop!=null&&(loop.a!=a||loop.b!=b||(reset&&loop instanceof StreamLoop)))discardLoop();
        if(loop!=null&&loop.rate!=speed){
            if(!reset)initial=position();
            discardLoop();
        }
        // A freshly prepared MediaPlayer still reports zero here. Preserve
        // the requested position, including a saved point inside the loop.
        if(initial<a||initial>=b)initial=a;
        h.removeCallbacks(loopBoundary);
        if(b-a>LoopBuffer.STATIC_MS){
            if(loop==null){
                if(player.isPlaying())player.pause();
                clearNext();
                loop=new StreamLoop(a,b,speed,initial,rehearsal==null);
            }
            StreamLoop request=(StreamLoop)loop;
            if(!request.started&&want&&waitingUntil==0&&(rehearsal==null||rehearsal.delay==0)){
                request.started=true;
                Catalog.Song song=library.songs.get(id);
                int session=player.getAudioSessionId();
                LoopBuffer.WORK.execute(()->{if(loop==request)request.pump(this,song,attrs,session);});
            }
            return true;
        }
        if(loop==null){
            if(player.isPlaying())player.pause();
            clearNext();
            Catalog.Song song=library.songs.get(id);
            LoopBuffer request=loop=new LoopBuffer(a,b,speed);
            LoopBuffer.WORK.execute(()->{
                if(loop!=request)return;
                try{
                    Pcm.decode(this,song,request.a,request.b-request.a,request,()->loop!=request);
                    request.render(()->loop!=request);
                    h.post(()->{
                        if(loop!=request)return;
                        try{
                            request.prepare(attrs,player.getAudioSessionId());
                            request.track.addOnRoutingChangedListener(router->{if(loop==request)updateRoute();},h);
                            runBuffer(true);
                        }catch(RuntimeException error){fallbackLoop();return;}
                        publish();signal();
                    });
                }catch(Exception error){h.post(()->{if(loop==request)fallbackLoop();});}
            });
        }else if(loop.track!=null){
            try{runBuffer(reset);}catch(RuntimeException error){fallbackLoop();}
        }
        return true;
    }
    void runBuffer(boolean reset){
        h.removeCallbacks(observeLoop);
        if(reset)loop.reset(initial,rehearsal==null);
        if(!want||waitingUntil>0||(rehearsal!=null&&rehearsal.delay>0))return;
        volumes();loop.play();updateRoute();
        if(want)h.post(observeLoop);
    }
    void fallbackLoop(){
        discardLoop();loopUnavailable=true;
        seek(initial);
        if(want)begin();
    }
    final Runnable observeLoop=new Runnable(){
        @Override public void run(){
            LoopBuffer active=loop;
            if(active==null||active.track==null||!want||waitingUntil>0)return;
            long frame=active.head(),period=active.frameCount();
            if(rehearsal!=null&&frame>=period){nextRound();return;}
            if(frame/period!=active.cycles){
                active.cycles=frame/period;state();
                if(listener!=null)listener.changed(false);
            }
            long left=period-frame%period;
            h.postDelayed(this,Math.max(4,Math.min(500,(long)(left*1000.0/active.hz))));
        }
    };
    void exitBuffer(int at){
        if(loop==null)return;
        discardLoop();seek(at);
        if(want)begin();
    }
    // System-player fallback if a format or output device rejects PCM.
    final Runnable loopBoundary=new Runnable(){
        @Override public void run(){
            if(!ready||!want||a<0||b<=a||player==null||loop!=null)return;
            int remaining=b-position();
            if(remaining<=0){if(rehearsal!=null)nextRound();else seek(a);return;}
            long delay=Math.max(1,Math.min(500,(long)(remaining/speed)-3));
            h.postDelayed(this,delay);
        }
    };
    void scheduleLoop(){
        h.removeCallbacks(loopBoundary);
        if(loop==null&&ready&&want&&a>=0&&b>a&&!rewinding&&waitingUntil==0)h.post(loopBoundary);
    }
    final Runnable tick=new Runnable(){
        @Override public void run(){
            long now=SystemClock.elapsedRealtime();
            if(sleepEnd>0&&now>=sleepEnd){volumes();pause();sleepEnd=0;volumes();if(listener!=null)listener.changed(false);return;}
            if(want&&sleepEnd>0&&sleepEnd-now<=sleepFade)volumes();
            if(want&&ready){

                if(now-storedAt>=5000){persist();storedAt=now;}
            }
            if(listener!=null&&(want||sleepEnd>0))listener.changed(false);
            if(want||sleepEnd>0){
                long delay=listener==null?5000:want?(lowPower?210:110):1000;
                if(sleepEnd>0){
                    long left=sleepEnd-now;
                    if(want&&sleepFade>0)delay=Math.min(delay,left>sleepFade?left-sleepFade:100);
                    delay=Math.min(delay,Math.max(1,left));
                }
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
        int status=want?(ready&&waitingUntil==0&&(loop==null||loop.track!=null)?PlaybackState.STATE_PLAYING:PlaybackState.STATE_BUFFERING):PlaybackState.STATE_PAUSED;
        session.setPlaybackState(new PlaybackState.Builder().setActions(actions).setState(status,position(),status==PlaybackState.STATE_PLAYING?speed:0).build());
    }
    void publish(){
        Updates.playbackChanged(this,want||interrupted);
        Catalog.Song t=library.songs.get(id);if(t==null)return;
        active=want;MusicWidget.render(this,t,want);
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,t.title)
            .putString(MediaMetadata.METADATA_KEY_ARTIST,t.artist).putString(MediaMetadata.METADATA_KEY_ALBUM,t.album)
            .putLong(MediaMetadata.METADATA_KEY_DURATION,duration()).build());
        state();if(session.isActive())notices.notify(NOTICE,notification());
    }
    boolean promote(){
        try{
            session.setActive(true);want=true;Updates.playbackChanged(this,true);
            startForeground(NOTICE,notification());foreground=true;
            if(audio.requestAudioFocus(focus)==AudioManager.AUDIOFOCUS_REQUEST_GRANTED)return true;
        }catch(Exception ignored){}
        pause();error("오디오 재생을 시작할 수 없습니다. 앱을 열고 다시 시도하세요.");return false;
    }
    void error(String msg){if(listener!=null)listener.error(msg);}
    // Keep long sessions responsive when a provider stops responding.
    long lastServerRetry=-60000;
    final Runnable prepareTimeout=()->{
        if(player!=null&&!ready)fail("playback_timeout","재생 준비 시간이 초과됐습니다. 음원 연결을 확인하고 다시 시도하세요.");
    };
    void release(){
        discardLoop();loopUnavailable=false;
        h.removeCallbacks(prepareTimeout);
        recordTime();since=0;counted=false;
        if(currentChannel!=null){currentChannel.close();currentChannel=null;}
        clearNext();h.removeCallbacks(loopBoundary);MediaPlayer old=player;player=null;ready=false;
        if(old!=null){old.setOnCompletionListener(null);old.setOnPreparedListener(null);old.release();}
    }
    void fail(){
        fail("playback_error","재생할 수 없습니다. 폴더 접근 권한이나 음원 형식을 확인하세요.");
    }
    void fail(String event,String message){
        initial=position();release();pause();Journal.record(this,event);error(message);
    }
    void source(MediaPlayer p,String key)throws Exception{
        Catalog.Song t=library.songs.get(key);
        p.setAudioAttributes(attrs);p.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK);
        if(t.uri.isEmpty()){
            try(AssetFileDescriptor fd=getAssets().openFd("demo"+key.substring(1)+".wav")){
                p.setDataSource(fd.getFileDescriptor(),fd.getStartOffset(),fd.getLength());
            }
        }else p.setDataSource(this,Uri.parse(t.playbackUri()));
    }
    void updateRoute(){
        if(player==null||!ready)return;
        try{
            AudioDeviceInfo device=loop!=null&&loop.track!=null?loop.track.getRoutedDevice():player.getRoutedDevice();if(device==null)return;
            int type=device.getType();
            boolean lost=want&&pauseUnplug&&Rehearsal.headset(lastOutput)&&(type==2||type==24);
            lastOutput=type;
            if(lost){pause();return;}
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
        p.setOnErrorListener((mp,w,x)->{
            if(mp!=player)return true;
            long now=SystemClock.elapsedRealtime();
            if(w==MediaPlayer.MEDIA_ERROR_SERVER_DIED&&want&&now-lastServerRetry>=60000){
                lastServerRetry=now;
                Journal.record(this,"playback_retry");
                load(id,true,prefs.getString("song","").equals(id)?prefs.getInt("position",0):0);
            }else if(x==MediaPlayer.MEDIA_ERROR_IO||x==MediaPlayer.MEDIA_ERROR_TIMED_OUT)
                fail("playback_io","음원을 읽지 못했습니다. 저장장치와 폴더 권한을 확인하세요.");
            else if(x==MediaPlayer.MEDIA_ERROR_UNSUPPORTED||x==MediaPlayer.MEDIA_ERROR_MALFORMED)
                fail("playback_format","지원되지 않거나 손상된 음원입니다. 다른 파일을 선택하세요.");
            else fail();
            return true;
        });
        p.setOnSeekCompleteListener(mp->{if(mp==player&&ready){rewinding=false;scheduleLoop();if(sound.seconds!=0&&want&&nextPlayer==null)reprime();state();persist();if(listener!=null)listener.changed(false);}});
        p.setOnCompletionListener(mp->{
            if(mp!=player||!want||loop!=null)return;
            if(sleepAfter){sleepAfter=false;pause();seek(0);return;}
            if(a>=0&&b>a){if(!rewinding)nextRound();}
            else if(repeat==2){counted=false;seek(0);begin();}
            else if((linked||fading)&&nextPlayer!=null&&nextId.equals(candidate(1,true)))handoff(mp);
            else skip(1,true);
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
        h.removeCallbacks(prime);h.removeCallbacks(fadeStep);
        if(nextChannel!=null){nextChannel.close();nextChannel=null;}
        boolean restore=fading;fading=nextReady=false;blend=0;if(restore)volumes();
        if(nextPlayer!=null){
            if(linked&&player!=null)try{player.setNextMediaPlayer(null);}catch(Exception ignored){}
            nextPlayer.setOnPreparedListener(null);nextPlayer.release();nextPlayer=null;
        }
        linked=false;nextId="";
    }
    final Runnable prime=()->{
        if(sleepAfter||!ready||!want||player==null||repeat==2||a>=0||speed!=1||nextPlayer!=null)return;
        nextId=candidate(1,true);if(nextId.isEmpty()||nextId.equals(id))return;
        MediaPlayer p=nextPlayer=new MediaPlayer();
        try{
            source(p,nextId);
            p.setOnErrorListener((mp,w,x)->{if(mp==nextPlayer)clearNext();return true;});
            p.setOnPreparedListener(mp->{
                if(mp!=nextPlayer)return;
                nextReady=true;nextChannel=sound.new Channel(mp,library.songs.get(nextId));
                nextChannel.configure();volumes();
                if(mixOverlap()>0)h.post(fadeStep);
                else try{player.setNextMediaPlayer(mp);linked=true;}catch(Exception e){clearNext();}
            });
            p.prepareAsync();
        }catch(Exception e){clearNext();}
    };
    void reprime(){
        clearNext();if(ready&&want)h.post(prime);
    }
    void libraryChanged(String relinked){
        continuation.clear();
        if(id.equals(relinked)&&!id.isEmpty()){load(id,want,position());return;}
        Catalog.Song t=library.songs.get(id);
        if(t!=null&&t.missing&&player!=null){initial=position();release();pause();}
        reprime();publish();
    }
    // Notification, history and media-session opens can arrive without a new queue.
    static boolean selectRegistration(Map<String,Catalog.Song> catalog,List<String> order,String key){
        Catalog.Song selected=catalog.get(key);
        if(selected==null)return false;
        String ref=recordingKey(catalog,key);
        boolean found=false,changed=false;
        for(ListIterator<String> it=order.listIterator();it.hasNext();){
            String k=it.next();Catalog.Song item=catalog.get(k);
            if(item==null||!ref.equals(recordingKey(catalog,k)))continue;
            if(found){it.remove();changed=true;}
            else if(!k.equals(key)){it.set(key);changed=true;}
            found=true;
        }
        if(!found){order.add(key);changed=true;}
        return changed;
    }
    void selectQueueRegistration(String key){
        if(!queue.contains(key)){
            int size=queue.size();
            selectRegistration(library.songs,queue,key);
            if(shuffled)selectRegistration(library.songs,linear,key);
            if(queue.size()<=size)continuation.clear();
            queueDirty=true;
        }
    }
    void load(String key,boolean autoplay,int start){
        Catalog.Song t=library.songs.get(key==null?"":key);
        if(t==null){stopPlayback();return;}
        if(!key.equals(id)){sleepAfter=false;endPractice();}
        cancelWait();rewinding=false;lastOutput=0;
        boolean keepLoop=key.equals(id)&&a>=0&&b>a;
        release();id=key;initial=Math.max(0,start);interrupted=false;
        if(!keepLoop)a=b=-1;
        else if(initial<a||initial>=b)initial=a;
        selectQueueRegistration(key);
        if(t.missing){pause();if(autoplay)error("저장장치를 연결하거나 음원을 다시 지정해 주세요.");return;}
        if(autoplay){if(!promote())return;}else pause();
        prepareCurrent(t);
    }
    void prepareCurrent(Catalog.Song t){
        String key=id;
        outputRate=0;
        MediaPlayer p=player=new MediaPlayer();
        try{
            source(p,key);watch(p);
            p.setOnPreparedListener(mp->{
                if(mp!=player)return;
                h.removeCallbacks(prepareTimeout);
                ready=true;currentChannel=sound.new Channel(mp,t);currentChannel.configure();
                boolean buffered=want&&!loopUnavailable&&a>=0&&b-a>=300&&b<=duration();
                if(!buffered&&initial>0&&initial<duration())mp.seekTo(initial,MediaPlayer.SEEK_CLOSEST);
                if(want)begin();else{publish();signal();}
            });
            p.prepareAsync();h.postDelayed(prepareTimeout,30000);publish();signal();
        }catch(Exception e){fail();}
    }
    void begin(){
        if(!ready||player==null||!want)return;
        try{
            if(waitForPractice())return;
            if(bufferLoop(false)){countPlay();publish();signal();return;}
            // Do not reuse a decoder whose time stretcher was configured for
            // another rate. Keep the logical play, queue, focus and requested seek.
            if(outputRate!=0&&outputRate!=speed){
                int at=position();
                boolean alreadyCounted=counted, fallback=loopUnavailable;
                Catalog.Song song=library.songs.get(id);
                if(song==null){fail();return;}
                release();counted=alreadyCounted;loopUnavailable=fallback;
                initial=at;
                prepareCurrent(song);
                return;
            }
            volumes();
            if(outputRate==0&&speed!=1){
                try{player.setPlaybackParams(new PlaybackParams().allowDefaults().setSpeed(speed).setPitch(1f));}
                catch(IllegalArgumentException|IllegalStateException e){speed=1;}
            }
            outputRate=speed;
            player.start();countPlay();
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
        cancelWait();lastOutput=0;
        h.removeCallbacks(observeLoop);
        if(loop instanceof StreamLoop){
            initial=position();
            discardLoop();
            loop=new StreamLoop(a,b,speed,initial,rehearsal==null);
        }else if(loop!=null&&loop.track!=null)loop.pause();
        h.removeCallbacks(loopBoundary);
        recordTime();since=0;clearNext();want=false;if(abandon)duck=1;
        if(ready&&player!=null)try{if(player.isPlaying())player.pause();}catch(Exception ignored){}
        if(abandon)audio.abandonAudioFocusRequest(focus);
        if(foreground){stopForeground(STOP_FOREGROUND_DETACH);foreground=false;}
        publish();signal();
    }
    void pause(){interrupted=false;pauseInternal(true);}
    void stopPlayback(){
        continuation.clear();
        sleepEnd=0;sleepAfter=false;endPractice();pause();release();initial=prefs.getInt("position",0);
        session.setActive(false);notices.cancel(NOTICE);stopSelf();signal();
    }
    String skipTarget(int step,boolean ended){
        boolean extend=step>0&&repeat==0&&continuation.active();
        String next=candidate(step,ended||extend);
        if(next.isEmpty()&&extend){
            next=continuation.advance(queue,shuffled?linear:null,id,k->recordingKey(library.songs,k));
            if(!next.isEmpty())queueDirty=true;
        }
        return next;
    }
    void skip(int step,boolean ended){
        String next=skipTarget(step,ended);
        if(next.isEmpty()){pause();if(ended)seek(0);return;}
        load(next,ended||want,0);
    }
    // Only explicit transport requests can cancel a loop. Keep internal
    // rewinds, decode fallback and rehearsal transitions independent.
    void userSeek(long requested){
        int len=duration();
        int target=(int)Math.max(0L,Math.min(requested,len>0?len:Integer.MAX_VALUE));
        if(a<0||(target>=a&&target<b)){seek(target);return;}
        boolean buffered=loop!=null;
        if(rehearsal!=null){pause();endPractice();}
        a=b=-1;loopUnavailable=false;
        discardLoop();
        seek(target);
        if(buffered&&want)begin();
        else{reprime();signal();}
    }
    void seek(int ms){
        int len=duration();initial=Math.max(0,len>0?Math.min(ms,len):ms);
        h.removeCallbacks(loopBoundary);
        if(ready&&player!=null){
            if(bufferLoop(true)){state();if(listener!=null)listener.changed(false);return;}
            discardLoop();
            if(sound.seconds!=0)clearNext();
            rewinding=rehearsal!=null;
            player.seekTo(initial,MediaPlayer.SEEK_CLOSEST);
        }
        prefs.edit().putInt("position",initial).apply();
        // begin() publishes the next round together with its rest deadline.
        if(rehearsal==null||rehearsal.delay==0){
            state();if(listener!=null)listener.changed(false);
        }
    }
    // A registration is the playback/lyrics choice. The recording determines membership.
    static String recordingKey(Map<String,Catalog.Song> catalog,String key){
        Catalog.Song t=catalog.get(key);
        return t!=null&&t.sameAs!=null?t.sameAs:key;
    }
    static ArrayList<String> uniqueRecordings(Map<String,Catalog.Song> catalog,List<String> keys,String preferred){
        LinkedHashMap<String,String> chosen=new LinkedHashMap<>();
        for(String key:keys){
            Catalog.Song song=catalog.get(key);
            if(song==null)continue;
            String recording=recordingKey(catalog,key);
            String before=chosen.get(recording);
            Catalog.Song prior=before==null?null:catalog.get(before);
            if(prior==null||key.equals(preferred)||(!before.equals(preferred)&&prior.missing&&!song.missing))
                chosen.put(recording,key);
        }
        return new ArrayList<>(chosen.values());
    }
    void normalizeRecordings(){
        ArrayList<String> fresh=uniqueRecordings(library.songs,queue,id);
        if(fresh.equals(queue))return;
        queue.clear();queue.addAll(fresh);
        if(shuffled){
            LinkedHashSet<String> rest=new LinkedHashSet<>(queue);
            ArrayList<String> order=uniqueRecordings(library.songs,linear,id);
            linear.clear();
            for(String k:order)if(rest.remove(k))linear.add(k);
            linear.addAll(rest);
        }
        continuation.clear();queueDirty=true;reprime();
    }
    void setQueue(JSONArray items,String preferred){
        if(items==null)return;
        ArrayList<String> all=new ArrayList<>();
        for(int i=0;i<items.length();i++)all.add(items.optString(i));
        queue.clear();queue.addAll(uniqueRecordings(library.songs,all,preferred));
    }
    void command(JSONObject j){
        String op=j.optString("op"),key=j.optString("id");
        int value=j.optInt("value");
        if(j.has("queue")){
            if(op.equals("open")||op.equals("select"))continuation.clear();
            setQueue(j.optJSONArray("queue"),op.equals("open")||op.equals("select")?key:id);queueDirty=true;shuffled=j.optBoolean("shuffled");linear.clear();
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
            case "seek":userSeek(value);return;
            case "trims":{
                JSONObject settings=j.optJSONObject("values");if(settings==null)return;
                sound.setTrims(settings);
                if(currentChannel!=null)currentChannel.adjust();
                if(nextChannel!=null)nextChannel.adjust();
                volumes();return;
            }
            case "sound":{
                int old=sound.seconds;sound.set(j);
                if(currentChannel!=null)currentChannel.configure();
                if(nextChannel!=null)nextChannel.configure();
                volumes();if(old!=sound.seconds)reprime();
                if(listener!=null)listener.changed(true);return;
            }
            case "unplug":
                pauseUnplug=j.optBoolean("enabled",true);
                prefs.edit().putBoolean("pauseUnplug",pauseUnplug).apply();return;
            case "train":{
                if(!id.equals(key))return;
                Intent request=new Intent(this,Playback.class).setAction("train").putExtra("id",id);
                for(String k:new String[]{"a","b","base","step","count","lead","gap"})request.putExtra(k,j.optInt(k));
                startService(request);return;
            }
            case "endPractice":
                if(rehearsal!=null){int at=position();pause();endPractice();seek(at);}
                break;
            case "practice":{
                if(!id.equals(key))return;
                int start=j.optInt("a",-1),end=j.optInt("b",-1);
                if(start>=0&&(end-start<300||end>duration())){error("저장된 구간이 곡 길이를 벗어납니다.");return;}
                int saved=position();boolean wasBuffered=loop!=null;
                if(rehearsal!=null){pause();endPractice();}
                discardLoop();loopUnavailable=false;sleepAfter=false;
                speed=Math.max(.5f,Math.min(2f,(float)j.optDouble("speed",1)));
                repeat=Math.max(0,Math.min(2,j.optInt("repeat")));continuation.clear();
                a=start;b=start<0?-1:end;
                if(a>=0||wasBuffered)seek(a>=0?a:saved);
                if(ready&&want)begin();
                break;
            }
            case "continuation":{
                continuation.clear();
                JSONArray choices=j.optJSONArray("ids");
                Catalog.Song current=library.songs.get(id);
                if(choices!=null&&current!=null&&!current.missing){
                    ArrayList<String> pool=new ArrayList<>();
                    for(int i=0;i<choices.length();i++){
                        Catalog.Song item=library.songs.get(choices.optString(i));
                        if(item!=null&&!item.missing&&item.uri.isEmpty()==current.uri.isEmpty())pool.add(item.id);
                    }
                    LinkedHashMap<String,String> entries=new LinkedHashMap<>();
                    for(String k:queue){
                        Catalog.Song song=library.songs.get(k);
                        if(song!=null&&!song.missing)entries.put(recordingKey(library.songs,k),k);
                    }
                    for(int i=0;i<pool.size();i++){
                        String k=pool.get(i);Catalog.Song song=library.songs.get(k);
                        if(song!=null)pool.set(i,entries.getOrDefault(recordingKey(library.songs,k),k));
                    }
                    if(pool.contains(id))continuation.reset(uniqueRecordings(library.songs,pool,id),id);
                    if(continuation.active())repeat=0;
                }
                break;
            }
            case "repeat":repeat=Math.max(0,Math.min(2,value));if(repeat!=0)continuation.clear();break;
            case "sleepAfter":
                sleepAfter=j.optBoolean("enabled");
                if(sleepAfter){
                    int saved=position();
                    boolean waiting=waitingUntil>0,buffered=loop!=null;
                    sleepEnd=0;endPractice();a=b=-1;h.removeCallbacks(loopBoundary);volumes();
                    if(buffered){discardLoop();seek(saved);}
                    if((waiting||buffered)&&want)begin();
                }
                break;
            case "timer":
                // End-of-track sleep disarms preloading. A timed sleep must re-arm it.
                if(sleepAfter){sleepAfter=false;reprime();}
                sleepFade=Math.max(0,Math.min(60,j.optInt("fade",30)))*1000;
                sleepEnd=value>0?SystemClock.elapsedRealtime()+Math.min(180,value)*60000L:0;
                volumes();break;
            case "loop":
                int savedPosition=position();loopUnavailable=false;
                if(rehearsal!=null){pause();endPractice();seek(savedPosition);}
                if(j.optInt("a",-1)>=0)sleepAfter=false;
                a=j.optInt("a",-1);b=j.optInt("b",-1);
                if(a<0||b-a<300||(duration()>0&&b>duration())){a=b=-1;exitBuffer(savedPosition);scheduleLoop();}
                else {
                    boolean replacing=loop!=null;
                    seek(a);
                    if(replacing&&loop==null&&want)begin();
                }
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
        cancelWait();h.removeCallbacksAndMessages(null);unregisterReceiver(noisy);persist();release();active=false;Updates.playbackChanged(this,false);MusicWidget.render(this,library.songs.get(id),false);
        audio.abandonAudioFocusRequest(focus);session.release();notices.cancel(NOTICE);super.onDestroy();
    }
}

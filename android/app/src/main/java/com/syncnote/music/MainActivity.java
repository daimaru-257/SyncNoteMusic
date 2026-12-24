package com.syncnote.music;
import android.app.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import android.content.*;
import android.net.Uri;
import android.webkit.*;
import org.json.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.*;

public final class MainActivity extends Activity implements Playback.Listener {
    private int topInset,bottomInset;
    private void publishInsets(){
        send("insets",new JSONArray().put(topInset).put(bottomInset));
    }
    private void publishEnvironment(){
        PowerManager pm=(PowerManager)getSystemService(POWER_SERVICE);
        boolean saver=pm.isPowerSaveMode()||!android.animation.ValueAnimator.areAnimatorsEnabled();
        try{send("environment",new JSONObject().put("visible",visible).put("saver",saver));}
        catch(JSONException ignored){}
    }
    private final BroadcastReceiver powerChanges=new BroadcastReceiver(){
        @Override public void onReceive(Context context,Intent intent){publishEnvironment();}
    };
    static final String ORIGIN="https://syncnote.invalid/";
    static final int AUDIO=20,FOLDER=21,SUB=22,SAVE=23;
    static final int READ_LIST=28,WRITE_LIST=29;
    static final int RELINK=24,IMPORT=25,EXPORT=26,REPORT=27;
    static final int ART=30,LINK_MANY=31,ZIP_LYRICS=32;
    static final java.util.concurrent.ExecutorService WAVES=java.util.concurrent.Executors.newSingleThreadExecutor();
    volatile int waveToken;
    void wave(String id,JSONObject j){
        Catalog.Song t=library.songs.get(id);if(t==null)return;
        int token=++waveToken,request=j.optInt("request"),start=Math.max(0,j.optInt("start")),span=Math.max(250,Math.min(20000,j.optInt("span")));
        WAVES.execute(()->{
            if(token!=waveToken)return;
            try{
                Pcm pcm=Pcm.read(this,t,start,span,720,()->token!=waveToken);
                if(token==waveToken)post("wave",new JSONObject().put("id",id).put("request",request).put("values",new JSONArray(pcm.peaks)));
            }catch(Exception e){if(token==waveToken)post("noWave",request);}
        });
    }
    void history(String id,String op,JSONObject j){
        Catalog.WORK.execute(()->{
            if(!library.songs.containsKey(id))return;
            try{
                Revisions rev=new Revisions(library,id);
                if(op.equals("remember")){
                    rev.save(j.getString("raw"),j.optInt("delta"));return;
                }
                if(op.equals("recall"))post("revision",rev.get(j.getLong("when")).put("id",id));
                else post("history",new JSONObject().put("id",id).put("items",rev.list()));
            }catch(Exception e){error("이력을 처리하지 못했습니다. 저장 공간을 확인하세요.");}
        });
    }
    void editDisplay(String id,JSONObject fields,Uri cover){
        Catalog.WORK.execute(()->{
            try{
                if(fields!=null)library.updateInfo(id,fields);
                else library.updateArt(id,cover);
                JSONObject meta=library.songs.get(id).json(false);
                runOnUiThread(()->{
                    if(isDestroyed())return;
                    if(service!=null&&id.equals(service.id))service.publish();
                    send("infoChanged",meta);
                });
            }catch(Exception e){error(fields!=null?"곡 정보를 저장하지 못했습니다.":"16MB 이하의 이미지 파일을 선택해 주세요.");}
        });
    }
    void immersive(boolean value){
        Window w=getWindow();
        if(Build.VERSION.SDK_INT>=30){
            WindowInsetsController c=w.getInsetsController();
            if(c!=null){
                if(value){
                    c.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                    c.hide(WindowInsets.Type.systemBars());
                }else c.show(WindowInsets.Type.systemBars());
            }
        }else w.getDecorView().setSystemUiVisibility(value?
            View.SYSTEM_UI_FLAG_FULLSCREEN|View.SYSTEM_UI_FLAG_HIDE_NAVIGATION|View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY:View.SYSTEM_UI_FLAG_VISIBLE);
    }
    volatile Backup backup;
    boolean refreshing,again,manualRefresh;
    final Handler main=new Handler(Looper.getMainLooper());
    final Runnable rescan=()->refresh(false);
    final android.database.ContentObserver observer=new android.database.ContentObserver(main){
        @Override public void onChange(boolean self){schedule(1300);}
    };
    final BroadcastReceiver storage=new BroadcastReceiver(){
        @Override public void onReceive(Context c,Intent event){
            Journal.record(c,"storage_change");if(!visible&&initialized)refresh(false);else schedule(900);
        }
    };
    void schedule(long delay){
        main.removeCallbacks(rescan);
        if(visible&&initialized)main.postDelayed(rescan,delay);
    }
    void refresh(boolean manual){
        if(library==null)return;
        if(refreshing){again=true;manualRefresh|=manual;return;}
        refreshing=true;
        Catalog.WORK.execute(()->{
            try{
                Catalog.Stats stats=library.refresh();
                if(stats.failed>0)Journal.record(this,"scan_partial");
                if(stats.dirty()){
                    runOnUiThread(()->{if(service!=null&&!isDestroyed())service.libraryChanged("");});
                    publishList("",false);
                }
                if(manual||stats.dirty())post("message","추가 "+stats.added+" · 변경 "+stats.changed+" · 연결 끊김 "+stats.lost+" · 복구 "+stats.found+(stats.failed>0?" · 읽기 실패 "+stats.failed:""));
            }catch(Exception e){Journal.record(this,"scan_error");if(manual)error("폴더 접근 권한을 확인하세요.");}
            finally{runOnUiThread(()->{
                refreshing=false;
                if(again&&visible){boolean next=manualRefresh;again=manualRefresh=false;refresh(next);}
                else schedule(120000);
            });}
        });
    }
    @Override public void onTrimMemory(int level){super.onTrimMemory(level);if(library!=null)library.images.evictAll();}
    void picker(int code,String type,String name){
        Intent intent=new Intent(name==null?Intent.ACTION_OPEN_DOCUMENT:Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE).setType(type);
        if(name!=null)intent.putExtra(Intent.EXTRA_TITLE,name);
        if(code==LINK_MANY)intent.putExtra(Intent.EXTRA_ALLOW_MULTIPLE,true);
        if(code==RELINK)intent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        startActivityForResult(intent,code);
    }
    void restore(Uri uri,int index){
        Catalog.WORK.execute(()->{
            try{post("restoreData",backup.prepare(uri,index));}
            catch(Exception e){Journal.record(this,"backup_invalid");error("백업을 읽을 수 없습니다. SyncNote ZIP 파일을 확인하세요.");}
        });
    }
    void exportTo(Uri uri,int code){
        Catalog.WORK.execute(()->{
            try(OutputStream out=library.resolver.openOutputStream(uri,"wt")){
                if(code==REPORT)out.write(Journal.report(library).toString(2).getBytes(StandardCharsets.UTF_8));
                else try(InputStream in=new FileInputStream(backup.slots[backup.latest()])){Backup.copy(in,out);}
                post("message",code==REPORT?"진단 기록을 저장했습니다.":"백업 파일을 저장했습니다.");
            }catch(Exception e){Journal.record(this,"export_error");error("파일을 저장하지 못했습니다.");}
        });
    }
    void backup(String raw){
        Catalog.WORK.execute(()->{
            try{
                JSONObject j=new JSONObject(raw);
                backup.save(j.getJSONObject("values"));
                if(j.optBoolean("restorePoint"))post("restoreReady",true);
                post("dates",backup.dates());
                if(j.optBoolean("export"))runOnUiThread(()->{if(!isDestroyed())picker(EXPORT,"application/zip","SyncNote-backup.zip");});
                else if(j.optBoolean("notify"))post("message","백업을 저장했습니다.");
            }catch(Exception e){Journal.record(this,"backup_error");post("backupFailed",true);error("백업에 실패했습니다. 저장 공간과 가사 파일 크기를 확인하세요.");}
        });
    }
    WebView web;
    Playback service;
    Catalog library;
    boolean loaded,visible,bound,initialized;
    String lyricTarget="",saving="";
    Uri incoming;
    Runnable pendingResult;
    final ServiceConnection connection=new ServiceConnection(){
        public void onServiceConnected(ComponentName n,IBinder b){
            service=((Playback.Connection)b).get();if(visible)service.listener=MainActivity.this;initialize();
        }
        public void onServiceDisconnected(ComponentName n){service=null;initialized=false;}
    };
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        // Read large indexes on the catalog worker before binding playback.
        Catalog.WORK.execute(()->{
            Catalog catalog=Catalog.get(this);
            runOnUiThread(()->{
                if(isDestroyed())return;
                library=catalog;backup=new Backup(library);
                bound=bindService(new Intent(this,Playback.class),connection,BIND_AUTO_CREATE);
            });
        });
        IntentFilter filter=new IntentFilter();filter.addDataScheme("file");
        for(String a:new String[]{Intent.ACTION_MEDIA_MOUNTED,Intent.ACTION_MEDIA_UNMOUNTED,Intent.ACTION_MEDIA_EJECT,Intent.ACTION_MEDIA_REMOVED,Intent.ACTION_MEDIA_BAD_REMOVAL})filter.addAction(a);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(storage,filter,RECEIVER_NOT_EXPORTED);else registerReceiver(storage,filter);
        web=new WebView(this);web.setBackgroundColor(0xff11121a);
        IntentFilter power=new IntentFilter(PowerManager.ACTION_POWER_SAVE_MODE_CHANGED);
        if(Build.VERSION.SDK_INT>=33)registerReceiver(powerChanges,power,RECEIVER_NOT_EXPORTED);
        else registerReceiver(powerChanges,power);
        FrameLayout frame=new FrameLayout(this);frame.setBackgroundColor(0xff11121a);frame.addView(web);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            getWindow().setStatusBarColor(0);
            getWindow().setNavigationBarColor(0);
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                // The WebView draws artwork under the status/navigation bars. Keep the keyboard
                // outside the viewport so that text editors still resize when it appears.
                boolean keyboard=insets.isVisible(WindowInsets.Type.ime());
                v.setPadding(i.left,0,i.right,keyboard?i.bottom:0);
                topInset=i.top;bottomInset=keyboard?0:i.bottom;
                publishInsets();return WindowInsets.CONSUMED;
            });
        }
        setContentView(frame);
        WebSettings s=web.getSettings();s.setJavaScriptEnabled(true);s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);s.setAllowContentAccess(false);s.setBlockNetworkLoads(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.addJavascriptInterface(new Bridge(),"Android");
        web.setWebViewClient(new WebViewClient(){
            @Override public boolean shouldOverrideUrlLoading(WebView v,WebResourceRequest r){return true;}
            @Override public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
                Uri u=r.getUrl();String p=u.getPath();
                if("https".equals(u.getScheme())&&"syncnote.invalid".equals(u.getHost())&&p!=null)try{
                    if(p.matches("/(art|small)/([a-f0-9]{32}|d[0-5])"))return response("image/jpeg",library.image(u.getLastPathSegment(),p.startsWith("/small/")));
                    if(p.matches("/(index\\.html|stage\\.css|stage\\.js|mobile\\.css|mobile\\.js|backdrop\\.js|tools\\.js|lyrics\\.js|icons\\.js|albums\\.png)")){
                        String type=p.endsWith(".css")?"text/css":p.endsWith(".js")?"application/javascript":p.endsWith(".png")?"image/png":"text/html";
                        return response(type,getAssets().open(p.substring(1)));
                    }
                }catch(IOException ignored){}
                return response("text/plain",new ByteArrayInputStream(new byte[0]));
            }
        });
        if(state!=null){lyricTarget=state.getString("target","");saving=state.getString("export","");}
        else incoming=viewUri(getIntent());
        web.loadUrl(ORIGIN+"index.html");
    }
    static WebResourceResponse response(String type,InputStream stream){
        return new WebResourceResponse(type,type.startsWith("image/")?null:"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),stream);
    }
    @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);b.putString("target",lyricTarget);b.putString("export",saving);}
    Uri viewUri(Intent i){
        if(i==null||!Intent.ACTION_VIEW.equals(i.getAction()))return null;
        Uri u=i.getData();return u!=null&&"content".equals(u.getScheme())?u:null;
    }
    @Override public void onNewIntent(Intent i){
        super.onNewIntent(i);setIntent(i);incoming=viewUri(i);if(initialized)external();
    }
    void external(){
        if(incoming==null)return;
        Uri uri=incoming;incoming=null;persist(uri);importTracks(Collections.singletonList(uri),null,true);
    }
    @Override public void onResume(){super.onResume();visible=true;web.onResume();publishEnvironment();Updates.resume(this);
        try{getContentResolver().registerContentObserver(android.provider.MediaStore.Audio.Media.EXTERNAL_CONTENT_URI,true,observer);}catch(Exception ignored){}
        schedule(800);
        if(service!=null){service.listener=this;service.wake();changed(true);}}
    @Override public void onPause(){Updates.pause(this);visible=false;publishEnvironment();main.removeCallbacks(rescan);getContentResolver().unregisterContentObserver(observer);
        if(service!=null){service.listener=null;service.persist();service.wake();}web.onPause();super.onPause();}
    @Override protected void onStop(){Updates.stop(this);super.onStop();}
    @Override public void onDestroy(){
        waveToken++;
        unregisterReceiver(powerChanges);unregisterReceiver(storage);main.removeCallbacksAndMessages(null);
        loaded=false;if(service!=null&&service.listener==this)service.listener=null;
        if(bound)unbindService(connection);
        web.removeJavascriptInterface("Android");((ViewGroup)web.getParent()).removeView(web);web.destroy();super.onDestroy();
    }
    @Override public void onBackPressed(){
        if(!loaded){finish();return;}
        web.evaluateJavascript("window.goBack?goBack():false",value->{if(!"true".equals(value))moveTaskToBack(true);});
    }
    void send(String kind,Object value){
        if(!loaded||isDestroyed())return;
        try{
            String js="window.receive.apply(null,"+new JSONArray().put(kind).put(value).toString()+")";
            web.evaluateJavascript(js.replace("\u2028","\\u2028").replace("\u2029","\\u2029"),null);
        }catch(Exception ignored){}
    }
    void post(String kind,Object value){runOnUiThread(()->send(kind,value));}
    public void changed(boolean full){try{if(service!=null&&initialized&&visible)send("state",service.snapshot(full));}catch(Exception ignored){}}
    public void error(String s){Journal.record(this,"operation_error");post("error",s);}
    void initialize(){
        if(!loaded||service==null||initialized)return;
        initialized=true;publishList("",false);external();schedule(1200);
        if(pendingResult!=null){Runnable next=pendingResult;pendingResult=null;next.run();}
    }
    void publishList(String next,boolean play){
        Catalog.WORK.execute(()->{
            try{
                JSONArray data=library.list();
                post("batchStart",true);
                for(int n=0;n<data.length();n+=350){
                    JSONArray batch=new JSONArray();
                    for(int k=n;k<Math.min(data.length(),n+350);k++)batch.put(data.get(k));
                    String js="window.receive('batch',"+batch.toString()+")";
                    runOnUiThread(()->{if(!isDestroyed()&&loaded)web.evaluateJavascript(js,null);});
                }
                runOnUiThread(()->{
                    if(isDestroyed()||service==null)return;
                    try{
                        send("catalog",new JSONObject().put("dates",backup.dates()).put("state",service.snapshot(true)).put("next",next).put("play",play));
                    }catch(Exception e){error("보관함을 불러오지 못했습니다.");}
                });
            }catch(Exception e){error("보관함을 읽을 수 없습니다.");}
        });
    }
    final class Bridge{
        @JavascriptInterface public void post(String msg){
            if(msg==null||msg.length()>16000000)return;
            if(msg.startsWith("{\"op\":\"backup\",")){if(backup!=null)backup(msg);return;}
            runOnUiThread(()->{
                if(isDestroyed())return;
                try{dispatch(new JSONObject(msg));}catch(Exception e){error("작업을 완료하지 못했습니다. 다시 시도해 주세요.");}
            });
        }
    }
    void dispatch(JSONObject j)throws Exception{
        String op=j.optString("op"),id=j.optString("id");
        if("ready".equals(op)){loaded=true;initialized=false;publishEnvironment();publishInsets();Updates.render(this);initialize();return;}
        if("updates".equals(op)){if(visible)Updates.command(this,j.optString("action"),j.optBoolean("value"));return;}
        if("stamp".equals(op)){
            send("stamp",new JSONObject().put("id",service==null?"":service.id)
                .put("at",service==null?0:service.position()).put("token",j.optInt("token")));
            return;
        }
        if(service==null)return;
        switch(op){
            case "audio":case "folder":case "sub":{
                if(op.equals("folder")){
                    startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION|Intent.FLAG_GRANT_PREFIX_URI_PERMISSION),FOLDER);
                }else{
                    boolean audio=op.equals("audio");
                    if(!audio){if(!library.songs.containsKey(id))return;lyricTarget=id;}
                    Intent pick=new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                        .setType(audio?"audio/*":"*/*").putExtra(Intent.EXTRA_ALLOW_MULTIPLE,audio)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                    startActivityForResult(pick,audio?AUDIO:SUB);
                }return;
            }
            case "linkMany":case "lyricsZip":{
                Catalog.WORK.execute(()->{
                    LyricBatch batch=new LyricBatch(library);
                    try{
                        JSONArray ids=j.getJSONArray("ids");
                        if(op.equals("linkMany")){
                            batch.select(ids);
                            runOnUiThread(()->{if(!isDestroyed())picker(LINK_MANY,"*/*",null);});
                        }else{
                            int count=batch.export(ids,j.getJSONObject("edits"));
                            if(count==0){batch.file("export.zip").delete();error("내보낼 가사가 없습니다.");return;}
                            post("message",ids.length()+"곡 중 "+count+"곡의 가사를 준비했습니다.");
                            runOnUiThread(()->{if(!isDestroyed())picker(ZIP_LYRICS,"application/zip","SyncNote-lyrics-"+count+".zip");});
                        }
                    }catch(Exception e){error("가사 일괄 작업에 실패했습니다. 곡 수와 저장 공간을 확인하세요.");}
                });return;
            }
            case "wave":wave(id,j);return;
            case "cancelWave":waveToken++;return;
            case "output":
                if(Build.VERSION.SDK_INT>=34){
                    try{if(android.media.MediaRouter2.getInstance(this).showSystemOutputSwitcher())return;}
                    catch(RuntimeException ignored){}
                }
                try{startActivity(new Intent(android.provider.Settings.ACTION_BLUETOOTH_SETTINGS));}
                catch(RuntimeException e){error("기기 설정에서 오디오 출력을 선택하세요.");}
                return;
            case "immersive":immersive(j.optBoolean("value"));return;
            case "history":case "recall":case "remember":history(id,op,j);return;
            case "trackInfo":editDisplay(id,j,null);return;
            case "artReset":editDisplay(id,null,null);return;
            case "pickArt":
                if(!library.songs.containsKey(id))return;
                lyricTarget=id;picker(ART,"image/*",null);return;
            case "statistics":{
                service.recordTime();
                SharedPreferences data=service.stats;
                Catalog.WORK.execute(()->{
                    try{post("statistics",new JSONObject(data.getAll()));}catch(Exception e){error("통계를 불러오지 못했습니다.");}
                });return;
            }
            case "lineHits":{
                if(!library.songs.containsKey(id))return;
                int token=j.optInt("token");
                Catalog.WORK.execute(()->{
                    try{post("lineHits",new JSONObject().put("token",token).put("text",library.lyrics(id)));}
                    catch(Exception e){error("가사를 읽을 수 없습니다.");}
                });return;
            }
            case "lyricSearch":{
                String q=j.optString("query").trim();if(q.isEmpty()||q.length()>120)return;
                send("busy","가사를 검색하고 있습니다…");
                Catalog.WORK.execute(()->{
                    try{post("lyricMatches",library.findLyrics(q));}catch(Exception e){error("가사를 검색하지 못했습니다.");}
                    finally{post("busy","");}
                });return;
            }
            case "readList":picker(READ_LIST,"*/*",null);return;
            case "writeList":{
                String name=j.getString("name").replaceAll("[^가-힣a-zA-Z0-9 _.-]","_");
                String value=j.getString("text");
                if(!value.startsWith("#EXTM3U")||value.getBytes(StandardCharsets.UTF_8).length>4*1024*1024)throw new IOException();
                Catalog.WORK.execute(()->{
                    try{
                        Catalog.write(new android.util.AtomicFile(new File(getFilesDir(),"playlist.m3u8")),value.getBytes(StandardCharsets.UTF_8));
                        runOnUiThread(()->{if(!isDestroyed())picker(WRITE_LIST,"application/octet-stream",name.substring(0,Math.min(name.length(),60))+".m3u8");});
                    }catch(Exception e){error("재생목록을 준비하지 못했습니다.");}
                });return;
            }
            case "refresh":refresh(true);return;
            case "adopt":{
                String from=j.getString("from");
                if(from.equals(service.id)||!id.matches("[a-f0-9]{32}")||!from.matches("[a-f0-9]{32}"))return;
                Catalog.WORK.execute(()->{
                    try{
                        library.adopt(id,from);
                        runOnUiThread(()->{
                            if(service==null||isDestroyed())return;
                            service.queue.remove(from);service.linear.remove(from);service.queueDirty=true;
                            service.libraryChanged(id);service.signal();
                        });
                        publishList("",false);post("message","기존 곡의 가사와 목록을 유지해 연결했습니다.");
                    }catch(Exception e){error("연결할 수 없습니다. 파일 접근 권한을 확인하세요.");}
                });return;
            }
            case "relink":
                if(!id.matches("[0-9a-f]{32}")||!library.songs.containsKey(id))return;
                lyricTarget=id;picker(RELINK,"audio/*",null);return;
            case "duplicates":
                send("busy","같은 크기의 파일 내용을 비교하는 중…");
                Catalog.WORK.execute(()->{
                    try{post("duplicates",library.duplicates());}
                    catch(Exception e){error("중복 검사를 마치지 못했습니다.");}
                    finally{post("busy","");}
                });return;
            case "health":
                Catalog.WORK.execute(()->{
                    try{post("health",Journal.report(library).put("dates",backup.dates()));}
                    catch(Exception e){error("기록을 열지 못했습니다.");}
                });return;
            case "report":picker(REPORT,"application/json","SyncNote-diagnostics.json");return;
            case "importBackup":picker(IMPORT,"*/*",null);return;
            case "restore":restore(null,j.optInt("index"));return;
            case "merge":
                Catalog.WORK.execute(()->{
                    try{
                        JSONObject parts=j.getJSONObject("parts");backup.merge(parts);
                        if(parts.optBoolean("library"))library.refresh();
                        runOnUiThread(()->{if(!isDestroyed()){loaded=initialized=false;web.reload();}});
                    }catch(Exception e){Journal.record(this,"restore_error");post("restoreFailed",true);}
                });return;
            case "read":read(id,false);return;
            case "lyricAudit":{
                int token=j.optInt("token");
                Catalog.WORK.execute(()->{
                    try{
                        JSONObject reply=new JSONObject().put("id",id).put("token",token);
                        try{reply.put("text",library.lyrics(id));}catch(Exception ex){reply.put("failed",true);}
                        post("lyricAudit",reply);
                    }catch(Exception e){error("가사 검사 실패");}
                });return;
            }
            case "lyricCandidate":case "acceptCandidate":{
                Catalog.WORK.execute(()->{
                    try{
                        Uri u=library.lyricCandidates.get(id);
                        if(u==null||!library.songs.containsKey(id)){post("message","비슷한 이름의 가사 후보가 없습니다. 폴더를 갱신해 보세요.");return;}
                        if("lyricCandidate".equals(op)){
                            post("lyricCandidate",new JSONObject().put("id",id).put("name",library.display(u)).put("key",u.toString()));
                        }else{
                            if(!u.toString().equals(j.optString("key"))){error("후보가 바뀌었습니다. 다시 확인하세요.");return;}
                            library.importLyrics(id,u);library.lyricCandidates.remove(id);read(id,true);
                        }
                    }catch(Exception e){error("가사 후보를 읽지 못했습니다.");}
                });return;
            }
            case "save":{
                if(!library.songs.containsKey(id)||!saving.isEmpty())return;
                String text=j.getString("text");
                if(text.isEmpty()||text.length()>2500000)throw new IOException();
                String filename=library.songs.get(id).title.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]","_");
                String type=j.optString("format","lrc");if(!type.matches("lrc|vtt|srt"))throw new IOException();
                final String name=filename.substring(0,Math.min(80,filename.length()))+"."+type;
                final String token=UUID.randomUUID().toString();
                saving=token;
                Catalog.WORK.execute(()->{
                    try{
                        Catalog.write(new android.util.AtomicFile(exportFile(token)),text.getBytes(StandardCharsets.UTF_8));
                        runOnUiThread(()->{
                            if(isDestroyed())return;
                            try{
                                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                    .setType("application/octet-stream").putExtra(Intent.EXTRA_TITLE,name),SAVE);
                            }catch(Exception e){discardExport();error("저장 위치를 선택할 수 없습니다.");}
                        });
                    }catch(IOException e){runOnUiThread(()->{discardExport();error("내보낼 가사를 준비하지 못했습니다.");});}
                });
                return;
            }
            case "remove":{
                if(id.equals(service.id)){error("다른 곡으로 바꾼 뒤 제외해 주세요.");return;}
                service.queue.remove(id);service.linear.remove(id);service.queueDirty=true;service.reprime();service.signal();
                Catalog.WORK.execute(()->{try{library.remove(id);publishList("",false);}catch(Exception e){error("보관함에서 제외하지 못했습니다.");}});return;
            }
            case "screen":web.setKeepScreenOn(j.optBoolean("value"));return;
            default:service.command(j);
        }
    }
    void read(String id,boolean replace){
        Catalog.WORK.execute(()->{
            try{post("lyrics",new JSONObject().put("id",id).put("text",library.lyrics(id)).put("replace",replace));}
            catch(Exception e){error("가사를 읽지 못했습니다.");}
        });
    }
    void persist(Uri uri){
        try{getContentResolver().takePersistableUriPermission(uri,Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(Exception ignored){}
    }
    void importTracks(List<Uri> files,Uri tree,boolean play){
        send("busy","음악을 읽고 있습니다…");
        Catalog.WORK.execute(()->{
            Catalog.Stats stats=new Catalog.Stats();
            try{
                if(tree!=null)library.scan(tree,stats,n->post("busy",n+"곡 읽는 중…"));
                else for(Uri u:files)try{
                    String id=library.add(u,library.display(u),null);
                    if(stats.first.isEmpty())stats.first=id;
                    if(++stats.read%20==0)post("busy",stats.read+"곡 읽는 중…");
                }catch(Exception ex){stats.failed++;}
                if(stats.failed>0)Journal.record(this,"import_partial");
                library.save();
                runOnUiThread(()->{if(service!=null&&!isDestroyed())service.libraryChanged("");});
                publishList(stats.first,play);
                post("message",stats.read+"곡 확인"+(stats.failed>0?" · "+stats.failed+"개 읽기 실패":""));
            }catch(Exception e){error("음악을 추가하지 못했습니다. 파일 접근 권한을 확인하세요.");}
            finally{post("busy","");}
        });
    }
    File exportFile(String token){
        if(!token.matches("[a-f0-9-]{36}"))throw new IllegalArgumentException();
        return new File(getFilesDir(),"pending-"+token+".lrc");
    }
    void discardExport(){
        if(!saving.isEmpty()){new android.util.AtomicFile(exportFile(saving)).delete();saving="";}
    }
    @Override protected void onActivityResult(int code,int result,Intent data){
        super.onActivityResult(code,result,data);
        if(!initialized){pendingResult=()->handleResult(code,result,data);return;}
        handleResult(code,result,data);
    }
    void handleResult(int code,int result,Intent data){
        if(code==LINK_MANY||code==ZIP_LYRICS){
            LyricBatch batch=new LyricBatch(library);
            if(result!=RESULT_OK||data==null){batch.file(code==LINK_MANY?"selection":"export.zip").delete();return;}
            Catalog.WORK.execute(()->{
                try{
                    if(code==LINK_MANY){
                        List<Uri> files=new ArrayList<>();ClipData cd=data.getClipData();
                        if(cd!=null){
                            for(int i=0;i<cd.getItemCount();i++){Uri v=cd.getItemAt(i).getUri();if(v!=null)files.add(v);}
                        }else if(data.getData()!=null)files.add(data.getData());
                        String summary=batch.connect(files);publishList("",false);post("message",summary);
                    }else{
                        try(InputStream in=new FileInputStream(batch.file("export.zip"));OutputStream out=library.resolver.openOutputStream(data.getData(),"wt")){
                            Backup.copy(in,out);
                        }finally{batch.file("export.zip").delete();}
                        post("message","가사 ZIP을 저장했습니다.");
                    }
                }catch(Exception e){error("가사 파일 권한이나 저장 공간을 확인하세요.");}
            });return;
        }
        if(result!=RESULT_OK||data==null||(code==SAVE&&data.getData()==null)){if(code==SAVE)discardExport();return;}
        Uri u=data.getData();
        if(u!=null&&(code==READ_LIST||code==WRITE_LIST)){
            Catalog.WORK.execute(()->{
                try{
                    if(code==READ_LIST){
                        try(InputStream in=library.resolver.openInputStream(u)){
                            String text=Catalog.decode(Backup.read(in,4*1024*1024));
                            if(text.indexOf(0)>=0)throw new IOException();
                            post("playlistFile",new JSONObject().put("text",text).put("name",library.display(u)));
                        }
                    }else{
                        File file=new File(getFilesDir(),"playlist.m3u8");
                        try(InputStream in=new FileInputStream(file);OutputStream out=library.resolver.openOutputStream(u,"wt")){Backup.copy(in,out);}
                        file.delete();post("message","M3U8 재생목록을 저장했습니다.");
                    }
                }catch(Exception e){error("목록 파일을 처리하지 못했습니다. 4MB 이하의 M3U 또는 M3U8을 사용하세요.");}
            });return;
        }
        if(u!=null&&code==RELINK){
            String id=lyricTarget;persist(u);
            Catalog.WORK.execute(()->{
                try{
                    library.relink(id,u);
                    runOnUiThread(()->{if(service!=null&&!isDestroyed())service.libraryChanged(id);});
                    publishList("",false);post("message","기존 곡에 음원을 다시 연결했습니다.");
                }catch(IllegalArgumentException e){error("이미 등록된 파일입니다. 새로 등록된 항목을 먼저 보관함에서 제외하세요.");}
                catch(Exception e){error("선택한 음원을 연결하지 못했습니다.");}
            });
        }else if(u!=null&&code==IMPORT)restore(u,-1);
        else if(u!=null&&(code==REPORT||code==EXPORT))exportTo(u,code);
        else if(code==AUDIO){
            ArrayList<Uri> files=new ArrayList<>();ClipData cd=data.getClipData();
            if(cd==null){if(u!=null)files.add(u);}
            else for(int i=0;i<cd.getItemCount();i++){Uri v=cd.getItemAt(i).getUri();if(v!=null)files.add(v);}
            for(Uri v:files)persist(v);
            importTracks(files,null,false);
        }else if(u!=null&&code==FOLDER){persist(u);importTracks(null,u,false);}
        else if(u!=null&&code==ART){editDisplay(lyricTarget,null,u);}
        else if(u!=null&&code==SUB){
            String id=lyricTarget;
            Catalog.WORK.execute(()->{
                try{library.importLyrics(id,u);read(id,true);}
                catch(Exception e){error("2MB 이하의 LRC, SRT 또는 VTT 파일을 선택하세요.");}
            });
        }else if(u!=null&&code==SAVE){
            if(saving.isEmpty()){error("저장할 가사를 다시 선택하세요.");return;}
            android.util.AtomicFile pending=new android.util.AtomicFile(exportFile(saving));saving="";
            Catalog.WORK.execute(()->{
                try{
                    byte[] bytes=pending.readFully();
                    if(bytes.length==0)throw new IOException();
                    try(OutputStream out=getContentResolver().openOutputStream(u,"wt")){
                        if(out==null)throw new IOException();
                        out.write(bytes);out.flush();
                    }
                }catch(Exception e){error("저장하지 못했습니다. 다른 위치를 선택하세요.");return;}
                finally{pending.delete();}
                post("message","가사 파일을 저장했습니다.");
            });
        }
    }
}

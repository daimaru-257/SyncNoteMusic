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
    private boolean keyboardVisible;
    private void publishInsets(){
        JSONArray values=new JSONArray().put(topInset).put(bottomInset);
        if(Build.VERSION.SDK_INT>=30)values.put(keyboardVisible);
        send("insets",values);
    }
    private int chargeLevel=-1;
    private boolean plugged;
    private void publishEnvironment(){
        PowerManager pm=(PowerManager)getSystemService(POWER_SERVICE);
        boolean animationsOff=!android.animation.ValueAnimator.areAnimatorsEnabled();
        boolean saver=pm.isPowerSaveMode()||animationsOff;
        if(service!=null)service.lowPower=saver;
        try{send("environment",new JSONObject().put("visible",visible).put("saver",saver).put("animationsOff",animationsOff)
                .put("night",(getResources().getConfiguration().uiMode&android.content.res.Configuration.UI_MODE_NIGHT_MASK)==android.content.res.Configuration.UI_MODE_NIGHT_YES)
                .put("level",chargeLevel).put("plugged",plugged));}
        catch(JSONException ignored){}
    }
    @Override public void onConfigurationChanged(android.content.res.Configuration cfg){
        super.onConfigurationChanged(cfg);
        if(loaded)publishEnvironment();
    }
    private final BroadcastReceiver powerChanges=new BroadcastReceiver(){
        @Override public void onReceive(Context context,Intent intent){
            if(Intent.ACTION_BATTERY_CHANGED.equals(intent.getAction())){
                int level=intent.getIntExtra(BatteryManager.EXTRA_LEVEL,-1);
                int scale=intent.getIntExtra(BatteryManager.EXTRA_SCALE,0);
                int next=level<0||scale<=0?-1:Math.min(100,Math.round(100f*level/scale));
                boolean power=intent.getIntExtra(BatteryManager.EXTRA_PLUGGED,0)!=0;
                if(next==chargeLevel&&power==plugged)return;
                chargeLevel=next;
                plugged=power;
            }
            publishEnvironment();
        }
    };
    static final String ORIGIN="https://syncnote.invalid/";
    static final int AUDIO=20,FOLDER=21,SUB=22,SAVE=23;
    static final int READ_LIST=28;
    private final PlaylistExports listExports=new PlaylistExports();
    static final int RELINK=24,IMPORT=25,EXPORT=26,REPORT=27;
    static final int ART=30,LINK_MANY=31,ZIP_LYRICS=32,COMPARE=33,BULK_ART=34,LIST_ART=35,LIST_CAMERA=36;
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
                if(op.equals("versionSave")){
                    if(!rev.named(j.getString("name"),j.getString("raw"),j.getInt("delta"))){
                        error("이름 붙인 버전이 12개입니다. 필요 없는 버전을 삭제하세요.");return;
                    }
                }
                if(op.equals("versionDelete"))rev.removeNamed(j.getLong("when"));
                if(op.equals("recall"))post("revision",rev.get(j.getLong("when")).put("id",id));
                else post("history",new JSONObject().put("id",id).put("items",rev.list()).put("changed",!op.equals("history")));
            }catch(Exception e){error("이력을 처리하지 못했습니다. 저장 공간을 확인하세요.");}
        });
    }
    void editDisplay(String id,JSONObject fields,Uri cover,String request){
        Catalog.WORK.execute(()->{
            try{
                if(fields!=null)library.updateInfo(id,fields);
                else library.updateArt(id,cover);
                JSONObject meta=library.songs.get(id).json(false).put("infoRequest",request);
                runOnUiThread(()->{
                    if(isDestroyed())return;
                    if(service!=null&&id.equals(service.id))service.publish();
                    send("infoChanged",meta);
                });
            }catch(Exception e){error(fields!=null?"곡 정보를 저장하지 못했습니다.":"16MB 이하의 이미지 파일을 선택해 주세요.");}
        });
    }
    void applyBatch(JSONArray rows,boolean artwork,Uri source){
        post("busy",artwork?"표지를 적용하고 있습니다…":"곡 정보를 저장하고 있습니다…");
        Catalog.WORK.execute(()->{
            try{
                int count;
                if(artwork)count=library.bulkArt(rows,source);
                else{library.bulkInfo(rows);count=rows.length();}
                runOnUiThread(()->{if(!isDestroyed()&&service!=null)service.publish();});
                publishList("",false);
                post("batchSaved",new JSONObject().put("count",count).put("requested",rows.length()));
            }catch(Exception ex){
                error(artwork?"표지 크기와 저장 공간을 확인하세요. 사진은 16MB, 직접 지정한 표지는 합계 96MB까지입니다.":"보관함이 바뀌었거나 저장할 수 없습니다. 곡 정보를 다시 확인하세요.");
            }finally{post("busy","");}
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
                if(manual||stats.dirty())post("message","추가 "+stats.added+" · 변경 "+stats.changed+" · 연결 끊김 "+(stats.lost-stats.permission)+(stats.permission>0?" · 읽기 권한 필요 "+stats.permission:"")+" · 복구 "+stats.found+(stats.failed>0?" · 읽기 실패 "+stats.failed:""));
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
    // Only Catalog.WORK accesses the token for the shared restore.zip.
    private static String preparedRestore="",stagedTicket="";
    private String importTicket="";
    void restore(Uri uri,int index,String ticket,long date){
        Catalog.WORK.execute(()->{
            preparedRestore=stagedTicket="";
            try{
                if(ticket.isEmpty()||(uri==null&&(index<0||index>Backup.LAST_RETRY||date<=0||backup.dates().optLong(index)!=date)))throw new IOException();
                JSONObject payload=backup.prepare(uri,index).put("ticket",ticket);
                preparedRestore=ticket;
                post("restoreData",payload);
            }
            catch(Exception e){Journal.record(this,"backup_invalid");post("restoreReadFailed",ticket);}
        });
    }
    private String backupToken="";
    private void discardBackup(){
        BackupExport.discard(getCacheDir(),backupToken);backupToken="";
    }
    void exportTo(Uri uri,int code){
        final String token=backupToken;
        if(code==EXPORT)backupToken="";
        Catalog.WORK.execute(()->{
            try{
                if(code==REPORT){
                    try(OutputStream out=library.resolver.openOutputStream(uri,"wt")){
                        out.write(Journal.report(library).toString(2).getBytes(StandardCharsets.UTF_8));
                    }
                }else try(InputStream in=new FileInputStream(BackupExport.pending(getCacheDir(),token));
                          OutputStream out=library.resolver.openOutputStream(uri,"wt")){
                    Backup.copy(in,out);
                }
                post("message",code==REPORT?"진단 기록을 저장했습니다.":"백업 파일을 저장했습니다.");
            }catch(Exception e){Journal.record(this,"export_error");error("파일을 저장하지 못했습니다.");}
            finally{if(code==EXPORT)BackupExport.discard(getCacheDir(),token);}
        });
    }
    void backup(String raw){
        Catalog.WORK.execute(()->{
            String point=null,job="";boolean deferred=false,exporting=false;
            try{
                JSONObject j=new JSONObject(raw);
                if(j.optBoolean("restorePoint")){
                    String ticket=point=j.getString("ticket");
                    if(ticket.isEmpty()||!preparedRestore.equals(ticket))throw new IOException();
                    if(!backup.protect())throw new IOException();
                    backup.stage(j.getJSONObject("values"));
                    stagedTicket=ticket;
                    post("restoreReady",ticket);
                    return;
                }
                exporting=j.optBoolean("export");
                if(exporting){
                    String token=backup.exportSnapshot(j.getJSONObject("values"),getCacheDir());
                    runOnUiThread(()->{
                        if(isDestroyed()||!backupToken.isEmpty()){BackupExport.discard(getCacheDir(),token);return;}
                        backupToken=token;
                        try{picker(EXPORT,"application/zip","SyncNote-backup.zip");}
                        catch(Exception e){discardBackup();error("백업 저장 위치를 열 수 없습니다.");}
                    });
                    return;
                }
                job=j.optString("job","");
                // Recheck on the serialized writer, including jobs posted with an old UI snapshot.
                JSONArray stored=backup.dates();
                boolean replace=j.optBoolean("replaceFull")&&j.optBoolean("notify");
                if(replace&&!stored.toString().equals(String.valueOf(j.optJSONArray("expectedDates")))){
                    post("dates",stored);
                    post("backupFailed",job+"/changed");
                    return;
                }
                deferred=!replace&&(j.optBoolean("deferred")||backup.guarded()||stored.length()>2);
                if(deferred)backup.saveDeferred(j.getJSONObject("values"));
                else{backup.save(j.getJSONObject("values"));backup.clearDeferred();}
                post("snapshotSaved",new JSONObject().put("job",job).put("dates",backup.dates()).put("revision",j.optLong("revision",0)));
                if(j.optBoolean("notify"))post("message","백업을 저장했습니다.");
            }catch(Exception e){
                Journal.record(this,"backup_error");
                if(point!=null)post("restorePointFailed",point);
                else if(exporting)post("message","내보낼 ZIP을 만들지 못했습니다. 저장 공간을 확인하세요.");
                else post(deferred?"deferredBackupFailed":"backupFailed",job+(e instanceof Backup.RetryFull?"/full":"/failed"));
            }
        });
    }
    WebView web;
    Playback service;
    Catalog library;
    boolean loaded,visible,bound,initialized;
    private String listPhotoToken="";
    private void sendListPhoto(String token,String picture){
        try{post("listArt",new JSONObject().put("token",token).put("picture",picture));}
        catch(org.json.JSONException ignored){}
    }
    String lyricTarget="",saving="",bulkTargets="",artTarget="",artRequest="";
    boolean savingCsv;
    Uri incoming;
    final ArrayDeque<Runnable> pendingResults=new ArrayDeque<>();
    final ServiceConnection connection=new ServiceConnection(){
        public void onServiceConnected(ComponentName n,IBinder b){
            service=((Playback.Connection)b).get();if(visible)service.listener=MainActivity.this;publishEnvironment();initialize();
        }
        public void onServiceDisconnected(ComponentName n){service=null;initialized=false;}
    };
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        // Read large indexes on the catalog worker before binding playback.
        Catalog.WORK.execute(()->{
            Catalog catalog;
            try{catalog=Catalog.get(this);}
            catch(IllegalStateException failure){
                runOnUiThread(()->{if(!isDestroyed())new AlertDialog.Builder(this)
                    .setMessage("복구를 마치지 못했습니다. 저장 공간을 확보하고 다시 열어 주세요.")
                    .setCancelable(false).setPositiveButton("닫기",(dialog,which)->finish()).show();});
                return;
            }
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
        power.addAction(Intent.ACTION_BATTERY_CHANGED);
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
                keyboardVisible=keyboard;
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
                    if(p.matches("/(index\\.html|stage\\.css|stage\\.js|stability\\.js|motion\\.js|studio\\.js|studio\\.css|organize\\.js|organize\\.css|personal\\.js|custom\\.js|context\\.js|discover\\.js|complete\\.js|complete\\.css|music\\.css|detail\\.js|detail\\.css|collection\\.js|collection\\.css|listen\\.js|listen\\.css|mixes\\.js|interactions\\.js|mixes\\.css|settings\\.css|settings\\.js|music\\.js|discover\\.css|context\\.css|custom\\.css|personal\\.css|library\\.css|library\\.js|motion\\.css|mobile\\.css|mobile\\.js|backdrop\\.js|tools\\.js|lyrics\\.js|icons\\.js|albums\\.png)")){
                        String type=p.endsWith(".css")?"text/css":p.endsWith(".js")?"application/javascript":p.endsWith(".png")?"image/png":"text/html";
                        return response(type,getAssets().open(p.substring(1)));
                    }
                }catch(IOException ignored){}
                return response("text/plain",new ByteArrayInputStream(new byte[0]));
            }
        });
        if(state!=null){listExports.restore(state);lyricTarget=state.getString("target","");artTarget=state.getString("artTarget",lyricTarget);artRequest=state.getString("artRequest","");saving=state.getString("export","");backupToken=state.getString("backupToken","");bulkTargets=state.getString("bulkTargets","");savingCsv=state.getBoolean("savingCsv");}
        else incoming=viewUri(getIntent());
        web.loadUrl(ORIGIN+"index.html");
    }
    static WebResourceResponse response(String type,InputStream stream){
        return new WebResourceResponse(type,type.startsWith("image/")?null:"UTF-8",200,"OK",Collections.singletonMap("Cache-Control","no-store"),stream);
    }
    @Override protected void onSaveInstanceState(Bundle b){super.onSaveInstanceState(b);listExports.save(b);b.putString("target",lyricTarget);b.putString("artTarget",artTarget);b.putString("artRequest",artRequest);b.putString("export",saving);b.putString("backupToken",backupToken);b.putString("bulkTargets",bulkTargets);b.putBoolean("savingCsv",savingCsv);}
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
    @Override public void onPause(){Updates.pause(this);visible=false;main.removeCallbacks(lyricBoundary);publishEnvironment();main.removeCallbacks(rescan);getContentResolver().unregisterContentObserver(observer);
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
    // Older versions stored just the token. Keep the exact receipt for the
    // acknowledgement so a delayed response cannot clear a newer removal.
    private void notifyRemoved(String key,String receipt){
        try{
            JSONArray related=receipt.startsWith("{")?new JSONObject(receipt).getJSONArray("related"):new JSONArray();
            send("removed",new JSONObject().put("id",key).put("token",receipt).put("related",related));
        }
        catch(Exception e){error("삭제 후 설정 정리를 다시 시도합니다.");}
    }
    void initialize(){
        if(!loaded||service==null||initialized)return;
        initialized=true;
        android.content.SharedPreferences cleanup=getSharedPreferences("registration-cleanup",0);
        for(String key:cleanup.getAll().keySet())notifyRemoved(key,cleanup.getString(key,""));
        publishList("",false);external();schedule(1200);
        while(!pendingResults.isEmpty())pendingResults.removeFirst().run();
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
                        service.normalizeRecordings();
                        send("catalog",new JSONObject().put("protectedBackup",backup.guarded()).put("dates",backup.dates()).put("state",service.snapshot(true)).put("next",next).put("play",play));
                    }catch(Exception e){error("보관함을 불러오지 못했습니다.");}
                });
            }catch(Exception e){error("보관함을 읽을 수 없습니다.");}
        });
    }
    // A single additional snapshot at the next lyric boundary eliminates
    // quantization to the service's 110 ms publish interval. Never seek or
    // predict the position. The playback service remains the sole clock.
    private int lyricCueMs;
    private long lyricDeadline;
    private String lyricOwner="";
    private final Runnable lyricBoundary=new Runnable(){
        @Override public void run(){
            if(!visible||service==null||!service.ready||!service.want||!lyricOwner.equals(service.id)||SystemClock.uptimeMillis()>lyricDeadline)return;
            int left=lyricCueMs-service.position();
            if(left<=0){changed(false);return;}
            if(left<1250)main.postDelayed(this,Math.max(8,Math.round(left/Math.max(.25f,service.speed))));
        }
    };
    final class Bridge{
        @JavascriptInterface public void cueAt(int position){
            main.post(()->{
                if(!visible||service==null||!service.ready||!service.want)return;
                main.removeCallbacks(lyricBoundary);
                lyricCueMs=position;lyricOwner=service.id;lyricDeadline=SystemClock.uptimeMillis()+900;lyricBoundary.run();
            });
        }
        @JavascriptInterface public String readRecords(){
            try{return UserRecords.get(MainActivity.this).snapshot();}
            catch(Exception failure){Journal.record(MainActivity.this,"read_error");return "";}
        }
        @JavascriptInterface public long commitRecords(long expected,String changes){
            try{return UserRecords.get(MainActivity.this).commit(expected,changes);}
            catch(Exception failure){Journal.record(MainActivity.this,"write_error");return -1;}
        }
        @JavascriptInterface public long migrateRecords(long expected,String clean,String isolated){
            try{return UserRecords.get(MainActivity.this).apply(expected,clean,null,new JSONObject(isolated));}
            catch(Exception e){return -1;}
        }
        private final File drafts=new File(getFilesDir(),"draft-checkpoints");
        private final android.util.AtomicFile latest=new android.util.AtomicFile(new File(getFilesDir(),"latest-draft.json"));
        @JavascriptInterface public synchronized String lastDraft(){
            try{return new String(latest.readFully(),StandardCharsets.UTF_8);}catch(Exception e){return "";}
        }
        private boolean draftKey(String key){
            return key!=null&&key.matches("(?:draft|tap|line|words)[.](?:d[0-5]|[a-f0-9]{32})(?:[.][0-9]{1,48})?");
        }
        @JavascriptInterface public long draftRevision(String key){
            return draftKey(key)?UserRecords.get(MainActivity.this).stamp(key):-1;
        }
        @JavascriptInterface public synchronized String draftKeys(){
            JSONArray keys=new JSONArray();
            String[] files=drafts.list();
            if(files!=null)for(String k:files)if(draftKey(k))keys.put(k);
            return keys.toString();
        }
        @JavascriptInterface public synchronized String readDraftFile(String key){
            if(!draftKey(key))return "";
            try{
                JSONObject saved=new JSONObject(new String(new android.util.AtomicFile(new File(drafts,key)).readFully(),StandardCharsets.UTF_8));
                if(key.equals(saved.optString("key"))&&saved.getLong("base")>=UserRecords.get(MainActivity.this).stamp(key))return saved.toString();
            }catch(Exception ignored){}
            return "";
        }
        @JavascriptInterface public synchronized boolean checkpointAt(String key,String value,long expected){
            if(!draftKey(key)||value==null||value.length()>3500000)return false;
            try{
                UserRecords records=UserRecords.get(MainActivity.this);
                if(records.current()!=expected)return false;
                drafts.mkdirs();
                String json="{\"key\":"+JSONObject.quote(key)+",\"base\":"+expected+",\"value\":"+value+"}";
                Catalog.write(new android.util.AtomicFile(new File(drafts,key)),json.getBytes(StandardCharsets.UTF_8));
                return true;
            }catch(Exception e){return false;}
        }
        @JavascriptInterface public synchronized boolean checkpoint(String key,String value){
            if(key==null||value==null||value.length()>3500000)return false;
            if(key.isEmpty()&&value.isEmpty()){
                latest.delete();File[] files=drafts.listFiles();
                if(files!=null)for(File file:files)if(draftKey(file.getName()))new android.util.AtomicFile(file).delete();
                return true;
            }
            if(value.isEmpty()&&draftKey(key)){
                android.util.AtomicFile file=new android.util.AtomicFile(new File(drafts,key));
                file.delete();if(file.getBaseFile().exists())return false;
            }
            if(!key.matches("(?:draft|tap|line|words)[.](?:d[0-5]|[a-f0-9]{32})(?:[.][0-9]+)?"))return false;
            try{
                if(value.isEmpty()){
                    String last=lastDraft();
                    if(!last.isEmpty()&&key.equals(new JSONObject(last).optString("key"))){latest.delete();if(latest.getBaseFile().exists())return false;}
                }else{
                    String json="{\"key\":"+JSONObject.quote(key)+",\"value\":"+value+"}";
                    Catalog.write(latest,json.getBytes(StandardCharsets.UTF_8));
                }
                return true;
            }catch(Exception e){Journal.record(MainActivity.this,"draft_error");return false;}
        }
        @JavascriptInterface public boolean protectBackups(){
            return backup!=null&&backup.protect();
        }
        @JavascriptInterface public boolean restoreRecords(long expected,String encoded,String selections){
            if(backup==null||encoded==null||encoded.length()>32000000)return false;
            Catalog.WORK.execute(()->restoreTogether(expected,encoded,selections));
            return true;
        }
        @JavascriptInterface public void post(String msg){
            if(msg==null||msg.length()>21*1024*1024)return;
            if(msg.startsWith("{\"op\":\"backup\",")){if(backup!=null)backup(msg);return;}
            if(msg.length()>16000000)return;
            runOnUiThread(()->{
                if(isDestroyed())return;
                try{dispatch(new JSONObject(msg));}catch(Exception e){error("작업을 완료하지 못했습니다. 다시 시도해 주세요.");}
            });
        }
    }
    private void restoreTogether(long expected,String encoded,String selections){
        RestoreGuard guard=new RestoreGuard(this,library.dir);
        UserRecords records=UserRecords.get(this);
        String token=null,ticket="";
        try{
            JSONObject parts=new JSONObject(selections);
            ticket=parts.getString("_ticket");
            if(ticket.isEmpty()||!preparedRestore.equals(ticket)||!stagedTicket.equals(ticket)||records.current()!=expected)
                throw new IOException();
            preparedRestore=stagedTicket="";
            // Check the Android JSON representation as well as the WebView estimate.
            JSONObject delta=new JSONObject(encoded),next=new JSONObject();
            for(java.util.Iterator<String> it=delta.keys();it.hasNext();){
                String key=it.next();
                next.put(key,new org.json.JSONTokener(delta.getString(key)).nextValue());
            }
            if(next.toString().getBytes(StandardCharsets.UTF_8).length>20*Backup.MB){
                post("restoreTooLarge",ticket);return;
            }
            token=guard.begin(backup.beforeRestore());
            backup.merge(parts);
            // Persist source preferences before recording the commit marker.
            if(!getSharedPreferences("sources",0).edit().putStringSet("trees",new HashSet<>(library.roots))
                    .putStringSet("excluded",new HashSet<>(library.excluded)).commit())throw new IOException();
            if(records.apply(expected,encoded,token,null)<0)throw new IOException();
        }catch(Exception e){
            Journal.record(this,"restore_error");
            if(token!=null)try{guard.recover();library.reloadCatalog();}
            catch(Exception failure){post("recoveryNeeded",true);return;}
            post(e instanceof Backup.HistoryFull?"restoreHistoryFull":e instanceof Backup.CapacityExceeded?"restoreResourcesTooLarge":"restoreFailed",ticket);return;
        }
        try{guard.commit();backup.clearDeferred();}catch(IOException e){
            Journal.record(this,"restore_cleanup");
            post("recoveryNeeded",true);return;
        }
        runOnUiThread(()->{if(!isDestroyed()){loaded=initialized=false;web.reload();}});
    }
    private long lastFeedback;
    void dispatch(JSONObject j)throws Exception{
        String op=j.optString("op"),id=j.optString("id");
        if("shareText".equals(op)){
            String text=j.optString("text","");
            if(visible && web.hasWindowFocus() && text.length()<=1000 && !text.trim().isEmpty()){
                Intent share=new Intent(Intent.ACTION_SEND).setType("text/plain").putExtra(Intent.EXTRA_TEXT,text);
                startActivity(Intent.createChooser(share,"음악 정보 공유"));
            }
            return;
        }
        if("haptic".equals(op)){
            long now=SystemClock.uptimeMillis();
            boolean preview=j.optBoolean("preview"),accepted=false;
            if(visible&&web.hasWindowFocus()&&(preview||now-lastFeedback>=55)){
                lastFeedback=now;
                int effect=j.optBoolean("tick")?HapticFeedbackConstants.CLOCK_TICK:
                        j.optBoolean("confirm")&&Build.VERSION.SDK_INT>=30?
                        HapticFeedbackConstants.CONFIRM:HapticFeedbackConstants.VIRTUAL_KEY;
                accepted=web.performHapticFeedback(effect);
            }
            if(preview)send("feedbackTest",new JSONObject().put("accepted",accepted));
            return;
        }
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
                    }catch(Exception e){error("2MB".equals(e.getMessage())?"가사 한 파일이 2 MiB를 넘습니다. 구간을 나눠 저장하세요.":"가사 일괄 작업에 실패했습니다. 곡 수와 저장 공간을 확인하세요.");}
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
            case "compareLyrics":
                if(!library.songs.containsKey(id))return;
                lyricTarget=id;picker(COMPARE,"*/*",null);return;
            case "versionSave":case "versionDelete":case "history":case "recall":case "remember":history(id,op,j);return;
            case "bulkInfo":applyBatch(j.getJSONArray("changes"),false,null);return;
            case "bulkCover":{
                JSONArray ids=j.getJSONArray("ids");
                if(ids.length()<1||ids.length()>500)throw new IOException();
                if(j.optBoolean("reset"))applyBatch(ids,true,null);
                else{bulkTargets=ids.toString();picker(BULK_ART,"image/*",null);}
                return;
            }
            case "trackInfo":editDisplay(id,j,null,j.optString("infoRequest"));return;
            case "artReset":editDisplay(id,null,null,j.optString("infoRequest"));return;
            case "pickArt":
                if(!library.songs.containsKey(id))return;
                artTarget=id;artRequest=j.optString("infoRequest");picker(ART,"image/*",null);return;
            case "genres":{
                final int token=j.optInt("token");
                Catalog.WORK.execute(()->{
                    try{
                        JSONObject values=library.genres(j.getJSONArray("ids"),j.optBoolean("finish"));
                        post("genres",new JSONObject().put("token",token).put("values",values));
                    }catch(Exception e){post("genres",null);error("장르 정보를 읽지 못했습니다.");}
                });return;
            }
            case "facts":{
                int token=j.optInt("token");
                Catalog.WORK.execute(()->{
                    try{post("facts",MediaFacts.inspect(this,library.songs.get(id)).put("token",token).put("id",id));}
                    catch(Exception ex){try{post("facts",new JSONObject().put("token",token).put("unavailable",true));}catch(Exception ignored){}}
                });return;
            }
            case "albumDates":{
                int token=j.optInt("token");
                Catalog.WORK.execute(()->{
                    try{post("albumDates",new JSONObject().put("token",token)
                            .put("dates",library.albumDates(j.getJSONArray("ids"),j.optBoolean("finish"))));}
                    catch(Exception ex){post("albumDates",null);}
                });return;
            }
            case "listCamera":
                listPhotoToken=j.optString("token");
                try{startActivityForResult(new Intent(android.provider.MediaStore.ACTION_IMAGE_CAPTURE),LIST_CAMERA);}
                catch(RuntimeException ex){sendListPhoto(listPhotoToken,"");error("사용할 수 있는 카메라 앱이 없습니다.");}
                return;
            case "listArt":listPhotoToken=j.optString("token");picker(LIST_ART,"image/*",null);return;
            case "replayLog":case "dayLog":{
                SharedPreferences days=getSharedPreferences("daily-plays",0);
                Catalog.WORK.execute(()->{
                    Map<String,?> entries=days.getAll();
                    int slot=entries.get("next") instanceof Integer?(Integer)entries.get("next"):0;
                    JSONArray rows=new JSONArray();
                    for(int n=1;n<=3000;n++){
                        Object row=entries.get("p"+((slot+3000-n)%3000));
                        if(row instanceof String)rows.put(row);
                    }
                    post(op,rows);
                });return;
            }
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
                final int code=listExports.allocate();
                final File stage=listExports.file(getCacheDir(),code);
                Catalog.WORK.execute(()->{
                    try{
                        Catalog.write(new android.util.AtomicFile(stage),value.getBytes(StandardCharsets.UTF_8));
                        runOnUiThread(()->{
                            try{
                                if(isDestroyed())throw new IOException();
                                picker(code,"application/octet-stream",name.substring(0,Math.min(name.length(),60))+".m3u8");
                            }catch(Exception e){listExports.take(getCacheDir(),code);stage.delete();if(!isDestroyed())error("목록 저장 위치를 열 수 없습니다.");}
                        });
                    }catch(Exception e){
                        stage.delete();
                        runOnUiThread(()->{listExports.take(getCacheDir(),code);if(!isDestroyed())error("목록을 준비하지 못했습니다.");});
                    }
                });
                return;
            }
            case "refresh":refresh(true);return;
            case "repair":{
                JSONArray links=j.getJSONArray("links");
                if(links.length()==0||links.length()>library.songs.size())return;
                final String current=service.id;
                send("busy","연결 후보를 다시 확인하고 있습니다…");
                Catalog.WORK.execute(()->{
                    try{
                        Map<String,String> done=library.repair(links,current);
                        runOnUiThread(()->{
                            if(service==null||isDestroyed())return;
                            for(List<String> list:Arrays.asList(service.queue,service.linear)){
                                Set<String> keys=new LinkedHashSet<>();
                                for(String old:list)keys.add(done.getOrDefault(old,old));
                                list.clear();list.addAll(keys);
                            }
                            service.queueDirty=true;
                            String next=done.getOrDefault(service.id,service.id);
                            if(!next.equals(service.id))service.load(next,service.want,service.position());
                            else {service.libraryChanged(done.containsValue(next)?next:"");service.signal();}
                        });
                        publishList("",false);
                        post("message","연결 "+done.size()+"곡 · 변경되었거나 사용 중이라 제외 "+(links.length()-done.size())+"곡");
                    }catch(Exception e){Journal.record(this,"repair_failed");error("연결하지 못했습니다. 보관함을 새로고침하고 저장 공간을 확인하세요.");}
                    finally{post("busy","");}
                });return;
            }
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
            case "importBackup":
                if(!importTicket.isEmpty()){post("restoreReadFailed",j.optString("ticket"));return;}
                importTicket=j.optString("ticket");
                try{picker(IMPORT,"*/*",null);}catch(Exception e){post("restoreReadFailed",importTicket);importTicket="";}
                return;
            case "restore":restore(null,j.optInt("index"),j.optString("ticket"),j.optLong("date"));return;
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
            case "exportCatalog":case "save":{
                final boolean csv=op.equals("exportCatalog");
                if((!csv&&!library.songs.containsKey(id))||!saving.isEmpty())return;
                String text=j.getString("text");
                if(text.isEmpty()||csv&&text.length()>7500000)throw new IOException();
                String filename=csv?"SyncNote-Library":library.songs.get(id).title.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]","_");
                String type=csv?"csv":j.optString("format","lrc");if(!csv&&!type.matches("lrc|vtt|srt|ttml"))throw new IOException();
                final String name=filename.substring(0,Math.min(80,filename.length()))+"."+type;
                final String token=UUID.randomUUID().toString();
                saving=token;savingCsv=csv;
                Catalog.WORK.execute(()->{
                    try{
                        byte[] data=text.getBytes(StandardCharsets.UTF_8);
                        if(!csv&&data.length>LyricInput.LIMIT){
                            runOnUiThread(()->{discardExport();error("가사 파일은 2 MiB까지 다시 열 수 있습니다. 구간을 나눠 저장하세요.");});
                            return;
                        }
                        Catalog.write(new android.util.AtomicFile(exportFile(token)),data);
                        runOnUiThread(()->{
                            if(isDestroyed())return;
                            try{
                                startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                                    .setType(csv?"text/csv":"application/octet-stream").putExtra(Intent.EXTRA_TITLE,name),SAVE);
                            }catch(Exception e){discardExport();error("저장 위치를 선택할 수 없습니다.");}
                        });
                    }catch(IOException e){runOnUiThread(()->{discardExport();error("내보낼 파일을 준비하지 못했습니다.");});}
                });
                return;
            }
            case "registrationCleaned":{
                android.content.SharedPreferences cleanup=getSharedPreferences("registration-cleanup",0);
                final String ack=j.optString("token");
                Catalog.WORK.execute(()->{
                    if(ack.equals(cleanup.getString(id,null)))cleanup.edit().remove(id).apply();
                });
                return;
            }
            case "remove":{
                if(id.equals(service.id)){error("다른 곡으로 바꾼 뒤 제외해 주세요.");return;}
                final Playback owner=service;
                Catalog.WORK.execute(()->{
                    if(id.equals(owner.id)){error("다른 곡으로 바꾼 뒤 제외해 주세요.");return;}
                    final String receipt;
                    SharedPreferences cleanup=getSharedPreferences("registration-cleanup",0);
                    try{
                        receipt=new JSONObject().put("token",UUID.randomUUID().toString())
                                .put("related",library.relatedRegistrations(id)).toString();
                        // Journal first. A restart with this id still in the catalog
                        // cancels the pending cleanup instead of erasing its edits.
                        if(!cleanup.edit().putString(id,receipt).commit())throw new IOException();
                        library.remove(id);
                    }catch(Exception e){
                        if(library.songs.containsKey(id))cleanup.edit().remove(id).apply();
                        error("보관함에서 제외하지 못했습니다.");return;
                    }
                    runOnUiThread(()->{
                        notifyRemoved(id,receipt);
                        owner.continuation.clear();owner.queue.remove(id);owner.linear.remove(id);
                        owner.queueDirty=true;owner.reprime();owner.signal();
                        if(!isDestroyed())publishList("",false);
                    });
                });return;
            }
            case "screen":{
                web.setKeepScreenOn(j.optBoolean("value"));
                boolean light=j.optBoolean("light");
                if(Build.VERSION.SDK_INT>=30){
                    WindowInsetsController c=getWindow().getInsetsController();
                    int mask=WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS|WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                    if(c!=null)c.setSystemBarsAppearance(light?mask:0,mask);
                }else{
                    View decor=getWindow().getDecorView();
                    int mask=View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR|View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                    int flags=decor.getSystemUiVisibility();
                    getWindow().setStatusBarColor(light?0xffffffff:0xff11121a);
                    getWindow().setNavigationBarColor(light?0xffffffff:0xff11121a);
                    decor.setSystemUiVisibility(light?flags|mask:flags&~mask);
                }
                return;
            }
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
        if(!initialized){pendingResults.addLast(()->handleResult(code,result,data));return;}
        handleResult(code,result,data);
    }
    void handleResult(int code,int result,Intent data){
        if(PlaylistExports.owns(code)){
            File stage=listExports.take(getCacheDir(),code);
            if(stage==null)return;
            Uri dest=result==RESULT_OK&&data!=null?data.getData():null;
            Catalog.WORK.execute(()->{
                try{
                    if(dest==null)return;
                    try(InputStream in=new FileInputStream(stage);OutputStream out=library.resolver.openOutputStream(dest,"wt")){Backup.copy(in,out);}
                    post("message","M3U8 재생목록을 저장했습니다.");
                }catch(Exception e){error("재생목록을 저장하지 못했습니다.");}
                finally{stage.delete();}
            });
            return;
        }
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
        if(code==LIST_CAMERA){
            final String request=listPhotoToken;
            if(result!=RESULT_OK||data==null){sendListPhoto(request,"");return;}
            Object resultImage;
            try{resultImage=data.getParcelableExtra("data");}catch(RuntimeException e){resultImage=null;}
            if(!(resultImage instanceof android.graphics.Bitmap)){sendListPhoto(request,"");error("촬영한 표지를 받지 못했습니다.");return;}
            android.graphics.Bitmap image=(android.graphics.Bitmap)resultImage;
            Catalog.WORK.execute(()->{
                try{
                    int side=Math.min(image.getWidth(),image.getHeight());
                    android.graphics.Bitmap square=android.graphics.Bitmap.createBitmap(image,(image.getWidth()-side)/2,(image.getHeight()-side)/2,side,side);
                    if(side>320)square=android.graphics.Bitmap.createScaledBitmap(square,320,320,true);
                    ByteArrayOutputStream out=new ByteArrayOutputStream();
                    if(!square.compress(android.graphics.Bitmap.CompressFormat.JPEG,85,out)||out.size()>110000)throw new IOException();
                    sendListPhoto(request,android.util.Base64.encodeToString(out.toByteArray(),android.util.Base64.NO_WRAP));
                }catch(Exception ex){sendListPhoto(request,"");error("촬영한 사진을 표지로 변환할 수 없습니다.");}
            });return;
        }
        if(code==LIST_ART){
            final String request=listPhotoToken;
            Uri source=result==RESULT_OK&&data!=null?data.getData():null;
            if(source==null){sendListPhoto(request,"");return;}
            Catalog.WORK.execute(()->{
                try{
                    byte[] jpg=library.readArt(source,420);
                    if(jpg.length>110000)jpg=library.readArt(source,210);
                    sendListPhoto(request,android.util.Base64.encodeToString(jpg,android.util.Base64.NO_WRAP));
                }catch(Exception e){sendListPhoto(request,"");error("표지를 읽을 수 없습니다. 다른 이미지를 선택해 주세요.");}
            });return;
        }
        if(code==BULK_ART){
            String ids=bulkTargets;bulkTargets="";
            if(result==RESULT_OK&&data!=null&&data.getData()!=null){
                try{applyBatch(new JSONArray(ids),true,data.getData());}
                catch(Exception e){error("표지를 지정할 곡을 다시 선택하세요.");}
            }
            return;
        }
        if(code==IMPORT){
            String ticket=importTicket;importTicket="";
            Uri uri=result==RESULT_OK&&data!=null?data.getData():null;
            if(uri==null)post("restoreCanceled",ticket);
            else if(!ticket.isEmpty())restore(uri,-1,ticket,0);
            else error("백업 화면에서 파일을 다시 선택하세요.");
            return;
        }
        if(result!=RESULT_OK||data==null||((code==SAVE||code==EXPORT)&&data.getData()==null)){
            if(code==SAVE)discardExport();
            if(code==EXPORT)discardBackup();
            return;
        }
        Uri u=data.getData();
        if(u!=null&&code==READ_LIST){
            Catalog.WORK.execute(()->{
                try{
                    try(InputStream in=library.resolver.openInputStream(u)){
                        String text=Catalog.decode(Backup.read(in,4*1024*1024));
                        if(text.indexOf(0)>=0)throw new IOException();
                        post("playlistFile",new JSONObject().put("text",text).put("name",library.display(u)));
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
        }
        else if(u!=null&&(code==REPORT||code==EXPORT))exportTo(u,code);
        else if(code==AUDIO){
            ArrayList<Uri> files=new ArrayList<>();ClipData cd=data.getClipData();
            if(cd==null){if(u!=null)files.add(u);}
            else for(int i=0;i<cd.getItemCount();i++){Uri v=cd.getItemAt(i).getUri();if(v!=null)files.add(v);}
            for(Uri v:files)persist(v);
            importTracks(files,null,false);
        }else if(u!=null&&code==FOLDER){persist(u);importTracks(null,u,false);}
        else if(code==ART){if(u!=null)editDisplay(artTarget,null,u,artRequest);artTarget="";artRequest="";}
        else if(u!=null&&code==COMPARE){
            String id=lyricTarget;
            Catalog.WORK.execute(()->{
                try(InputStream in=getContentResolver().openInputStream(u)){
                    String text=Catalog.decode(Backup.read(in,2*1024*1024));
                    if(text.trim().isEmpty()||text.indexOf('\0')>=0)throw new IOException();
                    post("comparisonFile",new JSONObject().put("id",id).put("text",text).put("name",library.display(u)));
                }catch(Exception e){error("비교할 가사 파일을 읽을 수 없습니다. 2MB 이하의 파일을 선택하세요.");}
            });
        }
        else if(u!=null&&code==SUB){
            String id=lyricTarget;
            Catalog.WORK.execute(()->{
                try{library.importLyrics(id,u);read(id,true);}
                catch(Exception e){error("2MB 이하의 LRC, SRT, VTT 또는 TTML 파일을 선택하세요.");}
            });
        }else if(u!=null&&code==SAVE){
            if(saving.isEmpty()){error("저장할 가사를 다시 선택하세요.");return;}
            boolean csv=savingCsv;savingCsv=false;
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
                post("message",csv?"보관함 CSV를 저장했습니다.":"가사 파일을 저장했습니다.");
            });
        }
    }
}



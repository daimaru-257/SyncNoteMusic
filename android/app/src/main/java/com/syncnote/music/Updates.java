package com.syncnote.music;

import android.app.*;
import android.app.job.*;
import android.content.*;
import android.content.pm.*;
import android.net.*;
import android.os.*;
import android.provider.Settings;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

public final class Updates extends JobService {
    private static final int DAILY=18011, APPLY=18012, FETCH=18013;
    private static final ExecutorService work=Executors.newSingleThreadExecutor();
    private static final Handler main=new Handler(Looper.getMainLooper());
    private static volatile MainActivity screen;
    private static volatile boolean shown,cancel,verified,autoTransfer;
    private static volatile String busy="",notice="";
    private static volatile HttpsURLConnection downloading;
    private static boolean awaitingPermission;
    private static SharedPreferences prefs(Context c){return c.getSharedPreferences("updates",MODE_PRIVATE);}
    private static File file(Context c){return new File(c.getNoBackupFilesDir(),"pending-update.apk");}
    static String installed(Context c){
        try{return c.getPackageManager().getPackageInfo(c.getPackageName(),0).versionName;}
        catch(Exception e){return "0.0.0";}
    }
    private static volatile long updatedAt=-1;
    private static long updateTime(Context c){
        if(updatedAt<0){
            try{
                android.content.pm.PackageInfo info=c.getPackageManager().getPackageInfo(c.getPackageName(),0);
                updatedAt=info.lastUpdateTime>info.firstInstallTime?info.lastUpdateTime:0;
            }catch(android.content.pm.PackageManager.NameNotFoundException ignored){return 0;}
        }
        return updatedAt;
    }
    static ReleaseFeed cached(Context c){
        SharedPreferences p=prefs(c);
        try{
            String v=p.getString("version","");
            return ReleaseFeed.newer(v,installed(c))?new ReleaseFeed(v,p.getString("digest",""),p.getLong("size",0)):null;
        }catch(Exception ignored){return null;}
    }
    private static boolean allowed(Context c){return c.getPackageManager().canRequestPackageInstalls();}
    private static boolean automatic(Context c){return Build.VERSION.SDK_INT>=31&&prefs(c).getBoolean("auto",false);}
    private static boolean full(Context c,ReleaseFeed r){return r!=null&&file(c).length()==r.size;}
    private static boolean wantsFile(Context c,ReleaseFeed r){
        if(r==null)return false;
        SharedPreferences p=prefs(c);
        return ReleaseFeed.canAutoDownload(p.getBoolean("autoFetch",false),p.getBoolean("held",false),
            r.version.equals(p.getString("hidden","")),p.getBoolean("defer",false),full(c,r));
    }
    private static void retry(Context c,boolean pending){
        try{
            JobScheduler jobs=c.getSystemService(JobScheduler.class);
            if(!pending){jobs.cancel(FETCH);return;}
            boolean onlyWifi=prefs(c).getBoolean("wifi",true);
            JobInfo.Builder job=new JobInfo.Builder(FETCH,new ComponentName(c,Updates.class))
                .setPersisted(true).setMinimumLatency(60000).setBackoffCriteria(300000,JobInfo.BACKOFF_POLICY_EXPONENTIAL);
            if(onlyWifi&&Build.VERSION.SDK_INT>=28){
                job.setRequiredNetwork(new NetworkRequest.Builder().addTransportType(NetworkCapabilities.TRANSPORT_WIFI)
                    .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build());
            }else job.setRequiredNetworkType(onlyWifi?JobInfo.NETWORK_TYPE_UNMETERED:JobInfo.NETWORK_TYPE_ANY);
            jobs.schedule(job.build());
        }catch(RuntimeException ignored){}
    }
    private static boolean session(Context c){
        SharedPreferences p=prefs(c);int id=p.getInt("session",-1);
        if(id<0)return false;
        try{
            if(System.currentTimeMillis()-p.getLong("since",0)<600000&&c.getPackageManager().getPackageInstaller().getSessionInfo(id)!=null)return true;
        }catch(RuntimeException ignored){}
        abandon(c,id);failed(c,"기기 설치 응답이 만료됐습니다. 지금 설치를 다시 누르세요.");return false;
    }
    private static String installMessage(int status){
        switch(status){
            case PackageInstaller.STATUS_FAILURE_STORAGE:return "저장 공간이 부족합니다. 여유 공간을 확보하고 다시 설치하세요.";
            case PackageInstaller.STATUS_FAILURE_BLOCKED:return "기기가 설치를 차단했습니다. 설치 권한과 기기 정책을 확인하세요.";
            case PackageInstaller.STATUS_FAILURE_ABORTED:return "설치를 취소했습니다. 원하시면 지금 설치를 다시 누르세요.";
            case PackageInstaller.STATUS_FAILURE_CONFLICT:return "설치된 앱과 충돌합니다. 동일한 배포처의 서명된 버전을 확인하세요.";
            case PackageInstaller.STATUS_FAILURE_INCOMPATIBLE:return "이 기기와 호환되지 않습니다. Android 버전을 확인하세요.";
            case PackageInstaller.STATUS_FAILURE_INVALID:return "설치 파일을 사용할 수 없습니다. 받은 파일을 지우고 다시 받으세요.";
            default:return "설치를 마치지 못했습니다. 앱 업데이트에서 다시 시도하세요.";
        }
    }
    private static void failed(Context c,String message){
        prefs(c).edit().putString("failure",message).putBoolean("defer",true).apply();
        Journal.record(c,"update_install");notice=message;
    }
    private static void abandon(Context c,int id){
        try{c.getPackageManager().getPackageInstaller().abandonSession(id);}catch(Exception ignored){}
        prefs(c).edit().remove("session").putBoolean("defer",true).apply();
    }
    private static void update(){
        main.post(()->{MainActivity a=screen;if(a!=null&&a.visible)render(a);});
    }
    static void render(MainActivity a){
        SharedPreferences p=prefs(a);ReleaseFeed r=cached(a);
        try{
            boolean pending=session(a);
            a.send("updates",new JSONObject().put("current",installed(a)).put("updatedAt",updateTime(a)).put("version",r==null?"":r.version)
                .put("latest",p.getString("latest","")).put("size",r==null?0:r.size)
                .put("bytes",r==null?0:file(a).length()).put("ready",verified&&full(a,r))
                .put("busy",pending?"install":busy).put("notice",notice).put("last",p.getLong("last",0))
                .put("daily",p.getBoolean("daily",true)).put("wifi",p.getBoolean("wifi",true))
                .put("autoFetch",p.getBoolean("autoFetch",false)).put("autoTransfer",autoTransfer)
                .put("held",r!=null&&p.getBoolean("held",false))
                .put("waitWifi",wantsFile(a,r)&&p.getBoolean("wifi",true)&&!wifi(a))
                .put("auto",automatic(a)).put("supported",Build.VERSION.SDK_INT>=31)
                .put("failure",p.getString("failure","")).put("playbackBusy",playbackBusy)
                .put("permission",allowed(a)).put("defer",p.getBoolean("defer",false))
                .put("hidden",r!=null&&r.version.equals(p.getString("hidden",""))));
        }catch(Exception ignored){}
    }
    static void resume(MainActivity a){
        screen=a;shown=true;
        cancelApply(a);scheduleDaily(a);
        if(awaitingPermission){
            awaitingPermission=false;
            if(allowed(a)){start(a,"install");return;}
            notice="설치 권한이 필요합니다. 받은 파일은 보관합니다.";
        }
        render(a);
        if(busy.isEmpty()&&!session(a)){
            ReleaseFeed r=cached(a);
            if(!verified&&full(a,r))start(a,"verify");
            else if(r==null&&prefs(a).contains("version"))start(a,"cleanup");
            else if(due(a))start(a,"daily");
            else if(wantsFile(a,r)&&(!prefs(a).getBoolean("wifi",true)||wifi(a)))start(a,"retry");
        }
    }
    static void pause(MainActivity a){if(screen==a)screen=null;}
    static void stop(MainActivity a){
        if(screen!=null&&screen!=a)return;
        shown=false;scheduleApply(a);
    }
    private static boolean due(Context c){
        SharedPreferences p=prefs(c);long now=System.currentTimeMillis(),lastTry=p.getLong("attempt",0);
        return p.getBoolean("daily",true)&&ReleaseFeed.due(p.getLong("last",0),now)
            &&(now<lastTry||now-lastTry>=900000);
    }
    private static void scheduleDaily(Context c){
        try{
            JobScheduler s=c.getSystemService(JobScheduler.class);
            if(!prefs(c).getBoolean("daily",true)){s.cancel(DAILY);return;}
            if(s.getPendingJob(DAILY)==null)s.schedule(new JobInfo.Builder(DAILY,new ComponentName(c,Updates.class))
                .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).setPersisted(true).setPeriodic(ReleaseFeed.DAY).build());
        }catch(RuntimeException ignored){}
    }
    // Activity, playback and job callbacks run on the main looper. The worker
    // rechecks this generation after verification and before committing.
    private static final long GRACE_MS=5000L, FALLBACK_MS=15000L;
    private static volatile long applyEpoch;
    private static volatile boolean playbackBusy;
    private static Runnable pendingApply;
    private static boolean eligible(Context c){
        return !shown&&!playbackBusy&&automatic(c)&&!prefs(c).getBoolean("defer",false)
            &&!prefs(c).getBoolean("held",false)&&full(c,cached(c))&&allowed(c)&&!session(c);
    }
    private static void clearTimer(){
        if(pendingApply!=null)main.removeCallbacks(pendingApply);
        pendingApply=null;
    }
    private static void cancelApply(Context c){
        ++applyEpoch;
        clearTimer();
        try{c.getSystemService(JobScheduler.class).cancel(APPLY);}catch(RuntimeException ignored){}
    }
    static void playbackChanged(Context c,boolean occupied){
        if(playbackBusy==occupied)return;
        playbackBusy=occupied;
        if(occupied)cancelApply(c);
        else if(!shown)scheduleApply(c);
        if(shown&&verified)update();
    }
    private static void scheduleApply(Context context){
        final Context c=context.getApplicationContext();
        if(pendingApply!=null||!eligible(c))return;
        final long epoch=applyEpoch;
        pendingApply=new Runnable(){
            @Override public void run(){
                if(pendingApply!=this||epoch!=applyEpoch)return;
                if(!eligible(c)){clearTimer();return;}
                if(!busy.isEmpty()){main.postDelayed(this,1000);return;}
                clearTimer();
                start(c,"apply");
            }
        };
        main.postDelayed(pendingApply,GRACE_MS);
        String at=android.text.format.DateFormat.format("HH:mm:ss",System.currentTimeMillis()+GRACE_MS).toString();
        android.widget.Toast.makeText(c,"업데이트 설치 예정 "+at+" · 앱을 다시 열면 취소됩니다.",android.widget.Toast.LENGTH_LONG).show();
        // A cached process can be frozen or killed. Give the system job a
        // deadline as well, without an exact alarm or a foreground service.
        try{
            JobScheduler s=c.getSystemService(JobScheduler.class);
            s.schedule(new JobInfo.Builder(APPLY,new ComponentName(c,Updates.class))
                .setMinimumLatency(GRACE_MS).setOverrideDeadline(FALLBACK_MS)
                .setBackoffCriteria(30000,JobInfo.BACKOFF_POLICY_EXPONENTIAL).build());
        }catch(RuntimeException ignored){}
    }
    @Override public boolean onStartJob(JobParameters params){
        if(params.getJobId()==FETCH){
            if(!wantsFile(this,cached(this)))return false;
            if(!busy.isEmpty()||session(this)||(prefs(this).getBoolean("wifi",true)&&!wifi(this))){
                main.post(()->jobFinished(params,true));return true;
            }
            run(this,"retry",()->jobFinished(params,wantsFile(this,cached(this))));
            return true;
        }
        boolean apply=params.getJobId()==APPLY;
        if(apply?!eligible(this):!due(this))return false;
        if(!busy.isEmpty()){
            main.post(()->jobFinished(params,true));return true;
        }
        if(apply)clearTimer();
        run(this,apply?"apply":"daily",()->jobFinished(params,false));return true;
    }
    @Override public boolean onStopJob(JobParameters p){return true;}
    static void command(MainActivity a,String action,boolean value){
        SharedPreferences p=prefs(a);
        if(action.equals("status")){render(a);return;}
        if(action.equals("cancel")){
            if(busy.equals("download")){
                p.edit().putBoolean("held",true).apply();retry(a,false);
                cancel=true;HttpsURLConnection c=downloading;
                if(c!=null)new Thread(c::disconnect).start();
            }
            return;
        }
        if(action.equals("hide")){
            p.edit().putString("hidden",p.getString("version","")).apply();render(a);return;
        }
        if(!busy.isEmpty()||session(a)){render(a);return;}
        switch(action){
            case "daily":case "wifi":case "auto":case "autoFetch":
                if(action.equals("auto")&&value){
                    if(Build.VERSION.SDK_INT<31)return;
                    if(!allowed(a)){permission(a,false);return;}
                    if(!automatic(a)){
                        new AlertDialog.Builder(a).setTitle("종료 후 자동 설치")
                            .setMessage("앱을 나가고 재생이 멈춘 상태가 5초간 유지되면 검증이 끝난 업데이트 설치를 시도합니다. 자동 다운로드를 켜면 자동으로 받은 파일도 포함됩니다. 그 전에 돌아오거나 재생하면 예약이 취소됩니다. 기기에 따라 승인이 필요합니다.")
                            .setPositiveButton("켜기",(d,k)->{p.edit().putBoolean("auto",true).putBoolean("defer",false).apply();update();})
                            .setNegativeButton("취소",null).show();return;
                    }
                }
                p.edit().putBoolean(action,value).apply();scheduleDaily(a);
                if(action.equals("autoFetch")){
                    notice="";
                    if(value){start(a,"check");return;}
                    retry(a,false);
                }
                if(action.equals("wifi")&&wantsFile(a,cached(a))){start(a,"retry");return;}
                render(a);return;
            case "page":
                ReleaseFeed r=cached(a);
                try{a.startActivity(new Intent(Intent.ACTION_VIEW,Uri.parse(r==null?ReleaseFeed.ROOT:r.page())));}
                catch(Exception e){a.error("릴리스 페이지를 열 수 없습니다.");}return;
            case "install":
                if(!verified||!full(a,cached(a))){verified=false;render(a);return;}
                if(playbackBusy){notice="음악을 일시 정지한 뒤 설치해 주세요.";render(a);return;}
                if(!allowed(a)){permission(a,true);return;}
                start(a,"install");return;
            case "check":case "download":case "clear":start(a,action);return;
        }
    }
    private static void permission(MainActivity a,boolean install){
        new AlertDialog.Builder(a).setTitle("앱 업데이트 허용")
            .setMessage(install?"Android 설정에서 이 앱의 설치를 허용한 뒤 돌아오면 설치 확인 화면이 열립니다.":"Android 설정에서 설치를 허용한 뒤 돌아와 자동 설치를 다시 선택하세요.")
            .setNegativeButton("취소",null).setPositiveButton("설정 열기",(d,k)->{
                try{
                    awaitingPermission=install;
                    a.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+a.getPackageName())));
                }catch(Exception e){awaitingPermission=false;a.error("기기 설정에서 이 앱의 설치를 허용해 주세요.");}
            }).show();
    }
    private static void start(Context c,String action){run(c,action,null);}
    private static void run(Context context,String action,Runnable finish){
        Context c=context.getApplicationContext();
        final long epoch=applyEpoch;
        busy=action;notice="";cancel=false;update();
        work.execute(()->{
            SharedPreferences p=prefs(c);
            boolean checking=action.equals("check")||action.equals("daily")||action.equals("retry");
            boolean transfer=action.equals("download");
            try{
                ReleaseFeed r=cached(c);
                if(action.equals("cleanup")){
                    file(c).delete();verified=false;
                    p.edit().remove("failure").remove("version").remove("held").remove("session").remove("last").remove("attempt").apply();
                }else if(checking){
                    p.edit().putLong("attempt",System.currentTimeMillis()).apply();
                    ReleaseFeed next=ReleaseFeed.latest();
                    boolean newer=ReleaseFeed.newer(next.version,installed(c));
                    if(newer){
                        if(r==null||!r.digest.equals(next.digest)||!r.version.equals(next.version)||next.size!=r.size){
                            if(file(c).exists()&&!file(c).delete())throw new IOException();
                            verified=false;
                            p.edit().putString("version",next.version).putString("digest",next.digest).putLong("size",next.size)
                                .remove("failure").remove("hidden").remove("defer").remove("held").apply();
                        }
                    }else if(r!=null){file(c).delete();verified=false;p.edit().remove("version").apply();}
                    p.edit().putLong("last",System.currentTimeMillis()).putString("latest",next.version).apply();
                    notice=newer?"새 버전을 사용할 수 있습니다.":"새로 설치할 정식 버전이 없습니다.";
                    if(!newer)return;
                    r=next;
                    if(wantsFile(c,r)){
                        transfer=true;autoTransfer=true;busy="download";notice="";update();
                    }else if(!full(c,r)||verified||p.getBoolean("held",false))return;
                }else if(action.equals("clear")){
                    if(file(c).exists()&&!file(c).delete())throw new IOException();
                    p.edit().remove("failure").remove("defer").putBoolean("held",true).apply();verified=false;notice="받은 파일을 삭제했습니다.";
                }
                if(r!=null&&!action.equals("cleanup")&&!action.equals("clear")){
                    if(transfer){
                        if(p.getBoolean("wifi",true)&&!wifi(c)){
                            notice=autoTransfer?"":"Wi-Fi 연결 후 다시 시도하거나 Wi-Fi 전용 설정을 꺼 주세요.";return;
                        }
                        if(!autoTransfer)p.edit().remove("defer").remove("hidden").remove("held").apply();
                        if(cancel)throw new InterruptedIOException();
                        download(c,r);
                    }
                    if(cancel)throw new InterruptedIOException();
                    busy="verify";update();
                    try{verify(c,r);}catch(Exception e){
                        Journal.record(c,"update_verify");p.edit().putBoolean("held",true).apply();verified=false;file(c).delete();notice="파일 무결성, 앱 서명 또는 버전이 맞지 않아 설치를 차단했습니다.";return;
                    }
                    verified=true;notice=autoTransfer?"자동 다운로드와 검증을 마쳤습니다.":"검증이 끝났습니다. 설치할 수 있습니다.";
                    if(action.equals("install")||action.equals("apply"))install(c,r,action.equals("apply"),epoch);
                }
            }catch(Exception e){
                if(!cancel){
                    if(action.equals("install")||action.equals("apply"))failed(c,"설치 요청에 실패했습니다. 설치 권한과 저장 공간을 확인하세요.");
                    else Journal.record(c,transfer?"update_download":"update_network");
                }
                if(cancel)notice="다운로드를 멈췄습니다. 나중에 이어받을 수 있습니다.";
                else if(checking&&!transfer)notice="GitHub에 연결하거나 배포 정보를 확인할 수 없습니다. 잠시 후 다시 확인하세요.";
                else if(transfer)notice="다운로드가 중단됐습니다. 연결 상태와 저장 공간을 확인하세요.";
                else if(!action.equals("apply")&&!action.equals("install"))notice="업데이트를 완료하지 못했습니다. 다시 시도해 주세요.";
            }finally{
                downloading=null;
                main.post(()->{
                    boolean fetched=autoTransfer;
                    autoTransfer=false;
                    if(cancel)prefs(c).edit().putBoolean("held",true).apply();
                    if(!action.equals("retry")||finish==null)retry(c,wantsFile(c,cached(c)));
                    busy="";update();if(finish!=null)finish.run();
                    if(action.equals("cleanup")||action.equals("verify")){if(due(c)&&shown)start(c,"daily");}
                    if(action.equals("apply")&&epoch==applyEpoch&&finish==null&&prefs(c).contains("session"))cancelApply(c);
                    if(!shown&&verified&&(fetched||action.equals("download")||action.equals("verify")||checking))scheduleApply(c);
                });
            }
        });
    }
    private static boolean wifi(Context c){
        try{
            ConnectivityManager cm=c.getSystemService(ConnectivityManager.class);
            NetworkCapabilities caps=cm.getNetworkCapabilities(cm.getActiveNetwork());
            return caps!=null&&caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI);
        }catch(RuntimeException unavailable){return false;}
    }
    private static void download(Context c,ReleaseFeed r)throws Exception{
        File apk=file(c);verified=false;
        if(apk.length()>r.size&&!apk.delete())throw new IOException();
        long offset=apk.length();if(offset==r.size)return;
        boolean onlyWifi=prefs(c).getBoolean("wifi",true);
        if(apk.getParentFile().getUsableSpace()<r.size-offset+1048576)throw new IOException();
        HttpsURLConnection conn=ReleaseFeed.open(r.url(),offset);
        try{
            downloading=conn;int status=conn.getResponseCode();
            if(status==416&&offset>0){
                conn.disconnect();conn=ReleaseFeed.open(r.url(),0);downloading=conn;status=conn.getResponseCode();
                offset=0;
            }
            if(status==200)offset=0;
            else if(status!=206||!ReleaseFeed.validRange(offset,r.size,conn.getHeaderField("Content-Range")))throw new IOException();
            if(conn.getContentLengthLong()>=0&&conn.getContentLengthLong()!=r.size-offset)throw new IOException();
            if(cancel)throw new InterruptedIOException();
            try(InputStream in=conn.getInputStream();FileOutputStream out=new FileOutputStream(apk,offset>0)){
                int n;long last=0;
                byte[] bytes=new byte[65536];
                while((n=in.read(bytes))!=-1){
                    if(cancel||offset+n>r.size)throw new IOException();
                    long now=SystemClock.elapsedRealtime();
                    if(now-last>260){
                        if(onlyWifi&&!wifi(c))throw new IOException();
                        last=now;update();
                    }
                    out.write(bytes,0,n);offset+=n;
                }
                out.getFD().sync();
                if(offset!=r.size)throw new EOFException();
            }
        }finally{conn.disconnect();downloading=null;}
    }
    @SuppressWarnings("deprecation")
    static void verify(Context c,ReleaseFeed r)throws Exception{
        File f=file(c);
        if(!full(c,r)||!r.digest.equals(ReleaseFeed.hash(f)))throw new IOException();
        PackageManager pm=c.getPackageManager();
        int flags=Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;
        PackageInfo here=pm.getPackageInfo(c.getPackageName(),flags),next=pm.getPackageArchiveInfo(f.getAbsolutePath(),flags);
        if(next==null||!here.packageName.equals(next.packageName)||!r.version.equals(next.versionName)
            ||!ReleaseFeed.newer(next.versionName,here.versionName)||next.applicationInfo==null
            ||next.applicationInfo.minSdkVersion>Build.VERSION.SDK_INT||(next.applicationInfo.flags&android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE)!=0)
            throw new IOException();
        Signature[] a,b;
        if(Build.VERSION.SDK_INT>=28){
            if(next.getLongVersionCode()<=here.getLongVersionCode())throw new IOException();
            a=here.signingInfo.getApkContentsSigners();b=next.signingInfo.getApkContentsSigners();
        }else{
            if(next.versionCode<=here.versionCode)throw new IOException();
            a=here.signatures;b=next.signatures;
        }
        if(a==null||a.length==0||!Arrays.equals(a,b))throw new IOException();
    }
    private static void install(Context c,ReleaseFeed r,boolean auto,long epoch)throws Exception{
        if(playbackBusy||!allowed(c)||(auto?(epoch!=applyEpoch||!eligible(c)):screen==null)){
            notice="재생을 멈추고 설치 권한을 확인해 주세요.";return;
        }
        PackageInstaller installer=c.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(c.getPackageName());params.setSize(r.size);
        if(Build.VERSION.SDK_INT>=31)params.setRequireUserAction(auto?PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED:PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
        int id=installer.createSession(params);boolean committed=false;
        try(PackageInstaller.Session s=installer.openSession(id)){
            try(InputStream in=new FileInputStream(file(c));OutputStream out=s.openWrite("base.apk",0,r.size)){
                byte[] bytes=new byte[65536];int n;
                while((n=in.read(bytes))!=-1)out.write(bytes,0,n);
                s.fsync(out);
            }
            if(playbackBusy||(auto?(epoch!=applyEpoch||!eligible(c)):screen==null))return;
            Intent result=new Intent(c,Result.class).setAction(c.getPackageName()+".UPDATE_RESULT");
            int flags=PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0);
            PendingIntent pending=PendingIntent.getBroadcast(c,id,result,flags);
            if(!prefs(c).edit().remove("failure").putInt("session",id).putLong("since",System.currentTimeMillis()).putBoolean("scheduled",auto).commit())throw new IOException();
            notice="Android 설치 확인을 기다리고 있습니다.";
            s.commit(pending.getIntentSender());committed=true;
        }finally{
            if(!committed){
                // A return to the player is a cancellation, not a failed install.
                try{installer.abandonSession(id);}catch(Exception ignored){}
                if(prefs(c).getInt("session",-1)==id)prefs(c).edit().remove("session").apply();
            }
        }
    }
    public static final class Result extends BroadcastReceiver{
        @Override public void onReceive(Context c,Intent i){
            SharedPreferences p=prefs(c);int id=p.getInt("session",-1);
            if(id<0||id!=i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-2))return;
            int status=i.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
            if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
                Intent confirm=i.getParcelableExtra(Intent.EXTRA_INTENT);
                MainActivity a=screen;
                if(!p.getBoolean("scheduled",false)&&a!=null&&a.visible&&confirm!=null){
                    try{a.startActivity(confirm);return;}catch(RuntimeException ignored){}
                }
                abandon(c,id);failed(c,"기기 승인이 필요합니다. 지금 설치를 선택하세요.");
            }else{
                p.edit().remove("session").apply();
                if(status==PackageInstaller.STATUS_SUCCESS){p.edit().remove("failure").remove("defer").apply();notice="설치가 완료되었습니다.";}
                else failed(c,installMessage(status));
            }
            update();
        }
    }
}

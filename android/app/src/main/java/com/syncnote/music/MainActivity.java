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
    static final String ORIGIN="https://syncnote.invalid/";
    static final int AUDIO=20,FOLDER=21,SUB=22,SAVE=23;
    WebView web;
    Playback service;
    Catalog library;
    boolean loaded,visible,bound,initialized;
    String lyricTarget="",saving="";
    Uri incoming;
    final ServiceConnection connection=new ServiceConnection(){
        public void onServiceConnected(ComponentName n,IBinder b){
            service=((Playback.Connection)b).get();if(visible)service.listener=MainActivity.this;initialize();
        }
        public void onServiceDisconnected(ComponentName n){service=null;initialized=false;}
    };
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        library=Catalog.get(this);
        web=new WebView(this);web.setBackgroundColor(0xff11121a);
        FrameLayout frame=new FrameLayout(this);frame.setBackgroundColor(0xff11121a);frame.addView(web);
        if(Build.VERSION.SDK_INT>=30){
            getWindow().setDecorFitsSystemWindows(false);
            frame.setOnApplyWindowInsetsListener((v,insets)->{
                android.graphics.Insets i=insets.getInsets(WindowInsets.Type.systemBars()|WindowInsets.Type.displayCutout()|WindowInsets.Type.ime());
                v.setPadding(i.left,i.top,i.right,i.bottom);return WindowInsets.CONSUMED;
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
                    if(p.matches("/art/[a-f0-9]{32}"))return response("image/jpeg",new FileInputStream(library.art(p.substring(5))));
                    if(p.matches("/(index\\.html|mobile\\.css|mobile\\.js|lyrics\\.js|icons\\.js|albums\\.png)")){
                        String type=p.endsWith(".css")?"text/css":p.endsWith(".js")?"application/javascript":p.endsWith(".png")?"image/png":"text/html";
                        return response(type,getAssets().open(p.substring(1)));
                    }
                }catch(IOException ignored){}
                return response("text/plain",new ByteArrayInputStream(new byte[0]));
            }
        });
        if(state!=null){lyricTarget=state.getString("target","");saving=state.getString("export","");}
        else incoming=viewUri(getIntent());
        bound=bindService(new Intent(this,Playback.class),connection,BIND_AUTO_CREATE);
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
    @Override public void onResume(){super.onResume();visible=true;web.onResume();if(service!=null){service.listener=this;changed(true);}}
    @Override public void onPause(){visible=false;if(service!=null){service.listener=null;service.persist();}web.onPause();super.onPause();}
    @Override public void onDestroy(){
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
    public void error(String s){post("error",s);}
    void initialize(){
        if(!loaded||service==null||initialized)return;
        initialized=true;publishList("",false);external();
    }
    void publishList(String next,boolean play){
        Catalog.WORK.execute(()->{
            try{
                JSONArray data=library.list();
                runOnUiThread(()->{
                    if(isDestroyed()||service==null)return;
                    try{
                        send("catalog",new JSONObject().put("tracks",data).put("state",service.snapshot(true)).put("next",next).put("play",play));
                    }catch(Exception e){error("보관함을 불러오지 못했습니다.");}
                });
            }catch(Exception e){error("보관함을 읽을 수 없습니다.");}
        });
    }
    final class Bridge{
        @JavascriptInterface public void post(String msg){
            if(msg==null||msg.length()>6500000)return;
            runOnUiThread(()->{
                if(isDestroyed())return;
                try{dispatch(new JSONObject(msg));}catch(Exception e){error("작업을 완료하지 못했습니다. 다시 시도해 주세요.");}
            });
        }
    }
    void dispatch(JSONObject j)throws Exception{
        String op=j.optString("op"),id=j.optString("id");
        if("ready".equals(op)){loaded=true;initialized=false;initialize();return;}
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
            case "read":read(id,false);return;
            case "save":{
                if(!library.songs.containsKey(id)||!saving.isEmpty())return;
                String text=j.getString("text");
                if(text.isEmpty()||text.length()>2500000)throw new IOException();
                String filename=library.songs.get(id).title.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]","_");
                final String name=filename.substring(0,Math.min(80,filename.length()))+".lrc";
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
                service.queue.remove(id);service.signal();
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
                library.save();publishList(stats.first,play);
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
        if(result!=RESULT_OK||data==null||(code==SAVE&&data.getData()==null)){if(code==SAVE)discardExport();return;}
        Uri u=data.getData();
        if(code==AUDIO){
            ArrayList<Uri> files=new ArrayList<>();ClipData cd=data.getClipData();
            if(cd==null){if(u!=null)files.add(u);}
            else for(int i=0;i<cd.getItemCount();i++){Uri v=cd.getItemAt(i).getUri();if(v!=null)files.add(v);}
            for(Uri v:files)persist(v);
            importTracks(files,null,false);
        }else if(u!=null&&code==FOLDER){persist(u);importTracks(null,u,false);}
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
                post("message","LRC 파일을 저장했습니다.");
            });
        }
    }
}

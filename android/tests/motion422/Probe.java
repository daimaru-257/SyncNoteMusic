package com.syncnote.motionqa422;
import android.app.*;
import android.os.*;
import android.webkit.*;
import android.view.*;
import android.util.Log;
import java.io.*;
public class Probe extends Activity {
 WebView view;
 final String tag="SyncMotion422";
 // Run the shipped Catalog from classes2.dex with this test app's private files only.
 void checkCatalog() throws Exception {
  if(!"com.syncnote.motionqa422".equals(getPackageName()))throw new IllegalStateException();
  File dir=new File(getFilesDir(),"music");dir.mkdirs();
  String key="abcdef0123456789abcdef0123456789";
  File index=new File(dir,"index.json"),lyric=new File(dir,key+".lrc");
  org.json.JSONObject sample=new org.json.JSONObject().put("id",key).put("uri","content://syncnote.invalid/test").put("title","QA").put("album","QA").put("artist","QA");
  byte[] seed=new org.json.JSONArray().put(sample).toString().getBytes("UTF-8");
  try(FileOutputStream out=new FileOutputStream(index)){out.write(seed);}
  try(FileOutputStream out=new FileOutputStream(lyric)){out.write(1);}
  Class<?> c=Class.forName("com.syncnote.music.Catalog");
  java.lang.reflect.Constructor<?> init=c.getDeclaredConstructor(android.content.Context.class);
  init.setAccessible(true);
  Object cat=init.newInstance(this);
  java.lang.reflect.Method remove=c.getDeclaredMethod("remove",String.class);
  remove.setAccessible(true);
  java.lang.reflect.Field field=c.getDeclaredField("songs");field.setAccessible(true);
  java.util.Map<?,?> songs=(java.util.Map<?,?>)field.get(cat);
  if(!songs.containsKey(key))throw new IOException("seed read");
  // The QA private directory is temporarily read-only during the attempted index write.
  if(!dir.setWritable(false,false))throw new IOException("unable to simulate write failure");
  boolean rejected=false;
  try{remove.invoke(cat,key);}
  catch(java.lang.reflect.InvocationTargetException expected){rejected=expected.getCause() instanceof IOException;}
  finally{if(!dir.setWritable(true,true))throw new IOException("restore QA directory");}
  if(!rejected||!songs.containsKey(key)||!lyric.exists()||!java.util.Arrays.equals(seed,java.nio.file.Files.readAllBytes(index.toPath())))throw new IOException("failed write changed records");
  Log.i(tag,"NATIVE PASS failed write keeps index, track and lyrics");
  remove.invoke(cat,key);
  if(songs.containsKey(key)||lyric.exists()||new org.json.JSONArray(new String(java.nio.file.Files.readAllBytes(index.toPath()),"UTF-8")).length()!=0)throw new IOException("incomplete deletion");
  Log.i(tag,"NATIVE PASS successful write removes test registration");
 }
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
  try{checkCatalog();}catch(Exception e){Log.e(tag,"FAIL catalog "+e,e);}
  getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
  view=new WebView(this);setContentView(view);
  view.getSettings().setJavaScriptEnabled(true);
  view.getSettings().setDomStorageEnabled(true);
  view.getSettings().setAllowFileAccess(false);
  view.setWebChromeClient(new WebChromeClient(){
   public boolean onConsoleMessage(ConsoleMessage m){Log.i(tag,m.message()+" @"+m.lineNumber());return true;}
  });
  view.setWebViewClient(new WebViewClient(){
   public WebResourceResponse shouldInterceptRequest(WebView v,WebResourceRequest r){
    String f=r.getUrl().getLastPathSegment();
    try{
     if(f==null||!f.matches("[a-zA-Z0-9_.]+"))throw new IOException();
     return new WebResourceResponse(f.endsWith(".css")?"text/css":f.endsWith(".js")?"application/javascript":f.endsWith(".html")?"text/html":"image/png","UTF-8",getAssets().open(f));
    }catch(IOException e){return new WebResourceResponse("text/plain","UTF-8",new ByteArrayInputStream(new byte[0]));}
   }
  });
  view.loadUrl("https://syncnote.invalid/index.html");
 }
}

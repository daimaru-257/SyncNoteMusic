package com.syncnote.motionqa424;
import android.app.*;
import android.os.*;
import android.webkit.*;
import android.view.*;
import android.util.Log;
import java.io.*;
public class Probe extends Activity {
 WebView view;
 final String tag="SyncMotion424";
 // Run the shipped Catalog from classes2.dex with this test app's private files only.
 public static final class Fixture extends android.content.ContentProvider {
  public boolean onCreate(){return true;}
  public String getType(android.net.Uri u){return "audio/wav";}
  public android.database.Cursor query(android.net.Uri u,String[] p,String s,String[] a,String o){return null;}
  public android.net.Uri insert(android.net.Uri u,android.content.ContentValues v){return null;}
  public int update(android.net.Uri u,android.content.ContentValues v,String s,String[] a){return 0;}
  public int delete(android.net.Uri u,String s,String[] a){return 0;}
  public ParcelFileDescriptor openFile(android.net.Uri u,String mode)throws FileNotFoundException{
   if(!"r".equals(mode)||!"/qa.wav".equals(u.getPath()))throw new FileNotFoundException();
   return ParcelFileDescriptor.open(new File(getContext().getFilesDir(),"qa.wav"),ParcelFileDescriptor.MODE_READ_ONLY);
  }
 }
 void checkCatalog() throws Exception {
  if(!"com.syncnote.motionqa424".equals(getPackageName()))throw new IllegalStateException();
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
  Class<?> row=songs.get(key).getClass();
  java.lang.reflect.Constructor<?> create=row.getDeclaredConstructor(String.class,String.class,String.class,String.class,String.class,long.class);
  create.setAccessible(true);
  Object alias=create.newInstance("alias","QA","QA","QA","content://syncnote.invalid/alias",1000L);
  java.lang.reflect.Field ref=row.getDeclaredField("sameAs");ref.setAccessible(true);ref.set(alias,key);
  java.util.Map<String,Object> sampleMap=new java.util.HashMap<>();sampleMap.put(key,songs.get(key));sampleMap.put("alias",alias);
  java.lang.reflect.Method unique=Class.forName("com.syncnote.music.Playback").getDeclaredMethod("uniqueRecordings",java.util.Map.class,java.util.List.class,String.class);
  unique.setAccessible(true);
  java.util.List<String> keys=java.util.Arrays.asList("alias",key);
  if(!unique.invoke(null,sampleMap,keys,"").equals(java.util.Collections.singletonList("alias")))throw new IOException("first alias lost");
  Log.i(tag,"NATIVE PASS first linked recording kept");
  if(!unique.invoke(null,sampleMap,keys,key).equals(java.util.Collections.singletonList(key)))throw new IOException("current lost");
  Log.i(tag,"NATIVE PASS selected recording prioritized");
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
  // One second of silence in private storage. The production app never sees it.
  File wave=new File(getFilesDir(),"qa.wav");
  java.nio.ByteBuffer w=java.nio.ByteBuffer.allocate(16044).order(java.nio.ByteOrder.LITTLE_ENDIAN);
  w.putInt(0x46464952).putInt(16036).putInt(0x45564157).putInt(0x20746d66).putInt(16)
   .putShort((short)1).putShort((short)1).putInt(8000).putInt(16000).putShort((short)2).putShort((short)16)
   .putInt(0x61746164).putInt(16000);
  try(FileOutputStream out=new FileOutputStream(wave)){out.write(w.array());}
  android.net.Uri uri=android.net.Uri.parse("content://com.syncnote.motionqa424.fixture/qa.wav");
  java.lang.reflect.Method add=c.getDeclaredMethod("add",android.net.Uri.class,String.class,android.net.Uri.class);
  java.lang.reflect.Method save=c.getDeclaredMethod("save");
  add.setAccessible(true);save.setAccessible(true);
  String first=(String)add.invoke(cat,uri,"qa.wav",null);save.invoke(cat);
  if(first.length()!=32||!songs.containsKey(first))throw new IOException("test registration failed");
  remove.invoke(cat,first);
  if(!wave.isFile()||wave.length()!=16044||songs.containsKey(first))throw new IOException("source lost");
  Log.i(tag,"NATIVE PASS registration deleted and original file intact");
  String second=(String)add.invoke(cat,uri,"qa.wav",null);save.invoke(cat);
  if(!first.equals(second)||!songs.containsKey(second))throw new IOException("same URI registration failed");
  Log.i(tag,"NATIVE PASS same URI reuses the registration key");
  File old=new File(dir,first+".lrc");
  if(old.exists()||!((java.util.Map<?,?>)field.get(init.newInstance(this))).containsKey(second))throw new IOException("reload after add");
  Log.i(tag,"NATIVE PASS reloaded index contains new registration");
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


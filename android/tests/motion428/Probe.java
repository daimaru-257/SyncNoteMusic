package com.syncnote.motionqa428;
import android.app.*;
import android.os.*;
import android.webkit.*;
import android.view.*;
import android.util.Log;
import java.io.*;
public class Probe extends Activity {
 WebView view;
 final String tag="SyncMotion428";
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
  if(!"com.syncnote.motionqa428".equals(getPackageName()))throw new IllegalStateException();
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
  java.lang.reflect.Method swap=Class.forName("com.syncnote.music.Playback").getDeclaredMethod("selectRegistration",java.util.Map.class,java.util.List.class,String.class);
  swap.setAccessible(true);
  java.util.List<String> playing=new java.util.ArrayList<>(java.util.Arrays.asList("alias","other"));
  swap.invoke(null,sampleMap,playing,key);
  if(!playing.equals(java.util.Arrays.asList(key,"other")))throw new IOException("position lost");
  Log.i(tag,"NATIVE PASS selected history replaces alias in queue");
  playing.add("alias");swap.invoke(null,sampleMap,playing,"alias");
  if(!playing.equals(java.util.Arrays.asList("alias","other")))throw new IOException("duplicate remaining");
  Log.i(tag,"NATIVE PASS queue slots remain unique");
  // Exercise the actual Playback queue fields with a linked test registration.
  Class<?> playback=Class.forName("com.syncnote.music.Playback");
  Object service=playback.getConstructor().newInstance();
  for(String name:new String[]{"library","shuffled"}){
   java.lang.reflect.Field f=playback.getDeclaredField(name);f.setAccessible(true);
   if(name.equals("library"))f.set(service,cat);else f.setBoolean(service,true);
  }
  ((java.util.Map)songs).put("alias",alias);
  java.lang.reflect.Field orderField=c.getDeclaredField("order");orderField.setAccessible(true);
  java.util.List indices=(java.util.List)orderField.get(cat);indices.add("alias");
  java.lang.reflect.Method rel=c.getDeclaredMethod("relatedRegistrations",String.class);rel.setAccessible(true);
  if(!"alias".equals(((org.json.JSONArray)rel.invoke(cat,key)).getString(0))||!key.equals(((org.json.JSONArray)rel.invoke(cat,"alias")).getString(0)))throw new IOException("removal journal");
  indices.remove("alias");Log.i(tag,"NATIVE PASS deletion receipt in both directions");
  Class<?> lb=Class.forName("com.syncnote.music.LyricBatch");
  java.lang.reflect.Constructor<?> ctor=lb.getDeclaredConstructor(c);ctor.setAccessible(true);
  Object exporter=ctor.newInstance(cat);
  java.lang.reflect.Method export=lb.getDeclaredMethod("export",org.json.JSONArray.class,org.json.JSONObject.class);export.setAccessible(true);
  String saved="[00:01.00]Alpha test\n[00:05.00]Beta test";
  int written=(Integer)export.invoke(exporter,new org.json.JSONArray().put("alias").put("alias"),new org.json.JSONObject().put("alias",saved));
  try(java.util.zip.ZipFile z=new java.util.zip.ZipFile(new File(getCacheDir(),"lyrics-export.zip"))){
   if(written!=1||z.size()!=1||!z.entries().nextElement().getName().endsWith(".lrc"))throw new IOException("ZIP contents");
  }
  Log.i(tag,"NATIVE PASS export edited registration to one LRC");
  java.lang.reflect.Method select=playback.getDeclaredMethod("selectQueueRegistration",String.class);
  select.setAccessible(true);
  java.lang.reflect.Field q=playback.getDeclaredField("queue"),l=playback.getDeclaredField("linear");
  q.setAccessible(true);l.setAccessible(true);
  java.util.List order=(java.util.List)q.get(service),linear=(java.util.List)l.get(service);
  order.clear();linear.clear();
  order.addAll(java.util.Arrays.asList("alias","other"));linear.addAll(java.util.Arrays.asList("other","alias"));
  select.invoke(service,key);
  if(!order.equals(java.util.Arrays.asList(key,"other"))||!linear.equals(java.util.Arrays.asList("other",key)))throw new IOException("history order");
  select.invoke(service,"alias");
  if(!order.equals(java.util.Arrays.asList("alias","other"))||!linear.equals(java.util.Arrays.asList("other","alias")))throw new IOException("reverse order");
  // Seed autoplay while only "other" is queued, then add an alternate registration.
  Object other=create.newInstance("other","Other","QA","QA","content://syncnote.invalid/other",1000L);
  ((java.util.Map)songs).put("other",other);
  java.lang.reflect.Field auto=playback.getDeclaredField("continuation");auto.setAccessible(true);
  Object pool=auto.get(service);
  java.lang.reflect.Method reset=pool.getClass().getDeclaredMethod("reset",java.util.List.class,String.class);
  reset.setAccessible(true);
  java.lang.reflect.Field now=playback.getDeclaredField("id");now.setAccessible(true);
  java.lang.reflect.Method skip=playback.getDeclaredMethod("skipTarget",int.class,boolean.class);skip.setAccessible(true);
  for(boolean late:new boolean[]{false,true}){
   order.clear();linear.clear();order.add("other");linear.add("other");
   if(!late){order.add("alias");linear.add("alias");}
   reset.invoke(pool,java.util.Arrays.asList("other",late?key:"alias"),"other");
   if(late){order.add("alias");linear.add("alias");}
   now.set(service,"alias");
   if(!"other".equals(skip.invoke(service,1,true))||!order.equals(java.util.Arrays.asList("alias","other"))||!linear.equals(order))throw new IOException("duplicate autoplay");
   Log.i(tag,"NATIVE PASS autoplay queue and linear unique, added "+(late?"after":"before")+" enabling");
  }
  songs.remove("other");songs.remove("alias");
  Log.i(tag,"NATIVE PASS Playback swaps both orders in both directions");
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
  android.net.Uri uri=android.net.Uri.parse("content://com.syncnote.motionqa428.fixture/qa.wav");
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


package com.syncnote.motionqa400;
import android.app.*;
import android.os.*;
import android.webkit.*;
import android.view.*;
import android.util.Log;
import java.io.*;
public class Probe extends Activity {
 WebView view;
 final String tag="SyncMotion400";
 @Override public void onCreate(Bundle b){
  super.onCreate(b);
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

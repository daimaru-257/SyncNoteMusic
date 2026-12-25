package com.syncnote.music;

import org.json.*;
import javax.net.ssl.HttpsURLConnection;
import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Locale;
import java.util.regex.*;

// The source URL and APK name are defined here, never supplied by the WebView.
final class ReleaseFeed {
    static final String REPO="daimaru-257/SyncNoteMusic";
    static final String ROOT="https://github.com/"+REPO+"/releases/";
    static final String API="https://api.github.com/repos/"+REPO+"/releases?per_page=50";
    static final long DAY=86400000L, MAX=160L*1024*1024;
    static final Pattern TAG=Pattern.compile("android-v([0-9]{1,5}\\.[0-9]{1,5}\\.[0-9]{1,5})");
    final String version,digest;
    final long size;
    ReleaseFeed(String v,String d,long n){
        if(!TAG.matcher("android-v"+v).matches()||!d.matches("sha256:[0-9a-f]{64}")||n<=0||n>MAX)
            throw new IllegalArgumentException("Invalid Android release");
        version=v;digest=d;size=n;
    }
    String page(){return ROOT+"tag/android-v"+version;}
    static String file(String v){return "SyncNoteMusic-Android-"+v+".apk";}
    String url(){return ROOT+"download/android-v"+version+"/"+file(version);}
    static boolean due(long last,long now){return last<=0||last>now||now-last>=DAY;}
    static boolean canAutoDownload(boolean enabled, boolean held, boolean hidden, boolean deferred, boolean complete){
        return enabled&&!held&&!hidden&&!deferred&&!complete;
    }
    static boolean newer(String a,String b){
        if(!TAG.matcher("android-v"+a).matches()||!TAG.matcher("android-v"+b).matches())return false;
        String[] x=a.split("\\."),y=b.split("\\.");
        for(int i=0;i<3;i++){
            int m=Integer.parseInt(x[i]),n=Integer.parseInt(y[i]);
            if(m!=n)return m>n;
        }
        return false;
    }
    static boolean permitted(URL u){
        String host=u.getHost().toLowerCase(Locale.ROOT);
        return "https".equals(u.getProtocol())&&u.getUserInfo()==null&&(u.getPort()<0||u.getPort()==443)
            &&(host.equals("github.com")||host.equals("api.github.com")||host.equals("release-assets.githubusercontent.com")
            ||host.equals("objects.githubusercontent.com"));
    }
    static HttpsURLConnection open(String url,long start)throws IOException{
        URL u=new URL(url);
        for(int i=0;i<6;i++){
            if(!permitted(u))throw new IOException("Redirect");
            HttpsURLConnection c=(HttpsURLConnection)u.openConnection();
            c.setInstanceFollowRedirects(false);c.setConnectTimeout(10000);c.setReadTimeout(20000);
            c.setUseCaches(false);c.setRequestProperty("User-Agent","SyncNoteMusic-Android");
            c.setRequestProperty("Accept-Encoding","identity");
            if(start>0)c.setRequestProperty("Range","bytes="+start+"-");
            try{
                int status=c.getResponseCode();
                if(status!=301&&status!=302&&status!=303&&status!=307&&status!=308)return c;
                String to=c.getHeaderField("Location");
                if(to==null)throw new IOException("Location");
                u=new URL(u,to);
            }catch(IOException e){c.disconnect();throw e;}
            c.disconnect();
        }
        throw new IOException("Redirects");
    }
    static ReleaseFeed latest()throws Exception{
        HttpsURLConnection c=open(API,0);
        try{
            if(c.getResponseCode()!=200)throw new IOException("Feed");
            ByteArrayOutputStream body=new ByteArrayOutputStream();
            try(InputStream in=c.getInputStream()){
                byte[] buf=new byte[16384];int n;
                while((n=in.read(buf))!=-1){
                    if(body.size()+n>4*1024*1024)throw new IOException("Size");
                    body.write(buf,0,n);
                }
            }
            return select(new JSONArray(body.toString("UTF-8")));
        }finally{c.disconnect();}
    }
    static ReleaseFeed select(JSONArray releases)throws Exception{
        JSONObject best=null;String version="0.0.0";
        for(int i=0;i<releases.length();i++){
            JSONObject item=releases.getJSONObject(i);
            Matcher tag=TAG.matcher(item.optString("tag_name"));
            if(item.optBoolean("draft")||item.optBoolean("prerelease")||!tag.matches())continue;
            if(newer(tag.group(1),version)){best=item;version=tag.group(1);}
        }
        if(best==null)throw new IOException("Android release missing");
        JSONArray assets=best.getJSONArray("assets");
        for(int i=0;i<assets.length();i++){
            JSONObject a=assets.getJSONObject(i);
            if(!file(version).equals(a.optString("name"))||!"uploaded".equals(a.optString("state")))continue;
            ReleaseFeed found=new ReleaseFeed(version,a.getString("digest"),a.getLong("size"));
            if(found.url().equals(a.getString("browser_download_url")))return found;
        }
        throw new IOException("APK missing");
    }
    static boolean validRange(long start,long size,String range){
        return ("bytes "+start+"-"+(size-1)+"/"+size).equals(range);
    }
    static String hash(File file)throws Exception{
        MessageDigest sha=MessageDigest.getInstance("SHA-256");
        try(InputStream in=new FileInputStream(file)){
            byte[] b=new byte[65536];int n;
            while((n=in.read(b))!=-1)sha.update(b,0,n);
        }
        StringBuilder out=new StringBuilder("sha256:");
        for(byte v:sha.digest())out.append(String.format(Locale.ROOT,"%02x",v&255));
        return out.toString();
    }
}

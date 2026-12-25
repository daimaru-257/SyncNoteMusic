package com.syncnote.music;

import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.provider.DocumentsContract;
import android.provider.MediaStore;
import java.util.List;

// Compare *locations*, not titles, sizes or audio hashes. Keep the original
// content URI for actual reads, since grants belong to that URI.
final class AudioSource {
    static final String MEDIA="media", DOCUMENTS="com.android.providers.media.documents",
        STORAGE="com.android.externalstorage.documents";
    static String mediaId(String authority,List<String> path,String document){
        if(DOCUMENTS.equals(authority)&&document!=null&&document.matches("audio:[0-9]+"))
            return "external/"+document.substring(6);
        if(!MEDIA.equals(authority)||path.size()<3)return "";
        String collection=path.get(1),id=path.get(path.size()-1),volume=path.get(0);
        if(!id.matches("[0-9]+")||(!("audio".equals(collection)&&path.size()==4&&"media".equals(path.get(2)))&&
            !("file".equals(collection)&&path.size()==3)))return "";
        if("internal".equals(volume))return "internal/"+id;
        // External and external_primary expose the same row; external also
        // aggregates removable volumes whose row IDs share this namespace.
        if("external".equals(volume)||"external_primary".equals(volume)||volume.matches("(?i)[0-9a-f]{4}-[0-9a-f]{4}"))return "external/"+id;
        return "";
    }
    static String direct(Uri u){
        String doc=null;
        if(DOCUMENTS.equals(u.getAuthority()))try{doc=DocumentsContract.getDocumentId(u);}catch(RuntimeException ignored){}
        return mediaId(u.getAuthority(),u.getPathSegments(),doc);
    }
    static String equivalent(Context ctx,Uri u){
        String id=direct(u);
        if(!id.isEmpty()||Build.VERSION.SDK_INT<29||!STORAGE.equals(u.getAuthority()))return id;
        try{
            Uri mapped=MediaStore.getMediaUri(ctx,u);
            if(mapped!=null)return direct(mapped);
        }catch(RuntimeException ignored){}
        return "";
    }
    static long millis(long seconds){
        return seconds<0||seconds>Long.MAX_VALUE/1000?-1:seconds*1000L;
    }
    static boolean keepOld(boolean readable,boolean oldTree,boolean newTree,boolean oldGrant,boolean newGrant){
        if(!readable)return false;
        if(oldGrant!=newGrant)return oldGrant;
        if(oldTree!=newTree)return oldTree;
        return true;
    }
}

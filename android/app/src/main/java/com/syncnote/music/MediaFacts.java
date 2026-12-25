package com.syncnote.music;

import android.content.Context;
import android.media.MediaExtractor;
import android.media.MediaFormat;
import android.media.MediaMetadataRetriever;
import android.net.Uri;
import org.json.JSONObject;
import static android.media.MediaMetadataRetriever.*;

final class MediaFacts {
    static String value(MediaMetadataRetriever m,int key){
        String v=Catalog.field(m,key,"");
        return v.length()>512?v.substring(0,512):v;
    }
    static String date(MediaMetadataRetriever m){
        String s=value(m,METADATA_KEY_DATE);
        return s.isEmpty()?value(m,METADATA_KEY_YEAR):s;
    }
    static JSONObject inspect(Context ctx,Catalog.Song song)throws Exception{
        JSONObject out=new JSONObject();
        if(song==null||song.missing)return out.put("unavailable",true);
        if(song.uri.isEmpty())return out.put("codec","audio/raw").put("hz",22050)
                .put("bits",16).put("channels",1).put("rate",352800);
        Uri uri=Uri.parse(song.playbackUri());
        MediaMetadataRetriever m=new MediaMetadataRetriever();
        try{
            m.setDataSource(ctx,uri);
            out.put("composer",value(m,METADATA_KEY_COMPOSER)).put("writer",value(m,METADATA_KEY_WRITER))
                .put("author",value(m,METADATA_KEY_AUTHOR)).put("albumArtist",value(m,METADATA_KEY_ALBUMARTIST))
                .put("artist",value(m,METADATA_KEY_ARTIST)).put("date",date(m)).put("genre",value(m,METADATA_KEY_GENRE))
                .put("track",value(m,METADATA_KEY_CD_TRACK_NUMBER)).put("rate",value(m,METADATA_KEY_BITRATE))
                .put("container",value(m,METADATA_KEY_MIMETYPE));
            if(android.os.Build.VERSION.SDK_INT>=31)out.put("hz",value(m,METADATA_KEY_SAMPLERATE))
                    .put("bits",value(m,METADATA_KEY_BITS_PER_SAMPLE));
        }catch(RuntimeException e){out.put("unavailable",true);}
        finally{try{m.release();}catch(Exception ignored){}}
        MediaExtractor extractor=new MediaExtractor();
        try{
            extractor.setDataSource(ctx,uri,null);
            for(int i=0;i<extractor.getTrackCount();i++){
                MediaFormat f=extractor.getTrackFormat(i);
                String mime=f.getString(MediaFormat.KEY_MIME);
                if(mime==null||!mime.startsWith("audio/"))continue;
                out.put("codec",mime);
                if(f.containsKey(MediaFormat.KEY_SAMPLE_RATE))out.put("hz",f.getInteger(MediaFormat.KEY_SAMPLE_RATE));
                if(f.containsKey(MediaFormat.KEY_CHANNEL_COUNT))out.put("channels",f.getInteger(MediaFormat.KEY_CHANNEL_COUNT));
                if(f.containsKey(MediaFormat.KEY_BIT_RATE))out.put("rate",f.getInteger(MediaFormat.KEY_BIT_RATE));
                break;
            }
        }catch(Exception ignored){}finally{extractor.release();}
        return out;
    }
}

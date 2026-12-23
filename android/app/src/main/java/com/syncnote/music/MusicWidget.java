package com.syncnote.music;
import android.app.*;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;

public final class MusicWidget extends AppWidgetProvider {
    static void render(Context c,Catalog.Song song,boolean playing){
        AppWidgetManager mgr=AppWidgetManager.getInstance(c);
        ComponentName name=new ComponentName(c,MusicWidget.class);
        if(mgr.getAppWidgetIds(name).length==0)return;
        RemoteViews v=new RemoteViews(c.getPackageName(),R.layout.player_widget);
        if(song!=null){
            v.setTextViewText(R.id.widgetTitle,song.title);
            v.setTextViewText(R.id.widgetArtist,song.artist);
        }
        v.setImageViewResource(R.id.widget1,playing?android.R.drawable.ic_media_pause:android.R.drawable.ic_media_play);
        int flags=PendingIntent.FLAG_UPDATE_CURRENT|PendingIntent.FLAG_IMMUTABLE;
        v.setOnClickPendingIntent(R.id.widgetOpen,PendingIntent.getActivity(c,91,new Intent(c,MainActivity.class),flags));
        int[] ids={R.id.widget0,R.id.widget1,R.id.widget2};
        String[] commands={"widgetPrev","widgetToggle","widgetNext"};
        for(int i=0;i<3;i++){
            Intent intent=new Intent(c,Playback.class).setAction(commands[i]);
            v.setOnClickPendingIntent(ids[i],PendingIntent.getService(c,92+i,intent,flags));
        }
        mgr.updateAppWidget(name,v);
    }
    @Override public void onUpdate(Context c,AppWidgetManager mgr,int[] ids){
        PendingResult result=goAsync();
        Catalog.WORK.execute(()->{
            try{
                String key=c.getSharedPreferences("transport",0).getString("song","d0");
                render(c,Catalog.get(c).songs.get(key),Playback.active);
            }finally{result.finish();}
        });
    }
}

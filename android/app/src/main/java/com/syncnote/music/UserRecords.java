package com.syncnote.music;

import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import android.database.sqlite.SQLiteStatement;
import org.json.JSONObject;
import java.util.Iterator;

// WebView's localStorage can acknowledge a change before the browser flushes it.
// Keep a complete, revisioned copy of the user's records in private app storage.
final class UserRecords extends SQLiteOpenHelper {
    private static UserRecords instance;
    static synchronized UserRecords get(Context context) {
        if (instance == null) instance = new UserRecords(context.getApplicationContext());
        return instance;
    }
    private UserRecords(Context context) { super(context, "user-records.db", null, 2); }
    @Override public void onConfigure(SQLiteDatabase db) {
        db.execSQL("PRAGMA synchronous=FULL");
    }
    @Override public void onCreate(SQLiteDatabase db) {
        metadata(db);
        db.execSQL("CREATE TABLE records (name TEXT, part INTEGER, body TEXT NOT NULL, PRIMARY KEY(name,part))");
        db.execSQL("CREATE TABLE generation (revision INTEGER NOT NULL)");
        db.execSQL("INSERT INTO generation VALUES (0)");
    }
    @Override public void onUpgrade(SQLiteDatabase db,int from,int to) {
        if(from!=1||to!=2)throw new IllegalStateException("unsupported version");
        metadata(db);
    }
    private void metadata(SQLiteDatabase db){
        db.execSQL("CREATE TABLE stamps (name TEXT PRIMARY KEY, rev INTEGER NOT NULL)");
        db.execSQL("CREATE TABLE isolated (name TEXT, body TEXT)");
        db.execSQL("CREATE TABLE restore_state (token TEXT)");
    }
    private long revision(SQLiteDatabase db) {
        return android.database.DatabaseUtils.longForQuery(db,"SELECT revision FROM generation",null);
    }
    synchronized long current(){return revision(getReadableDatabase());}
    synchronized long stamp(String name){
        return android.database.DatabaseUtils.longForQuery(getReadableDatabase(),
            "SELECT COALESCE(MAX(rev),0) FROM stamps WHERE name=? OR name='*'",new String[]{name});
    }
    synchronized boolean completed(String token){
        return android.database.DatabaseUtils.longForQuery(getReadableDatabase(),
            "SELECT COUNT(*) FROM restore_state WHERE token=?",new String[]{token})>0;
    }
    synchronized String snapshot() throws Exception {
        SQLiteDatabase db=getReadableDatabase();
        JSONObject data=new JSONObject();
        // Keep each cursor cell small, even when playlists contain many covers.
        try (Cursor c=db.rawQuery("SELECT name,body FROM records ORDER BY name,part",null)) {
            String name=null;
            StringBuilder value=new StringBuilder();
            while(c.moveToNext()){
                String key=c.getString(0);
                if(!key.equals(name)){
                    if(name!=null)data.put(name,value.toString());
                    name=key;value.setLength(0);
                }
                value.append(c.getString(1));
            }
            if(name!=null)data.put(name,value.toString());
        }
        return new JSONObject().put("revision",revision(db)).put("values",data).toString();
    }
    synchronized long commit(long expected,String changes) throws Exception {
        return apply(expected,changes,null,null);
    }
    synchronized long apply(long expected,String changes,String restore,JSONObject isolated) throws Exception {
        if(changes==null||changes.length()>32000000)return -1;
        JSONObject delta=new JSONObject(changes);
        SQLiteDatabase db=getWritableDatabase();
        db.beginTransaction();
        try(SQLiteStatement insert=db.compileStatement("INSERT INTO records VALUES(?,?,?)")){
            if(expected!=revision(db))return -1;
            if(restore!=null){
                db.execSQL("DELETE FROM records");
                db.execSQL("DELETE FROM stamps");
                db.execSQL("INSERT INTO stamps VALUES('*',?)",new Object[]{expected+1});
                db.execSQL("DELETE FROM restore_state");
                db.execSQL("INSERT INTO restore_state VALUES(?)",new Object[]{restore});
            }
            if(isolated!=null)for(Iterator<String> it=isolated.keys();it.hasNext();){
                String key=it.next();
                db.execSQL("INSERT INTO isolated VALUES(?,?)",new Object[]{key,isolated.getString(key)});
                db.delete("records","name=?",new String[]{key});
            }
            for(Iterator<String> it=delta.keys();it.hasNext();){
                String key=it.next();
                if(!key.matches("[a-zA-Z0-9.]{1,100}"))throw new IllegalArgumentException();
                db.delete("records","name=?",new String[]{key});
                if(key.matches("(draft|line|tap|words)[.].+"))
                    db.execSQL("INSERT OR REPLACE INTO stamps VALUES(?,?)",new Object[]{key,expected+1});
                if(delta.isNull(key))continue;
                String value=delta.getString(key);
                if(value.isEmpty())throw new IllegalArgumentException();
                for(int pos=0,part=0;pos<value.length();){
                    int end=Math.min(pos+65536,value.length());
                    if(end<value.length()&&Character.isHighSurrogate(value.charAt(end-1)))end--;
                    insert.bindString(1,key);insert.bindLong(2,part++);
                    insert.bindString(3,value.substring(pos,end));insert.executeInsert();
                    pos=end;
                }
            }
            db.execSQL("UPDATE generation SET revision=revision+1");
            db.setTransactionSuccessful();
        } finally {db.endTransaction();}
        return expected+1;
    }
}

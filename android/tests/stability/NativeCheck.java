package com.syncnote.music;
import java.nio.file.*;
import java.util.zip.*;
import java.nio.charset.StandardCharsets;
public class NativeCheck {
 public static void main(String[] args)throws Exception {
  if(args.length==2){
   Path root=Paths.get(args[1]);
   Path file=root.resolve("simulated-slot.zip");
   byte[] state=Files.readAllBytes(root.resolve("state.json"));
   try(ZipOutputStream out=new ZipOutputStream(Files.newOutputStream(file))){
    out.putNextEntry(new ZipEntry("syncnote-1.json"));out.write(state);out.closeEntry();
   }
   String token=BackupExport.prepare(root.toFile(),file.toFile());
   Files.writeString(file,"new backup after picker opens");
   try(ZipFile zip=new ZipFile(BackupExport.pending(root.toFile(),token))){
    byte[] saved=zip.getInputStream(zip.getEntry("syncnote-1.json")).readAllBytes();
    if(!java.util.Arrays.equals(state,saved))throw new AssertionError("snapshot changed");
    Files.write(root.resolve("recovered.json"),saved);
   }
   BackupExport.discard(root.toFile(),token);
   if(BackupExport.pending(root.toFile(),token).exists())throw new AssertionError("snapshot cleanup failed");
   return;
  }
  for(String ext:new String[]{"ttml","lrc"}){
   String raw=Files.readString(Path.of(args[0],"phrase."+ext),StandardCharsets.UTF_8);
   String value=LyricInput.searchable(raw);
   boolean phrase=value.contains("하나둘"),xml=value.contains("span");
   System.out.println("RESULT {\"issue\":\"08-native-"+ext+"\",\"pass\":"+(phrase&&!xml)+",\"actual\":{\"phrase\":"+phrase+",\"xmlTag\":"+xml+"}}");
  }
  StringBuilder m=new StringBuilder();
  for(int mode:new int[]{-1,0,2,4,6,8,10})for(int l:new int[]{0,299,300,5000,19999,20000,25799,120000,300000})for(int r:new int[]{300,19999,20000,40000,200000})for(boolean same:new boolean[]{false,true}){
   if(m.length()>0)m.append(',');
   m.append(MixPlan.overlap(mode,l,r,same));
  }
  System.out.println("MIX ["+m+"]");
 }
}

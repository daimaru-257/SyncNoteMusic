using System;
using System.IO;
using System.Text;
using System.Threading.Tasks;
using System.Drawing;
using Microsoft.Web.WebView2.Core;
internal sealed partial class PlayerWindow{
    async void Snapshot(string name){
        try{
            if(name=="compact")ClientSize=new Size(1000,620);
            if(name=="narrow")ClientSize=new Size(720,620);
            if(name=="tinyOnline27"||name=="tinyReceive27"||name=="tinyStats26"||name=="tinyRule26"||name=="tinySound26"||name=="tinyBeat"||name=="tinyMaker"||name=="tinyEq"||name=="tinyEdit"||name=="tinySmart")ClientSize=new Size(480,520);
            if(name=="compactSmart")ClientSize=new Size(1000,620);
            if(name=="normal"||name=="normalSmart")ClientSize=new Size(1350,840);
            await Task.Delay(380);
            using(var f=new FileStream(Path.Combine(Program.Home,Path.GetFileName(name)+".png"),FileMode.Create)){
                await view.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
            }
            Console.WriteLine("Screen "+name+" "+view.Width+"x"+view.Height);
            Send(new{type="snapped"});
        }catch(Exception ex){Program.Error(ex);Finish(7);}
    }
    void Probe(){
        var dir=Directory.CreateDirectory(Path.Combine(Program.Home,"Test Music","테스트 앨범")).FullName;
        using(var f=new BinaryWriter(File.Create(Path.Combine(dir,"음원 01.wav")))){
            int n=44100*4;
            f.Write(Encoding.ASCII.GetBytes("RIFF"));f.Write(36+2*n);f.Write(Encoding.ASCII.GetBytes("WAVEfmt "));
            f.Write(16);f.Write((short)1);f.Write((short)1);f.Write(44100);f.Write(88200);f.Write((short)2);f.Write((short)16);
            f.Write(Encoding.ASCII.GetBytes("data"));f.Write(2*n);
            for(int j=0;j<n;j++)f.Write((short)(Math.Sin(440.0*j/44100*2*Math.PI)*4000));
        }
        File.WriteAllText(Path.Combine(dir,"음원 01.lrc"),"[00:00.50]시작\n[00:01.00]우리의 여름이 저물어\n[00:02.50]<00:02.50>마지<00:02.85>막");
        using(var bmp=new Bitmap(60,60))bmp.Save(Path.Combine(dir,"cover.png"),System.Drawing.Imaging.ImageFormat.Png);
        AddPaths(new[]{Path.GetDirectoryName(dir)});
    }
}

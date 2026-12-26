// Fonte do Arsenal.exe: liga o servidor local e abre o navegador. Para recompilar, na pasta do projeto:
// C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe /target:winexe /win32icon:arsenal.ico /out:Arsenal.exe scripts\Arsenal.cs
using System;
using System.ComponentModel;
using System.Diagnostics;
using System.Globalization;
using System.IO;
using System.Net;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
[assembly: AssemblyTitle("Arsenal")]
[assembly: AssemblyProduct("Arsenal")]
[assembly: AssemblyVersion("1.0.0.0")]
static class Program
{
    const string Url = "http://127.0.0.1:4178/";
    // O pacote da Release traz o node.exe ao lado; no código-fonte vale o Node instalado.
    static readonly string LocalNode = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "node.exe");
    static bool Running()
    {
        try
        {
            var request = (HttpWebRequest)WebRequest.Create(Url);
            request.Proxy = null;
            request.Timeout = request.ReadWriteTimeout = 2000;
            using (var response = request.GetResponse())
            using (var reader = new StreamReader(response.GetResponseStream()))
                return reader.ReadToEnd().Contains("Arsenal");
        }
        catch (WebException) { return false; }
        catch (IOException) { return false; }
    }
    static bool Start()
    {
        try
        {
            var node = Process.Start(new ProcessStartInfo(File.Exists(LocalNode) ? LocalNode : "node", "--title=\"Arsenal - servidor local\" server.cjs")
            {
                WorkingDirectory = AppDomain.CurrentDomain.BaseDirectory,
                WindowStyle = ProcessWindowStyle.Minimized
            });
            for (var clock = Stopwatch.StartNew(); clock.Elapsed.TotalSeconds < 20 && !node.HasExited; Thread.Sleep(200))
                if (Running()) return true;
        }
        catch (Win32Exception) { } // Node.js não encontrado ou bloqueado
        return false;
    }
    [STAThread]
    static void Main()
    {
        if (Running() || Start()) { Process.Start(Url); return; }
        var pt = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "pt";
        var message = File.Exists(LocalNode)
            ? pt
                ? "O Arsenal não conseguiu iniciar.\n\nExtraia todos os arquivos do .zip para uma pasta sua, como Documentos, e tente de novo. Se continuar, veja se o antivírus bloqueou o node.exe."
                : "Arsenal could not start.\n\nExtract every file in the .zip to a folder of your own, such as Documents, and try again. If it still fails, check whether your antivirus blocked node.exe."
            : pt
                ? "O Arsenal não conseguiu iniciar, e o node.exe não está nesta pasta.\n\nSe você baixou o Arsenal-windows-x64.zip, extraia todos os arquivos antes de abrir. Se usa o código-fonte, confira se o Node.js 26 está instalado (nodejs.org)."
                : "Arsenal could not start, and node.exe is not in this folder.\n\nIf you downloaded Arsenal-windows-x64.zip, extract every file before opening it. If you use the source code, check that Node.js 26 is installed (nodejs.org).";
        MessageBox.Show(message, "Arsenal", MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }
}

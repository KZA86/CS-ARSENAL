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
            var node = Process.Start(new ProcessStartInfo("node", "--title=\"Arsenal - servidor local\" server.cjs")
            {
                WorkingDirectory = AppDomain.CurrentDomain.BaseDirectory,
                WindowStyle = ProcessWindowStyle.Minimized
            });
            for (var clock = Stopwatch.StartNew(); clock.Elapsed.TotalSeconds < 20 && !node.HasExited; Thread.Sleep(200))
                if (Running()) return true;
        }
        catch (Win32Exception) { } // Node.js não encontrado
        return false;
    }
    [STAThread]
    static void Main()
    {
        if (Running() || Start()) { Process.Start(Url); return; }
        var pt = CultureInfo.CurrentUICulture.TwoLetterISOLanguageName == "pt";
        MessageBox.Show(pt
            ? "O Arsenal não conseguiu iniciar.\n\nConfira se o Node.js 26 está instalado (nodejs.org) e se todos os arquivos do .zip foram extraídos."
            : "Arsenal could not start.\n\nCheck that Node.js 26 is installed (nodejs.org) and that every file in the .zip was extracted.",
            "Arsenal", MessageBoxButtons.OK, MessageBoxIcon.Warning);
    }
}

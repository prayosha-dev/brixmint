' Brixmint launcher for Windows.
' Double-click the Brixmint icon (Desktop, Start Menu, or the one next to this folder), or this file. It:
'   0. puts the Brixmint icon on the Desktop, in the Start Menu and next to the app folder (first time only);
'   1. starts the local Brixmint server without a console window, unless it is already running;
'   2. waits until the server answers (max 20 seconds);
'   3. opens Brixmint in its own app window (Microsoft Edge app mode, else Google Chrome, else the default browser).
' First start: installs the parts it needs (npm install) and builds the app in a visible window.
' Server messages go to %TEMP%\brixmint-server.log. Stop the server with "Stop Brixmint.bat".
Option Explicit

Const PORT = 5178
Dim sh, fso, root, appUrl, pingUrl, logFile, i
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
root = fso.GetParentFolderName(WScript.ScriptFullName)
appUrl = "http://localhost:" & PORT
pingUrl = "http://127.0.0.1:" & PORT & "/"
logFile = sh.ExpandEnvironmentStrings("%TEMP%") & "\brixmint-server.log"
sh.CurrentDirectory = root

EnsureShortcuts

If Not IsRunning() Then
  If Not HasNode() Then
    If MsgBox("Brixmint needs Node.js, which is not installed on this PC." & vbCrLf & vbCrLf & _
        "Install the LTS version from https://nodejs.org, then open Brixmint again." & vbCrLf & vbCrLf & _
        "Open nodejs.org now?", vbYesNo + vbExclamation, "Brixmint") = vbYes Then
      sh.Run "https://nodejs.org", 1, False
    End If
    WScript.Quit 1
  End If

  If Not fso.FolderExists(root & "\node_modules") Then
    MsgBox "First start: Brixmint will now install the parts it needs and build the app." & vbCrLf & _
      "This takes 1-2 minutes and needs an internet connection. A window shows the progress.", vbInformation, "Brixmint"
    If RunVisible("npm install && node scripts\build.mjs") <> 0 Or Not fso.FileExists(root & "\dist\index.html") Then
      MsgBox "Setup did not finish. Check your internet connection and open Brixmint again.", vbCritical, "Brixmint"
      WScript.Quit 1
    End If
  ElseIf Not fso.FileExists(root & "\dist\index.html") Then
    If RunVisible("node scripts\build.mjs") <> 0 Then
      MsgBox "Building the app failed. See the messages in the build window.", vbCritical, "Brixmint"
      WScript.Quit 1
    End If
  ElseIf IsStale() Then
    ' The app code changed since the last build (for example after an update): rebuild quietly.
    If sh.Run("cmd /c node scripts\build.mjs > """ & logFile & """ 2>&1", 0, True) <> 0 Then
      MsgBox "Building the app failed. Details: " & logFile, vbCritical, "Brixmint"
      WScript.Quit 1
    End If
  End If

  ' Start the server with no console window. Output goes to the log file.
  sh.Run "cmd /c node server\index.ts > """ & logFile & """ 2>&1", 0, False

  For i = 1 To 40
    WScript.Sleep 500
    If IsRunning() Then Exit For
  Next
  If Not IsRunning() Then
    MsgBox "Brixmint did not start within 20 seconds." & vbCrLf & vbCrLf & "Details: " & logFile, vbCritical, "Brixmint"
    WScript.Quit 1
  End If
End If

OpenAppWindow
WScript.Quit 0

' ---------------------------------------------------------------------------

' Puts a "Brixmint" icon on the Desktop, in the Start Menu and next to the app folder (once; silent).
Sub EnsureShortcuts()
  Dim dirs, d, lnk, l, args
  On Error Resume Next
  args = Chr(34) & root & "\Brixmint.vbs" & Chr(34)
  dirs = Array(sh.SpecialFolders("Desktop"), sh.SpecialFolders("Programs"), fso.GetParentFolderName(root))
  For Each d In dirs
    If d <> "" And fso.FolderExists(d) Then
      lnk = d & "\Brixmint.lnk"
      Set l = sh.CreateShortcut(lnk)
      If Not fso.FileExists(lnk) Or l.Arguments <> args Then
        l.TargetPath = sh.ExpandEnvironmentStrings("%WINDIR%") & "\System32\wscript.exe"
        l.Arguments = args
        l.WorkingDirectory = root
        l.IconLocation = root & "\public\brixmint.ico,0"
        l.Description = "Brixmint - AI website studio for WordPress and Elementor"
        l.Save
      End If
    End If
  Next
  Err.Clear
  On Error GoTo 0
End Sub

Function IsRunning()
  Dim http
  IsRunning = False
  On Error Resume Next
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  http.setTimeouts 1000, 1000, 1000, 2000
  http.open "GET", pingUrl, False
  http.send
  If Err.Number = 0 Then
    If http.status >= 100 Then IsRunning = True
  End If
  Err.Clear
  On Error GoTo 0
End Function

Function HasNode()
  HasNode = (sh.Run("cmd /c where node >nul 2>nul", 0, True) = 0)
End Function

' Runs a command in a visible console window and waits. Returns the exit code.
Function RunVisible(cmd)
  RunVisible = sh.Run("cmd /c title Brixmint setup & " & cmd & _
    " || (echo. & echo Something went wrong. See the messages above. & pause & exit /b 1)", 1, True)
End Function

' True when a source file is newer than the built app.
Function IsStale()
  Dim built
  IsStale = False
  If Not fso.FileExists(root & "\dist\assets\app.js") Then IsStale = True : Exit Function
  built = fso.GetFile(root & "\dist\assets\app.js").DateLastModified
  If NewestIn(root & "\src") > built Then IsStale = True
  If NewestIn(root & "\shared") > built Then IsStale = True
  If NewestIn(root & "\public") > built Then IsStale = True
  If NewestIn(root & "\index.html") > built Then IsStale = True
End Function

Function NewestIn(path)
  Dim best, f, folder, t
  best = CDate(0)
  If fso.FileExists(path) Then
    best = fso.GetFile(path).DateLastModified
  ElseIf fso.FolderExists(path) Then
    For Each f In fso.GetFolder(path).Files
      If f.DateLastModified > best Then best = f.DateLastModified
    Next
    For Each folder In fso.GetFolder(path).SubFolders
      t = NewestIn(folder.Path)
      If t > best Then best = t
    Next
  End If
  NewestIn = best
End Function

Sub OpenAppWindow()
  Dim exe
  exe = FindBrowser(Array( _
    "%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe", _
    "%ProgramFiles%\Microsoft\Edge\Application\msedge.exe", _
    "%LocalAppData%\Microsoft\Edge\Application\msedge.exe"), "msedge.exe")
  If exe = "" Then
    exe = FindBrowser(Array( _
      "%ProgramFiles%\Google\Chrome\Application\chrome.exe", _
      "%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe", _
      "%LocalAppData%\Google\Chrome\Application\chrome.exe"), "chrome.exe")
  End If
  If exe <> "" Then
    sh.Run """" & exe & """ --app=" & appUrl, 1, False
  Else
    sh.Run appUrl, 1, False
  End If
End Sub

Function FindBrowser(paths, exeName)
  Dim p, full
  FindBrowser = ""
  For Each p In paths
    full = sh.ExpandEnvironmentStrings(p)
    If fso.FileExists(full) Then
      FindBrowser = full
      Exit Function
    End If
  Next
  full = ""
  On Error Resume Next
  full = sh.RegRead("HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" & exeName & "\")
  If Err.Number <> 0 Then
    Err.Clear
    full = sh.RegRead("HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" & exeName & "\")
  End If
  Err.Clear
  On Error GoTo 0
  If full <> "" Then
    If fso.FileExists(full) Then FindBrowser = full
  End If
End Function

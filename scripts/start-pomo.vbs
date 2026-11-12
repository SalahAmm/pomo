Option Explicit

Dim shell, fso, root, url, logPath, i
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

root = fso.GetParentFolderName(fso.GetParentFolderName(WScript.ScriptFullName))
url = "http://localhost:3000"
logPath = root & "\dev.log"

If Not IsServerUp(url) Then
  shell.CurrentDirectory = root
  shell.Run "cmd /c pnpm dev >> dev.log 2>&1", 0, False
  For i = 1 To 90
    WScript.Sleep 1000
    If IsServerUp(url) Then Exit For
  Next
End If

If IsServerUp(url) Then
  shell.Run url, 1, False
Else
  MsgBox "Pomo could not start." & vbCrLf & vbCrLf & "See the log at:" & vbCrLf & logPath, vbExclamation, "Pomo"
End If

Function IsServerUp(u)
  Dim http
  IsServerUp = False
  On Error Resume Next
  Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
  http.setTimeouts 1000, 1000, 1000, 1000
  http.open "GET", u, False
  http.send
  If Err.Number = 0 Then IsServerUp = True
  Err.Clear
  On Error GoTo 0
End Function

' Double-click entry point for the Pomo desktop shortcut.
' Runs the PowerShell launcher with no visible console window.
Dim fso, sh, psPath
Set fso = CreateObject("Scripting.FileSystemObject")
Set sh = CreateObject("WScript.Shell")
psPath = fso.BuildPath(fso.GetParentFolderName(WScript.ScriptFullName), "launch-pomo.ps1")
sh.Run "powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & psPath & """", 0, False

# Stop the Pomo production server started by launch-pomo.ps1.
$conns = Get-NetTCPConnection -LocalPort 3000 -State Listen -ErrorAction SilentlyContinue
foreach ($conn in $conns) {
  $proc = Get-CimInstance Win32_Process -Filter "ProcessId=$($conn.OwningProcess)" -ErrorAction SilentlyContinue
  if ($proc.CommandLine -like "*next*start*3000*") {
    Stop-Process -Id $conn.OwningProcess -Force
    Write-Output "Stopped Pomo (PID $($conn.OwningProcess)). Your data in .data is untouched."
  }
}

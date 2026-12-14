@echo off
rem Stops the Brixmint server (the node process listening on port 5178).
title Stop Brixmint
powershell -NoProfile -Command "$c = Get-NetTCPConnection -LocalPort 5178 -State Listen -ErrorAction SilentlyContinue; if (-not $c) { Write-Host 'Brixmint is not running.'; exit 0 }; foreach ($id in ($c | Select-Object -ExpandProperty OwningProcess -Unique)) { $p = Get-Process -Id $id -ErrorAction SilentlyContinue; if ($p -and $p.ProcessName -eq 'node') { Stop-Process -Id $id -Force; Write-Host ('Brixmint stopped (process ' + $id + ').') } elseif ($p) { Write-Host ('Port 5178 is used by ' + $p.ProcessName + ', not Brixmint. Left it running.') } }"
timeout /t 3 >nul

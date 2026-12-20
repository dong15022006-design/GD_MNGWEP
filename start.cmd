@echo off
setlocal
cd /d "%~dp0"
set "NODE_EXE=%~dp0.private\node.exe"
if exist "%NODE_EXE%" goto ready
set "NODE_EXE=node"
where node.exe >nul 2>&1
if not errorlevel 1 goto ready
echo Can cai Node.js 22+ tu https://nodejs.org/
pause
exit /b 1
:ready
set "SITE=http://127.0.0.1:4178/"
"%NODE_EXE%" -e "fetch(process.env.SITE,{signal:AbortSignal.timeout(1500)}).then(r=>r.text()).then(t=>process.exit(t.includes('Folio')?0:1)).catch(()=>process.exit(1))"
if not errorlevel 1 (
 echo Folio dang chay tai %SITE%
 exit /b 0
)
echo Mo %SITE% trong trinh duyet. Nhan Ctrl+C de dung.
"%NODE_EXE%" server.mjs
if errorlevel 1 pause

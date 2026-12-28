@echo off
if not defined SAGRAPOS_PERSISTENT_SHELL (
    set SAGRAPOS_PERSISTENT_SHELL=1
    cmd /k "%~f0" %*
    exit /b
)

setlocal EnableDelayedExpansion
title SagraPOS v2.0 - Console Principale
chcp 65001 >nul 2>&1
cls

REM ============================================================================
REM Identificazione percorso cartella principale
REM ============================================================================
set "SCRIPT_DIR=%~dp0"
if exist "%SCRIPT_DIR%event-pos\package.json" (
    set "PROJECT_ROOT=%SCRIPT_DIR%event-pos\"
) else if exist "%SCRIPT_DIR%package.json" (
    set "PROJECT_ROOT=%SCRIPT_DIR%"
) else (
    echo.
    echo ============================================================================
    echo [ERRORE] Impossibile localizzare la cartella dei componenti di SagraPOS.
    echo Assicurati di aver estratto TUTTO l'archivio ZIP prima di avviare SagraPOS.
    echo ============================================================================
    echo.
    pause
    exit /b 1
)

set "CONFIG_FILE=%PROJECT_ROOT%config.local.json"

:START_SETUP
REM ----------------------------------------------------------------------------
REM 0. Chiusura preventiva eventuali servizi SagraPOS rimasti aperti
REM ----------------------------------------------------------------------------
taskkill /FI "WINDOWTITLE eq SagraPOS_API_Service*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq SagraPOS_Web_Service*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq SagraPOS_Print_Service*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq SagraPOS Print Agent*" /T /F >nul 2>&1
taskkill /IM "raw-print.exe" /F >nul 2>&1

for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3000.*LISTENING" 2^>nul') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3001.*LISTENING" 2^>nul') do taskkill /f /pid %%a >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":3002.*LISTENING" 2^>nul') do taskkill /f /pid %%a >nul 2>&1

echo ============================================================================
echo                    SAGRA POS v2.0 - AVVIO ULTRA-RAPIDO
echo              Sistema Cassa Touch per Pro Loco, Sagre ed Eventi
echo ============================================================================
echo.

REM ----------------------------------------------------------------------------
REM 1. Verifica Node.js (con installazione automatica 1-clic se mancante!)
REM ----------------------------------------------------------------------------
call :FIND_NODE
if errorlevel 1 goto :AUTO_INSTALL_NODE
for /f "tokens=*" %%v in ('node --version') do echo [OK] Motore Node.js %%v pronto.

REM ----------------------------------------------------------------------------
REM 2. Verifica dipendenze base (npm install solo alla primissima apertura)
REM ----------------------------------------------------------------------------
if exist "%PROJECT_ROOT%node_modules\socket.io-client\" goto :SKIP_NPM_INSTALL
echo.
echo ============================================================================
echo [1/3] PRIMA INSTALLAZIONE AUTOMATICA IN CORSO...
echo Scarico i componenti necessari (richiede 1-2 minuti solo la prima volta).
echo NON chiudere la finestra: il sistema fara' tutto da solo!
echo ============================================================================
echo.
pushd "%PROJECT_ROOT%"
cmd /c npm install --no-audit --no-fund
if errorlevel 1 (
    popd
    goto :ERRORE_INSTALL
)
popd
echo [OK] Componenti installati con successo!
:SKIP_NPM_INSTALL

REM Assicura presenza del file .env per SQLite
if not exist "%PROJECT_ROOT%apps\api\.env" (
    (echo DATABASE_URL="file:./dev.db") > "%PROJECT_ROOT%apps\api\.env"
)

REM ----------------------------------------------------------------------------
REM 3. Compilazione Spooler Nativo Windows raw-print.exe (<5ms stampa diretta!)
REM ----------------------------------------------------------------------------
if not exist "%PROJECT_ROOT%apps\print-agent\bin" mkdir "%PROJECT_ROOT%apps\print-agent\bin"
set "NEED_RAW_COMPILE=0"
if not exist "%PROJECT_ROOT%apps\print-agent\bin\raw-print.exe" set "NEED_RAW_COMPILE=1"
if "%NEED_RAW_COMPILE%"=="0" (
    node -e "const fs=require('fs');try{const a=fs.statSync(process.argv[1]).mtimeMs,b=fs.statSync(process.argv[2]).mtimeMs;process.exit(a>b?1:0)}catch{process.exit(1)}" "%PROJECT_ROOT%apps\print-agent\scripts\RawPrint.cs" "%PROJECT_ROOT%apps\print-agent\bin\raw-print.exe"
    if errorlevel 1 set "NEED_RAW_COMPILE=1"
)
if "%NEED_RAW_COMPILE%"=="1" (
    set "CSC_EXE="
    if exist "%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe" set "CSC_EXE=%SystemRoot%\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    if not defined CSC_EXE if exist "%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe" set "CSC_EXE=%SystemRoot%\Microsoft.NET\Framework\v4.0.30319\csc.exe"
    if defined CSC_EXE (
        echo [INFO] Ottimizzazione Spooler Nativo Windows (raw-print.exe)...
        "!CSC_EXE!" /nologo /optimize+ /target:exe /out:"%PROJECT_ROOT%apps\print-agent\bin\raw-print.exe" "%PROJECT_ROOT%apps\print-agent\scripts\RawPrint.cs" >nul 2>&1
        if exist "%PROJECT_ROOT%apps\print-agent\bin\raw-print.exe" echo [OK] Spooler Nativo Windows (<5ms) attivo!
    )
)

REM ----------------------------------------------------------------------------
REM 4. Compilazione intelligente Print Agent (solo se il codice e' cambiato)
REM ----------------------------------------------------------------------------
node -e "const fs=require('fs');try{const s=fs.statSync(process.argv[1]).mtimeMs,d=fs.statSync(process.argv[2]).mtimeMs;process.exit(s>d?1:0)}catch{process.exit(1)}" "%PROJECT_ROOT%apps\print-agent\src\index.ts" "%PROJECT_ROOT%apps\print-agent\dist\index.js"
if errorlevel 1 (
    echo [INFO] Aggiornamento Print Agent...
    pushd "%PROJECT_ROOT%apps\print-agent"
    cmd /c npx tsc
    if errorlevel 1 (
        popd
        goto :ERRORE_BUILD
    )
    popd
)

REM Pulizia eventuali file config corrotti
if exist "%CONFIG_FILE%" (
    findstr /C:"^!SERVER_IP^!" "%CONFIG_FILE%" >nul 2>&1
    if not errorlevel 1 del /f /q "%CONFIG_FILE%" >nul 2>&1
)

REM ============================================================================
REM MENU MODALITA' (Con avvio automatico in 4 secondi se gia' configurato!)
REM ============================================================================
:MENU
set "CURRENT_MODE="
set "SAVED_IP="
if exist "%CONFIG_FILE%" (
    for /f "usebackq delims=" %%m in (`node -e "try{const c=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log(c.isServer?'1':'2')}catch{}" "%CONFIG_FILE%"`) do set "CURRENT_MODE=%%m"
    for /f "usebackq delims=" %%i in (`node -e "try{const c=JSON.parse(require('fs').readFileSync(process.argv[1],'utf8'));console.log(c.serverIp||'')}catch{}" "%CONFIG_FILE%"`) do set "SAVED_IP=%%i"
)

echo.
echo ============================================================================
echo COME VUOI UTILIZZARE QUESTO COMPUTER?
echo ============================================================================
echo   [1] CASSA 1 - SERVER PRINCIPALE  (Gestisce database + cassa principale)
echo   [2] CASSA AGGIUNTIVA / CLIENT    (Si collega a Cassa 1 via Wi-Fi/Hotspot)
echo   [3] Reset configurazione salvata
echo   [4] Sblocca Firewall Windows     (Consigliato per Hotspot / Tablet / KDS)
echo ============================================================================
echo.

set "SCELTA="
if defined CURRENT_MODE (
    if "%CURRENT_MODE%"=="1" echo [MEMORIA] Ruolo salvato: [1] CASSA 1 - SERVER PRINCIPALE
    if "%CURRENT_MODE%"=="2" echo [MEMORIA] Ruolo salvato: [2] CASSA AGGIUNTIVA ^(Server: !SAVED_IP!^)
    echo.
    echo Avvio automatico tra 4 secondi... ^(Premi 1, 2, 3 o 4 per cambiare^)
    choice /c 1234 /n /t 4 /d !CURRENT_MODE! >nul
    set "SCELTA=!ERRORLEVEL!"
    goto :EVAL_SCELTA
)

set /p "SCELTA=Digita 1 (Server), 2 (Cassa Aggiuntiva) o 4 (Firewall) [default: 1]: "
if "!SCELTA!"=="" set "SCELTA=1"

:EVAL_SCELTA
if "%SCELTA%"=="1" goto :MODO_SERVER
if "%SCELTA%"=="2" goto :MODO_CLIENT
if "%SCELTA%"=="3" goto :RESET_CONFIG
if "%SCELTA%"=="4" goto :SBLOCCA_FIREWALL
echo [ATTENZIONE] Scelta non valida, riprova.
goto :MENU

REM ============================================================================
REM SBLOCCO AUTOMATICO WINDOWS DEFENDER FIREWALL (ANCHE PER HOTSPOT PUBBLICI!)
REM ============================================================================
:SBLOCCA_FIREWALL
echo.
echo [INFO] Configurazione regole Windows Firewall per porte 3000 e 3001 (Wi-Fi e Hotspot)...
powershell -NoProfile -Command "Start-Process cmd -ArgumentList '/c netsh advfirewall firewall delete rule name=\"SagraPOS Web 3000\" >nul 2>&1 & netsh advfirewall firewall delete rule name=\"SagraPOS API 3001\" >nul 2>&1 & netsh advfirewall firewall add rule name=\"SagraPOS Web 3000\" dir=in action=allow protocol=TCP localport=3000 profile=any >nul & netsh advfirewall firewall add rule name=\"SagraPOS API 3001\" dir=in action=allow protocol=TCP localport=3001 profile=any >nul' -Verb RunAs -Wait" >nul 2>&1
echo [OK] Regole Firewall configurate per Wi-Fi, Rete Privata e Hotspot Smartphone!
goto :MENU

REM ============================================================================
REM MODALITA 1: CASSA 1 (SERVER PRINCIPALE)
REM ============================================================================
:MODO_SERVER
echo.
echo ============================================================================
echo                  AVVIO CASSA 1 (SERVER PRINCIPALE)
echo ============================================================================

REM Prova ad aggiungere silenziosamente le regole firewall se gia' amministratore
netsh advfirewall firewall show rule name="SagraPOS Web 3000" >nul 2>&1
if errorlevel 1 (
    netsh advfirewall firewall add rule name="SagraPOS Web 3000" dir=in action=allow protocol=TCP localport=3000 profile=any >nul 2>&1
    netsh advfirewall firewall add rule name="SagraPOS API 3001" dir=in action=allow protocol=TCP localport=3001 profile=any >nul 2>&1
)

REM Compila shared-types, Prisma, API e Web SOLO se necessario o aggiornati!
if not exist "%PROJECT_ROOT%packages\shared-types\dist\index.d.ts" (
    echo [INFO] Compilazione tipi condivisi...
    pushd "%PROJECT_ROOT%packages\shared-types"
    cmd /c npx tsc
    popd
)

if not exist "%PROJECT_ROOT%node_modules\.prisma\client\query_engine-windows.dll.node" (
    echo [INFO] Generazione client database Prisma per Windows...
    pushd "%PROJECT_ROOT%apps\api"
    cmd /c npx prisma generate
    popd
)

REM Controlla se API necessita ricompilazione
node -e "const fs=require('fs'),p=require('path');try{const dist=fs.statSync(process.argv[2]).mtimeMs;const walk=d=>fs.readdirSync(d,{withFileTypes:true}).some(e=>{const f=p.join(d,e.name);return e.isDirectory()?walk(f):fs.statSync(f).mtimeMs>dist});process.exit(walk(process.argv[1])?1:0)}catch{process.exit(1)}" "%PROJECT_ROOT%apps\api\src" "%PROJECT_ROOT%apps\api\dist\index.js"
if errorlevel 1 (
    echo [INFO] Compilazione API Server aggiornata...
    pushd "%PROJECT_ROOT%apps\api"
    cmd /c npx prisma generate
    cmd /c npx tsc
    if errorlevel 1 (
        popd
        goto :ERRORE_BUILD
    )
    popd
)

REM Controlla se Web App Next.js necessita compilazione
node -e "const fs=require('fs'),p=require('path');try{const bid=fs.statSync(process.argv[2]).mtimeMs;const walk=d=>fs.readdirSync(d,{withFileTypes:true}).some(e=>{const f=p.join(d,e.name);return e.isDirectory()?walk(f):fs.statSync(f).mtimeMs>bid});process.exit(walk(process.argv[1])?1:0)}catch{process.exit(1)}" "%PROJECT_ROOT%apps\web\src" "%PROJECT_ROOT%apps\web\.next\BUILD_ID"
if errorlevel 1 (
    echo.
    echo [INFO] Compilazione interfaccia Touch SagraPOS ^(richiede ~45 secondi^)...
    pushd "%PROJECT_ROOT%apps\web"
    cmd /c npx next build
    if errorlevel 1 (
        popd
        goto :ERRORE_BUILD
    )
    popd
    echo [OK] Interfaccia Web pronta!
)

REM Rilevamento intelligente IP reale (ignora adattatori virtuali WSL/VirtualBox/169.254)
set "SERVER_IP=127.0.0.1"
for /f "usebackq delims=" %%i in (`node -e "const os=require('os'),p=[],s=[];for(const[n,a]of Object.entries(os.networkInterfaces())){const v=/vbox|virtualbox|vmware|wsl|vethernet|hyper-v|docker|loopback/i.test(n);for(const x of a||[]){if(x.family==='IPv4'&&!x.internal&&!x.address.startsWith('169.254.')){(v||x.address==='192.168.56.1'?s:p).push(x.address)}}}console.log(p[0]||s[0]||'127.0.0.1')"`) do set "SERVER_IP=%%i"

node -e "const fs=require('fs');fs.writeFileSync(process.argv[1],JSON.stringify({isServer:true,serverIp:process.argv[2]},null,2))" "%CONFIG_FILE%" "!SERVER_IP!"

REM Allineamento database SQLite veloce (solo se dev.db manca o schema.prisma e' cambiato)
set "NEED_DB_PUSH=0"
if not exist "%PROJECT_ROOT%apps\api\prisma\dev.db" set "NEED_DB_PUSH=1"
if "%NEED_DB_PUSH%"=="0" (
    node -e "const fs=require('fs');try{const s=fs.statSync(process.argv[1]).mtimeMs,d=fs.statSync(process.argv[2]).mtimeMs;process.exit(s>d?1:0)}catch{process.exit(1)}" "%PROJECT_ROOT%apps\api\prisma\schema.prisma" "%PROJECT_ROOT%apps\api\prisma\dev.db"
    if errorlevel 1 set "NEED_DB_PUSH=1"
)
if "%NEED_DB_PUSH%"=="1" (
    echo [INFO] Allineamento schema database SQLite...
    pushd "%PROJECT_ROOT%apps\api"
    cmd /c npx prisma db push
    popd
)

REM Aggiorna config.json del Print Agent PRESERVANDO eventuali stampanti e STATION_ID salvati!
node -e "const fs=require('fs'),p=process.argv[1];let c={printers:[]};try{c=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}c.SERVER_URL='http://127.0.0.1:3001';c.AGENT_ID=c.AGENT_ID||'agent-server-local';if(!Array.isArray(c.printers))c.printers=[];fs.writeFileSync(p,JSON.stringify(c,null,2))" "%PROJECT_ROOT%apps\print-agent\config.json"

echo [AVVIO] API Server (porta 3001) + Interfaccia Web (porta 3000) + Spooler Stampa...
pushd "%PROJECT_ROOT%apps\api"
start "SagraPOS API Server" /min cmd /c "title SagraPOS_API_Service && set PORT=3001 && set HOST=0.0.0.0 && set NODE_ENV=production && node dist\index.js"
popd

pushd "%PROJECT_ROOT%apps\web"
start "SagraPOS Web" /min cmd /c "title SagraPOS_Web_Service && npx next start -p 3000 -H 0.0.0.0"
popd

pushd "%PROJECT_ROOT%apps\print-agent"
start "SagraPOS Print Agent" /min cmd /c "title SagraPOS_Print_Service && node dist\index.js"
popd

REM Attesa intelligente finche' API (3001) e Web (3000) rispondono davvero (zero ERR_CONNECTION_REFUSED!)
echo [INFO] Attendo apertura schermata Cassa...
node -e "const http=require('http');const chk=u=>new Promise(r=>{const q=http.get(u,s=>{s.resume();r(true)});q.on('error',()=>r(false));q.setTimeout(800,()=>{q.destroy();r(false)})});(async()=>{for(let i=0;i<40;i++){if((await chk('http://127.0.0.1:3001/health'))&&(await chk('http://127.0.0.1:3000')))process.exit(0);await new Promise(r=>setTimeout(r,350))}process.exit(0)})()"

cls
echo ============================================================================
echo                     SAGRA POS OPERATIVO! (CASSA 1)
echo ============================================================================
echo   SU QUESTO COMPUTER : http://localhost:3000
echo ----------------------------------------------------------------------------
echo   PER COLLEGARE ALTRE CASSE, TABLET O SCHERMO CUCINA (Stesso Wi-Fi/Hotspot):
echo   * Cassa / Tablet : http://!SERVER_IP!:3000
echo   * Cucina (KDS)   : http://!SERVER_IP!:3000/kds
echo   * Admin          : http://!SERVER_IP!:3000/admin
echo.
echo   SUGGERIMENTO HOTSPOT: Se un altro PC o tablet non riesce a collegarsi,
echo   premi [F] qui sotto per sbloccare automaticamente Windows Firewall!
echo ============================================================================
echo   SERVIZIO ATTIVO - NON CHIUDERE QUESTA FINESTRA DURANTE LA FESTA
echo   Comandi rapidi:  [A] Riapri Cassa   [F] Sblocca Firewall   [Q] Spegni Cassa
echo ============================================================================
echo.

start http://localhost:3000

:SERVER_LOOP
choice /c AFQ /n >nul
if errorlevel 3 goto :CONFERMA_SPEGNIMENTO
if errorlevel 2 (
    powershell -NoProfile -Command "Start-Process cmd -ArgumentList '/c netsh advfirewall firewall delete rule name=\"SagraPOS Web 3000\" >nul 2>&1 & netsh advfirewall firewall delete rule name=\"SagraPOS API 3001\" >nul 2>&1 & netsh advfirewall firewall add rule name=\"SagraPOS Web 3000\" dir=in action=allow protocol=TCP localport=3000 profile=any >nul & netsh advfirewall firewall add rule name=\"SagraPOS API 3001\" dir=in action=allow protocol=TCP localport=3001 profile=any >nul' -Verb RunAs -Wait" >nul 2>&1
    echo [OK] Windows Firewall sbloccato per Wi-Fi e Hotspot!
    goto :SERVER_LOOP
)
start http://localhost:3000
goto :SERVER_LOOP

REM ============================================================================
REM MODALITA 2: CASSA AGGIUNTIVA (CLIENT VELOCE - Zero compilazione Web/DB!)
REM ============================================================================
:MODO_CLIENT
echo.
echo ============================================================================
echo                  AVVIO CASSA AGGIUNTIVA (CLIENT)
echo ============================================================================
echo.

set "CLIENT_SERVER_IP=!SAVED_IP!"
if "!CLIENT_SERVER_IP!"=="" goto :CHIEDI_IP
if "!CLIENT_SERVER_IP!"=="127.0.0.1" goto :CHIEDI_IP

echo [MEMORIA] Connessione automatica a Cassa 1 (!CLIENT_SERVER_IP!) tra 3 secondi...
echo ^(Premi C per cambiare indirizzo IP, oppure attendi^)
choice /c AC /n /t 3 /d A >nul
if errorlevel 2 goto :CHIEDI_IP
goto :PULISCI_IP

:CHIEDI_IP
echo Inserisci l'indirizzo IP mostrato sulla finestra di Cassa 1 (es. 192.168.43.150):
set /p "CLIENT_SERVER_IP=Indirizzo IP Server Cassa 1: "

:PULISCI_IP
set "CLIENT_SERVER_IP=!CLIENT_SERVER_IP:http://=!"
set "CLIENT_SERVER_IP=!CLIENT_SERVER_IP:https://=!"
set "CLIENT_SERVER_IP=!CLIENT_SERVER_IP:/=!"
for /f "tokens=1 delims=:" %%p in ("!CLIENT_SERVER_IP!") do set "CLIENT_SERVER_IP=%%p"
set "CLIENT_SERVER_IP=!CLIENT_SERVER_IP: =!"
if "!CLIENT_SERVER_IP!"=="" goto :CHIEDI_IP

node -e "const fs=require('fs');fs.writeFileSync(process.argv[1],JSON.stringify({isServer:false,serverIp:process.argv[2]},null,2))" "%CONFIG_FILE%" "!CLIENT_SERVER_IP!"

node -e "const fs=require('fs'),p=process.argv[1],ip=process.argv[2],h=process.argv[3];let c={printers:[]};try{c=JSON.parse(fs.readFileSync(p,'utf8'))}catch{}c.SERVER_URL='http://'+ip+':3001';c.AGENT_ID=c.AGENT_ID||('agent-client-'+h);if(!Array.isArray(c.printers))c.printers=[];fs.writeFileSync(p,JSON.stringify(c,null,2))" "%PROJECT_ROOT%apps\print-agent\config.json" "!CLIENT_SERVER_IP!" "%COMPUTERNAME%"

echo [AVVIO] Spooler di stampa locale per questa cassa...
pushd "%PROJECT_ROOT%apps\print-agent"
start "SagraPOS Print Agent" /min cmd /c "title SagraPOS_Print_Service && node dist\index.js"
popd

cls
echo ============================================================================
echo              CASSA AGGIUNTIVA COLLEGATA A CASSA 1!
echo ============================================================================
echo   Server Cassa 1 : http://!CLIENT_SERVER_IP!:3000
echo   Stampa Locale  : Spooler Nativo Windows Attivo
echo ============================================================================
echo   Comandi rapidi:  [A] Riapri Cassa   [C] Cambia IP Server   [Q] Spegni
echo ============================================================================
echo.

start http://!CLIENT_SERVER_IP!:3000

:CLIENT_LOOP
choice /c ACQ /n >nul
if errorlevel 3 goto :CONFERMA_SPEGNIMENTO
if errorlevel 2 (
    taskkill /FI "WINDOWTITLE eq SagraPOS_Print_Service*" /T /F >nul 2>&1
    goto :CHIEDI_IP
)
start http://!CLIENT_SERVER_IP!:3000
goto :CLIENT_LOOP

:CONFERMA_SPEGNIMENTO
echo.
echo Vuoi davvero chiudere SagraPOS e fermare la cassa? [S = Si / N = No]
choice /c SN /n >nul
if errorlevel 2 (
    echo [INFO] Chiusura annullata. SagraPOS resta operativo.
    if "%SCELTA%"=="2" goto :CLIENT_LOOP
    goto :SERVER_LOOP
)
goto :FINE

REM ============================================================================
REM RESET CONFIGURAZIONE
REM ============================================================================
:RESET_CONFIG
if exist "%CONFIG_FILE%" del /f /q "%CONFIG_FILE%" >nul 2>&1
echo [OK] Configurazione resettata!
goto :MENU

REM ============================================================================
REM RICERCA E AUTO-INSTALLAZIONE NODE.JS LTS (PER UTENTI NON ESPERTI!)
REM ============================================================================
:FIND_NODE
where node >nul 2>&1
if not errorlevel 1 exit /b 0
if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
if exist "%ProgramFiles(x86)%\nodejs\node.exe" set "PATH=%ProgramFiles(x86)%\nodejs;%PATH%"
if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
where node >nul 2>&1
exit /b %ERRORLEVEL%

:AUTO_INSTALL_NODE
echo.
echo ============================================================================
echo [INSTALLAZIONE GUIDATA] Sul computer manca il componente gratuito Node.js.
echo SagraPOS puo' scaricarlo e installarlo AUTOMATICAMENTE adesso per te!
echo ============================================================================
echo.
echo Premi [S] per installare Node.js automaticamente ^(consigliato^), o [N] per uscire:
choice /c SN /n >nul
if errorlevel 2 exit /b 1

where winget >nul 2>&1
if not errorlevel 1 (
    echo.
    echo [INFO] Installazione automatica Node.js LTS tramite Windows Winget...
    winget install -e --id OpenJS.NodeJS.LTS --accept-package-agreements --accept-source-agreements
    call :FIND_NODE
    if not errorlevel 1 (
        echo [OK] Node.js installato con successo! Riprendo l'avvio di SagraPOS...
        goto :START_SETUP
    )
)

echo.
echo [INFO] Scarico l'installer ufficiale Node.js LTS per Windows...
set "NODE_MSI=%TEMP%\nodejs-lts-installer.msi"
powershell -NoProfile -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri 'https://nodejs.org/dist/v20.18.3/node-v20.18.3-x64.msi' -OutFile '%NODE_MSI%'"
if exist "%NODE_MSI%" (
    echo [INFO] Avvio installazione automatica Node.js... ^(Accetta la richiesta di Windows se compare^)
    msiexec /i "%NODE_MSI%" /passive /norestart
    del /f /q "%NODE_MSI%" >nul 2>&1
    call :FIND_NODE
    if not errorlevel 1 (
        echo [OK] Node.js installato con successo! Riprendo l'avvio di SagraPOS...
        goto :START_SETUP
    )
)

echo.
echo [ERRORE] Non sono riuscito a completare l'installazione automatica.
echo Apro la pagina ufficiale https://nodejs.org/it : scarica il pulsante verde LTS, installalo e riapri SagraPOS.bat.
start https://nodejs.org/it
pause
exit /b 1

:ERRORE_INSTALL
echo.
echo ============================================================================
echo [ATTENZIONE] L'installazione iniziale non si e' completata (controlla Internet).
echo Digita R per ripulire e riprovare subito, oppure premi Invio per uscire:
echo ============================================================================
set "RETRY="
set /p "RETRY=Scelta [R = Riprova / Invio = Esci]: "
if /i "!RETRY!"=="R" (
    taskkill /FI "WINDOWTITLE eq SagraPOS_API_Service*" /T /F >nul 2>&1
    taskkill /FI "WINDOWTITLE eq SagraPOS_Web_Service*" /T /F >nul 2>&1
    taskkill /FI "WINDOWTITLE eq SagraPOS_Print_Service*" /T /F >nul 2>&1
    rd /s /q "%PROJECT_ROOT%node_modules" >nul 2>&1
    cls
    goto :START_SETUP
)
exit /b 1

:ERRORE_BUILD
echo.
echo ============================================================================
echo [ERRORE] Compilazione fallita. Controlla i messaggi sopra riportati.
echo ============================================================================
pause
exit /b 1

:FINE
echo.
echo Arresto di tutti i servizi SagraPOS in corso...
taskkill /FI "WINDOWTITLE eq SagraPOS_API_Service*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq SagraPOS_Web_Service*" /T /F >nul 2>&1
taskkill /FI "WINDOWTITLE eq SagraPOS_Print_Service*" /T /F >nul 2>&1
taskkill /IM "raw-print.exe" /F >nul 2>&1
echo [OK] SagraPOS chiuso correttamente. A presto!
timeout /t 2 >nul
exit

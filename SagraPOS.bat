@echo off
REM Wrapper principale SagraPOS - Delega sempre allo script unificato in event-pos
set "ROOT_DIR=%~dp0"
if exist "%ROOT_DIR%event-pos\SagraPOS.bat" (
    call "%ROOT_DIR%event-pos\SagraPOS.bat" %*
    exit /b %ERRORLEVEL%
)
echo [ERRORE] Cartella event-pos non trovata accanto a SagraPOS.bat!
pause
exit /b 1

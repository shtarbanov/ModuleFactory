@echo off
rem The Module Factory's starter for Windows: double-click it to serve this folder on
rem http://localhost:8001/ with Python and open its page in the browser. Close the window to stop.
cd /d "%~dp0"
set PYTHON=py
where py >nul 2>nul || set PYTHON=python
where %PYTHON% >nul 2>nul || (
  echo The Module Factory needs Python to serve its folder: get it from https://www.python.org/
  pause
  exit /b 1
)
echo Serving the Module Factory on http://localhost:8001/ - close this window to stop.
start "" cmd /c "timeout /t 1 /nobreak >nul & start http://localhost:8001/"
%PYTHON% -m http.server 8001
pause

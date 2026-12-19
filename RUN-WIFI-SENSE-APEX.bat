@echo off
setlocal
cd /d "%~dp0"
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 terravex-wifi-sense-bridge-v2.py
) else (
  where python >nul 2>nul
  if %errorlevel%==0 (
    python terravex-wifi-sense-bridge-v2.py
  ) else (
    echo Python 3 was not found. Install Python 3, then run this file again.
    pause
    exit /b 1
  )
)
endlocal

@echo off
setlocal

REM Resolve project folders
set "ROOT=%~dp0"
set "BACKEND=%ROOT%backend"
set "FRONTEND=%ROOT%frontend"

REM Start the backend API server in its own window
start "BTM Backend" cmd /k "cd /d "%BACKEND%" && npm install && npm run start"

REM Give the backend a moment to boot before starting the frontend
timeout /t 5 /nobreak >nul

REM Start the React frontend in its own window
start "BTM Frontend" cmd /k "cd /d "%FRONTEND%" && npm install && npm start"

REM Wait a bit, then open the app in the browser
timeout /t 5 /nobreak >nul
start "" http://localhost:3000/

echo All services have been launched. Leave the opened terminals running.
endlocal

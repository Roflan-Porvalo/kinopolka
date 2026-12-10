@echo off
chcp 65001 >nul
title Kinopolka
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto no_node

node server.js %*
if errorlevel 1 pause
exit /b 0

:no_node
echo.
echo   Не найден Node.js. Установите его: https://nodejs.org
echo   После установки снова запустите start.bat.
echo.
pause
exit /b 1

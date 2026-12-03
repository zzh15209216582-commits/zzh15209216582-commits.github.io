@echo off
chcp 65001 >nul
title Mi Espanol - Mobile Preview
cd /d "%~dp0"

echo.
echo   Starting Mi Espanol for your iPhone...
echo.

node scripts\dev-mobile.mjs

echo.
echo   Server stopped.
pause

@echo off
cd /d "%~dp0"
echo Iniciando GeoDistance Finder...
start "" "http://localhost:9002/es"
npm run dev

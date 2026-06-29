@echo off
set PATH=C:\Program Files\nodejs;%PATH%
cd /d "F:\Programacion Android\Geodistance Finder"
start /b "" "F:\Programacion Android\Geodistance Finder\node_modules\.bin\next.cmd" dev -p 9002 > "F:\Programacion Android\Geodistance Finder\.srv-bg-log2.txt" 2>&1

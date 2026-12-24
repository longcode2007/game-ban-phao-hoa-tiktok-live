@echo off
title Phao Hoa Don Tet - TikTok LIVE Game
cd /d "%~dp0"
echo Dang khoi dong may chu tai http://127.0.0.1:8088 ...
start "" "http://127.0.0.1:8088"
python server.py
pause

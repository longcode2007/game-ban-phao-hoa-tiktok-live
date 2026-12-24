@echo off
title Don dep thu muc test
cd /d "%~dp0"
echo Dang don dep toan bo file test tam trong: %CD%
for %%F in (*) do (
  if /I not "%%F"=="README.md" if /I not "%%F"=="clean_test.bat" del /F /Q "%%F"
)
for /D %%D in (*) do (
  rmdir /S /Q "%%D"
)
echo Da don dep xong!
pause

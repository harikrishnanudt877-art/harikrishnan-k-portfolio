@echo off
cd /d "%~dp0"
where py >nul 2>nul
if errorlevel 1 goto python
py -3 play.py
goto done
:python
python play.py
:done
if errorlevel 1 pause

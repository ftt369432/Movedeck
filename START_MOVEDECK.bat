@echo off
title MoveDeck — Workout Puller & Phone Calendar
echo Starting MoveDeck (Live Extractor + Web App)...
set NODE_OPTIONS=--use-system-ca
if exist "C:\00 apps\movedeck\node_modules" (
  cd /d "C:\00 apps\movedeck"
) else (
  cd /d "%~dp0"
)
start "" http://localhost:5180
npm run dev

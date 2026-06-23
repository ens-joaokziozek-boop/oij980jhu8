@echo off
title Comanda — Servidor Local
color 0A

echo.
echo  =========================================
echo   COMANDA — Plataforma de Restaurantes
echo  =========================================
echo.

:: Verifica Node.js
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERRO] Node.js nao encontrado.
    echo Baixe em: https://nodejs.org  ^(versao 22 ou superior^)
    pause
    exit /b 1
)

:: Verifica versao minima do Node (v22)
for /f "tokens=1 delims=v" %%i in ('node --version') do set NODERAW=%%i
for /f "tokens=1 delims=." %%i in ("%NODERAW%") do set NODEMAJOR=%%i
if %NODEMAJOR% lss 22 (
    echo [ERRO] Node.js v22 ou superior necessario.
    echo Versao atual: %NODERAW%
    pause
    exit /b 1
)

echo [1/3] Verificando dependencias...
if not exist "node_modules\" (
    echo       Instalando... ^(pode demorar na primeira vez^)
    npm install
)

echo [2/3] Verificando banco de dados...
if not exist "data\comanda.db" (
    echo       Criando banco com dados de demonstracao...
    npm run db:seed
) else (
    echo       Banco ja existe. OK
)

echo [3/3] Iniciando servidor...
echo.
echo  Acesse no navegador:
echo  ------------------------------------------
echo   Pagina inicial:   http://localhost:3000
echo   Hub ^(novo rest.^): http://localhost:3000/hub
echo  ------------------------------------------
echo.
echo  Para encerrar: pressione Ctrl+C
echo.

npm run dev
pause

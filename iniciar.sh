#!/bin/bash
set -e

echo ""
echo " ========================================="
echo "  COMANDA — Plataforma de Restaurantes"
echo " ========================================="
echo ""

# Verifica Node.js
if ! command -v node &> /dev/null; then
  echo "[ERRO] Node.js não encontrado."
  echo "Baixe em: https://nodejs.org (versão 22 ou superior)"
  exit 1
fi

NODE_MAJOR=$(node -e "console.log(parseInt(process.version.slice(1)))")
if [ "$NODE_MAJOR" -lt 22 ]; then
  echo "[ERRO] Node.js v22 ou superior necessário. Versão atual: $(node --version)"
  exit 1
fi

echo "[1/3] Verificando dependências..."
if [ ! -d "node_modules" ]; then
  echo "      Instalando... (pode demorar na primeira vez)"
  npm install
fi

echo "[2/3] Verificando banco de dados..."
if [ ! -f "data/comanda.db" ]; then
  echo "      Criando banco com dados de demonstração..."
  npm run db:seed
else
  echo "      Banco já existe. OK"
fi

echo "[3/3] Iniciando servidor..."
echo ""
echo " Acesse no navegador:"
echo " ------------------------------------------"
echo "  Página inicial:   http://localhost:3000"
echo "  Hub (novo rest.): http://localhost:3000/hub"
echo " ------------------------------------------"
echo ""
echo " Para encerrar: pressione Ctrl+C"
echo ""

npm run dev

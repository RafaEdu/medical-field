#!/bin/bash
set -e

echo "1. Baixando atualizações do GitHub..."
git pull origin master

echo "2. Compilando Portal Administrativo (ReactJS)..."
cd web-admin
npm install
npm run build
cd ..

echo "3. Compilando API 1 (Java Spring Boot)..."
cd backend-core-java
mvn clean package -DskipTests
cd ..

echo "4. Atualizando API 2 (Python FastAPI)..."
cd backend-docs-python
if [ ! -d "venv" ]; then
  python3 -m venv venv
fi
./venv/bin/pip install -r requirements.txt
cd ..

echo "5. Compilando API 3 (Node.js + TypeScript)..."
cd backend-logs-node
npm install
npm run build
cd ..

echo "6. Reiniciando serviços no PM2..."
pm2 startOrReload ecosystem.config.js
pm2 save

echo "Deploy concluído com sucesso! Acesse http://177.44.248.55"
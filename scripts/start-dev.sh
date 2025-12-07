#!/bin/bash

echo "🐦 Twitter Clone - Development Setup"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if Docker is running
if ! docker info > /dev/null 2>&1; then
  echo "❌ Docker is not running. Please start Docker first."
  exit 1
fi

# Start infrastructure
echo "📦 Starting Docker services..."
cd docker
docker compose up -d
cd ..

# Wait for services
echo "⏳ Waiting for services to be ready..."
sleep 10

# Check health
echo ""
echo "🔍 Checking service status..."
node scripts/status.js

echo ""
echo "🚀 Starting application services..."
echo ""
echo "Run in separate terminals:"
echo "  Terminal 1: pnpm dev:api"
echo "  Terminal 2: pnpm dev:fanout"
echo "  Terminal 3: pnpm dev:notifications"
echo ""
echo "Or run all together:"
echo "  pnpm dev:all"
echo ""
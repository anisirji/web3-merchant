# 🔗 Crypto Merchant Multi-Chain Payment Gateway

A production-ready cryptocurrency payment gateway supporting multiple blockchains with MetaMask integration, Binance liquidity, and automated settlement.

## 🌟 Features

- **Multi-Chain Support**: Ethereum, BNB Smart Chain, Polygon, Avalanche, and Solana
- **MetaMask Integration**: Non-custodial wallet connection for secure payments
- **Binance Integration**: Live price feeds and automated liquidity management
- **Automated Settlement**: Smart settlement engine with retry logic
- **Real-time Monitoring**: Comprehensive metrics and health monitoring
- **Production Ready**: Docker support, rate limiting, and security best practices

## 📋 Prerequisites

- Node.js 18+ and npm
- Docker and Docker Compose
- PostgreSQL (or use Docker)
- API Keys (see Configuration section)

## 🚀 Quick Start

### 1. Clone and Setup

```bash
# Clone the repository
git clone <repository-url>
cd crypto-merchant-mvp

# Copy environment template
cp backend/.env.complete backend/.env

# Edit .env with your API keys
nano backend/.env
```

### 2. Start Database

```bash
# Using Docker (recommended)
docker-compose -f docker-compose.db.yml up -d

# Verify database is running
docker ps | grep crypto-merchant-postgres
```

### 3. Install Dependencies

```bash
# Backend dependencies
cd backend
npm install

# Frontend dependencies
cd ../frontend
cp package.complete.json package.json
npm install
```

### 4. Database Setup

```bash
cd backend

# Generate Prisma client
npm run prisma:generate

# Run migrations
npm run prisma:migrate

# Seed initial data (optional)
npm run prisma:seed
```

### 5. Start Services

```bash
# Terminal 1: Start backend
cd backend
npm run start:dev

# Terminal 2: Start frontend
cd frontend
npm run start

# Services will be available at:
# Backend API: http://localhost:3000
# Frontend UI: http://localhost:3001
# API Docs: http://localhost:3000/api-docs
```

## 🔑 Configuration

### Required API Keys

| Service | Purpose | Sign Up URL |
|---------|---------|-------------|
| Alchemy | Ethereum & Polygon RPC | https://alchemy.com |
| QuickNode | BSC & Avalanche RPC | https://quicknode.com |
| Helius | Solana RPC | https://helius.dev |
| Binance | Trading & Liquidity | https://www.binance.com |

### Environment Variables

See `backend/.env.complete` for all configuration options.

## 📊 API Usage

### Get Price Quote

```bash
curl -X POST http://localhost:3000/api/checkout/quote \
  -H "Content-Type: application/json" \
  -H "X-API-Key: mk_test_1234567890abcdef" \
  -d '{
    "chain": "polygon",
    "tokenIn": "MATIC",
    "tokenOut": "USDT",
    "amount": 100,
    "walletAddress": "0x..."
  }'
```

## 🐳 Docker Deployment

```bash
# Production deployment
docker-compose -f docker-compose.production.yml up -d
```

## 🧪 Testing

```bash
# Run tests
cd backend
npm run test
npm run test:e2e
```

## 📁 Project Structure

```
crypto-merchant-mvp/
├── backend/              # NestJS backend
├── frontend/             # React frontend
├── docs/                 # Documentation
└── docker-compose.yml    # Docker config
```

## 🔒 Security

- API key authentication
- Rate limiting
- Input validation
- HTTPS enforcement
- IP whitelisting support

## 📄 License

MIT License - see LICENSE file for details.

---

**⚠️ Disclaimer**: Test with small amounts on testnet before production use.
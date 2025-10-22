# 🚀 Crypto Merchant Multi-Chain System - Complete Setup Guide

## 📋 Implementation Status

### ✅ Completed Components

1. **Multi-Chain Architecture** (Phase 1)
   - Support for Ethereum, BSC, Polygon, Avalanche, Solana
   - Chain configuration system
   - Token address mappings

2. **Binance Integration** (Phase 2)
   - Live price feeds API
   - Spot trading execution
   - Withdrawal management
   - Account balance tracking

3. **Enhanced Checkout System** (Phase 3)
   - Multi-chain payment mandates
   - EIP-712 signing for EVM chains
   - Solana signature support
   - Fee calculation & slippage protection

4. **Settlement Engine** (Phase 4)
   - Transaction monitoring
   - Automated trade execution
   - Retry logic with exponential backoff
   - Withdrawal orchestration

5. **Monitoring & Observability** (Phase 5)
   - Real-time metrics collection
   - Chain health monitoring
   - Alert system
   - Prometheus metrics export

## 🛠️ Quick Start Setup

### Step 1: Environment Configuration

```bash
# 1. Navigate to the project
cd crypto-merchant-mvp/backend

# 2. Copy the complete environment template
cp .env.complete .env

# 3. Edit .env and replace the fake keys with your actual keys
nano .env
```

### Step 2: Database Setup

```bash
# 1. Start PostgreSQL (using port 5433)
cd ..
docker-compose -f docker-compose.db.yml up -d

# 2. Verify database is running
docker ps | grep crypto-merchant-postgres
```

### Step 3: Backend Installation

```bash
# 1. Install dependencies
cd backend
npm install

# 2. Additional packages needed
npm install @solana/web3.js ethers @nestjs/schedule @nestjs/event-emitter

# 3. Generate Prisma client
npm run prisma:generate

# 4. Run database migrations
npm run prisma:migrate

# 5. Seed initial data
npm run prisma:seed
```

### Step 4: Start the Services

```bash
# Development mode with hot reload
npm run start:dev

# Production mode
npm run build
npm run start:prod
```

### Step 5: Verify Installation

```bash
# Check health status
curl http://localhost:3000/monitoring/health

# Check API documentation
open http://localhost:3000/api-docs

# Test catalog endpoint
curl http://localhost:3000/api/catalog \
  -H "X-API-Key: mk_test_1234567890abcdef"
```

## 🔑 API Key Configuration

### Required API Keys:

#### 1. **Blockchain RPC Endpoints**

**Ethereum (Alchemy)**
- Sign up at: https://alchemy.com
- Create new app → Select Ethereum Mainnet
- Copy the HTTPS endpoint
- Replace in .env: `RPC_URL_ETHEREUM=`

**Polygon (Alchemy)**
- Same Alchemy account
- Create new app → Select Polygon Mainnet
- Copy the HTTPS endpoint
- Replace in .env: `RPC_URL_POLYGON=`

**BSC (Public or QuickNode)**
- Option 1: Use public endpoint (may be slow)
- Option 2: Sign up at https://quicknode.com
- Replace in .env: `RPC_URL_BSC=`

**Avalanche (Public or Infura)**
- Option 1: Use public endpoint
- Option 2: Sign up at https://infura.io
- Replace in .env: `RPC_URL_AVALANCHE=`

**Solana (Helius)**
- Sign up at: https://helius.dev
- Get free tier API key
- Replace in .env: `RPC_URL_SOLANA=`

#### 2. **Binance API**

```bash
# 1. Log in to Binance
# 2. Go to API Management: https://www.binance.com/en/my/settings/api-management
# 3. Create new API key with label "Crypto Merchant"
# 4. Enable permissions:
#    - Enable Reading
#    - Enable Spot Trading
#    - (Optional) Enable Withdrawal (requires 2FA)
# 5. Set IP restrictions for security
# 6. Copy API Key and Secret
# 7. Replace in .env:
BINANCE_API_KEY=your_actual_key
BINANCE_API_SECRET=your_actual_secret
```

#### 3. **Merchant Wallets**

```bash
# Generate new wallets for each chain or use existing ones
# NEVER use wallets with large balances for testing

WITHDRAWAL_WALLET_ETHEREUM=0x...
WITHDRAWAL_WALLET_BSC=0x...
WITHDRAWAL_WALLET_POLYGON=0x...
WITHDRAWAL_WALLET_AVALANCHE=0x...
WITHDRAWAL_WALLET_SOLANA=...
```

## 📊 Testing the System

### 1. Get Price Quote

```bash
curl -X POST http://localhost:3000/api/checkout/quote \
  -H "Content-Type: application/json" \
  -H "X-API-Key: mk_test_1234567890abcdef" \
  -d '{
    "chain": "polygon",
    "tokenIn": "MATIC",
    "tokenOut": "USDT",
    "amount": 100,
    "walletAddress": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4"
  }'
```

### 2. Create Checkout Session

```bash
curl -X POST http://localhost:3000/api/checkout/create \
  -H "Content-Type: application/json" \
  -H "X-API-Key: mk_test_1234567890abcdef" \
  -d '{
    "chain": "ethereum",
    "tokenIn": "ETH",
    "tokenOut": "USDC",
    "amount": 0.1,
    "walletAddress": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4"
  }'
```

### 3. Monitor System Health

```bash
# Get metrics
curl http://localhost:3000/monitoring/metrics \
  -H "X-API-Key: mk_test_1234567890abcdef"

# Export Prometheus metrics
curl http://localhost:3000/monitoring/metrics/export
```

## 🔍 Monitoring Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /monitoring/health` | System health status |
| `GET /monitoring/metrics` | Current system metrics |
| `GET /monitoring/metrics/export` | Prometheus format metrics |
| `GET /monitoring/performance/:operation` | Performance statistics |
| `POST /monitoring/alerts/:id/resolve` | Resolve an alert |

## 🏗️ Production Deployment

### 1. Environment Variables

```bash
# Create production env file
cp .env .env.production

# Update for production:
NODE_ENV=production
JWT_SECRET=<generate-strong-secret>
DATABASE_URL=<production-database-url>
AUTO_WITHDRAWAL_ENABLED=true
```

### 2. Database Migration

```bash
# Run migrations on production database
DATABASE_URL=<production-url> npm run prisma:migrate deploy
```

### 3. Docker Deployment

```bash
# Build Docker image
docker build -t crypto-merchant:latest .

# Run with Docker Compose
docker-compose up -d
```

### 4. Security Checklist

- [ ] Use HTTPS only (SSL certificates)
- [ ] Enable IP whitelisting on Binance
- [ ] Set up firewall rules
- [ ] Use secrets management (AWS Secrets Manager, HashiCorp Vault)
- [ ] Enable 2FA on all exchange accounts
- [ ] Set up monitoring alerts
- [ ] Configure rate limiting
- [ ] Implement request signing
- [ ] Regular security audits
- [ ] Backup wallet keys securely

## 🚨 Troubleshooting

### Common Issues:

**1. Database Connection Error**
```bash
# Check PostgreSQL is running
docker ps | grep postgres

# Restart database
docker-compose -f docker-compose.db.yml restart

# Check logs
docker-compose -f docker-compose.db.yml logs
```

**2. RPC Connection Issues**
```bash
# Test RPC endpoint
curl -X POST <your-rpc-url> \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","method":"eth_blockNumber","params":[],"id":1}'
```

**3. Binance API Errors**
- Check API key permissions
- Verify IP whitelist
- Check API limits
- Try testnet first

**4. Port Conflicts**
```bash
# Check what's using port 3000
lsof -i :3000

# Use different port
PORT=3001 npm run start:dev
```

## 📈 Performance Optimization

1. **Enable Redis Caching**
```bash
# Install Redis
docker run -d -p 6379:6379 redis:alpine

# Update .env
REDIS_HOST=localhost
REDIS_PORT=6379
```

2. **Use Connection Pooling**
```javascript
// Already configured in Prisma
// Adjust in schema.prisma if needed
```

3. **Enable Monitoring**
```bash
# Prometheus
docker run -d -p 9090:9090 prom/prometheus

# Grafana
docker run -d -p 3000:3000 grafana/grafana
```

## 🔄 Next Steps

### Remaining Implementation:

1. **Frontend Integration** (Phase 6)
   - MetaMask connection UI
   - Multi-chain wallet selector
   - Transaction signing interface
   - Real-time status updates

2. **Testing Suite** (Phase 7)
   - Unit tests
   - Integration tests
   - E2E tests with Cypress
   - Load testing with K6

3. **Additional Features**
   - WebSocket for real-time updates
   - Admin dashboard
   - Analytics & reporting
   - Multi-language support
   - Mobile SDK

## 📞 Support & Resources

- **Architecture Doc**: `/docs/ARCHITECTURE.md`
- **API Documentation**: http://localhost:3000/api-docs
- **Implementation Status**: `/IMPLEMENTATION_STATUS.md`
- **Environment Template**: `/.env.complete`

## 🎯 Quick Commands Reference

```bash
# Start everything
npm run start:all

# Run tests
npm run test

# Check logs
npm run logs

# Reset database
npm run db:reset

# Generate API docs
npm run generate:openapi

# Build for production
npm run build

# Run migrations
npm run prisma:migrate

# Open Prisma Studio
npm run prisma:studio
```

## ✅ Verification Checklist

- [ ] Database is running on port 5433
- [ ] Backend starts without errors
- [ ] Health check returns "healthy"
- [ ] Can fetch price quotes
- [ ] Monitoring metrics are updating
- [ ] API documentation loads
- [ ] All environment variables are set
- [ ] Test API key works

---

**🎉 Congratulations!** Your multi-chain crypto payment system is now ready for development and testing. Remember to thoroughly test with small amounts on testnet before moving to production!
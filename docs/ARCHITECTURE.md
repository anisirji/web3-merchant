# Crypto Merchant Multi-Chain Architecture

## Overview
A comprehensive crypto payment processing system supporting the top 5 blockchain networks with MetaMask integration for customer custody and Binance as the primary liquidity provider.

## Supported Networks
1. **Ethereum** (ETH) - EVM Compatible
2. **BNB Smart Chain** (BSC) - EVM Compatible
3. **Polygon** (MATIC) - EVM Compatible
4. **Avalanche C-Chain** (AVAX) - EVM Compatible
5. **Solana** (SOL) - Non-EVM

## System Architecture

### 1. Customer Flow
```
Customer → MetaMask Wallet → Sign Transaction → Our API → Binance Settlement → Merchant Payout
```

### 2. Core Components

#### Frontend Layer
- React/Next.js application
- MetaMask integration via Web3Modal
- Multi-chain wallet connection
- Real-time price quotes
- Transaction status tracking

#### API Gateway
- NestJS REST API
- JWT authentication
- Rate limiting
- Multi-chain support detection
- Request validation

#### Pricing Service
- Binance spot price feeds
- Real-time order book data
- Price caching (5s TTL)
- Fallback mechanisms
- Slippage calculation

#### Settlement Engine
- Multi-chain transaction monitoring
- Binance spot trading execution
- Inventory management
- Withdrawal orchestration
- Retry logic with exponential backoff

#### Database Layer
- PostgreSQL with Prisma ORM
- Transaction history
- Settlement records
- Price feed logs
- Wallet mappings

### 3. Custody Model

#### Customer Custody (Non-Custodial)
- MetaMask holds customer funds
- Direct signing of transactions
- No private key storage on our servers
- Customer maintains full control

#### Merchant Settlement (Semi-Custodial)
- Temporary holding in Binance accounts
- Automated conversion to stablecoins
- Scheduled withdrawals to merchant wallets
- Configurable thresholds

## Token Support Matrix

| Network | Native Token | Stablecoins | Other Tokens |
|---------|-------------|-------------|--------------|
| Ethereum | ETH | USDC, USDT, DAI | WETH |
| BSC | BNB | USDC, USDT, BUSD | WBNB |
| Polygon | MATIC | USDC, USDT, DAI | WMATIC |
| Avalanche | AVAX | USDC, USDT, DAI | WAVAX |
| Solana | SOL | USDC, USDT | - |

## Security Considerations

### API Security
- API key authentication
- IP whitelisting for Binance API
- Rate limiting per endpoint
- Request signing for sensitive operations

### Wallet Security
- No storage of customer private keys
- Merchant withdrawal wallets in cold storage
- Multi-signature support (optional)
- Hardware wallet integration (future)

### Transaction Security
- On-chain verification
- Multiple confirmation requirements
- Slippage protection
- Maximum transaction limits

## Monitoring & Observability

### Metrics
- Transaction success rate
- Settlement latency
- Price feed availability
- Network health status
- Liquidity levels

### Alerts
- Failed settlements
- Price feed outages
- Network congestion
- Unusual transaction patterns
- Low balance warnings

## Compliance & Risk Management

### KYC/AML
- Optional KYC module
- Transaction monitoring
- Suspicious activity detection
- Regulatory reporting framework

### Risk Controls
- Maximum transaction limits
- Daily volume caps
- Slippage thresholds
- Network fee limits
- Inventory management rules

## Deployment Architecture

### Infrastructure
- Docker containers
- Kubernetes orchestration (production)
- Load balancing
- Auto-scaling
- Multi-region support

### Environment Configuration
- Development: Local + testnet
- Staging: Cloud + testnet
- Production: Cloud + mainnet

## Integration Points

### External Services
1. **Binance API**
   - Spot trading
   - Price feeds
   - Account management
   - Withdrawal processing

2. **RPC Providers**
   - Alchemy (Ethereum, Polygon)
   - QuickNode (BSC, Avalanche)
   - Helius (Solana)

3. **MetaMask**
   - Wallet connection
   - Transaction signing
   - Network switching
   - Balance queries

## Data Flow

### Payment Flow
1. Customer selects products
2. System generates payment mandate
3. Customer connects MetaMask
4. Price quote fetched from Binance
5. Customer signs transaction
6. Transaction broadcast to network
7. Settlement engine monitors confirmation
8. Binance spot trade executed
9. Funds converted to stablecoin
10. Withdrawal to merchant wallet

### State Transitions
```
PENDING → SIGNED → BROADCASTING → CONFIRMING → SETTLING → COMPLETED
                                              ↓
                                           FAILED → RETRY
```

## Scalability Considerations

### Horizontal Scaling
- Stateless API servers
- Read replicas for database
- Distributed caching (Redis)
- Message queue for async operations

### Performance Optimization
- Connection pooling
- Query optimization
- Batch processing
- Lazy loading
- CDN for static assets

## Future Enhancements

### Phase 2 Features
- DEX integration (Uniswap, PancakeSwap)
- Layer 2 support (Arbitrum, Optimism)
- Cross-chain swaps
- Recurring payments
- Subscription management

### Long-term Vision
- Multi-exchange aggregation
- AI-powered fraud detection
- Smart contract automation
- DAO governance model
- Decentralized settlement
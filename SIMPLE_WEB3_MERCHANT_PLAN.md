# 🎯 SIMPLE WEB3 MERCHANT - Implementation Plan

## Overview
A simplified, AP2-compliant token merchant backend - **exactly like watch-merchant but selling crypto tokens instead of watches**.

## Key Philosophy
- ✅ Same structure as watch-merchant
- ✅ Products → Tokens
- ✅ Everything else IDENTICAL
- ✅ 100% AP2 compliant
- ✅ No complex trading/swapping logic

---

## What We're Building

### Products (Tokens)
Instead of selling Rolex, Omega, Patek watches, we sell:
- BNB (Binance Coin)
- USDT (Tether USD)
- BUSD (Binance USD)
- CAKE (PancakeSwap Token)
- XVS (Venus Token)

All on **BNB Chain only**.

---

## Simple 4-Table Database

```prisma
model Token {
  id              String   @id @default(uuid())
  sku             String   @unique
  symbol          String
  name            String
  description     String
  price           Float    // Current USD price
  currency        String   @default("USD")
  image           String
  inStock         Boolean  @default(true)
  minOrder        Float
  maxOrder        Float
  network         String   @default("BNB Chain")
  contractAddress String
  category        String
}

model Cart {
  id        String   @id
  items     Json     // [{sku, quantity, price, total}]
  totals    Json     // {subtotal, itemCount}
  status    String   @default("ACTIVE")
  expiresAt DateTime // 30 min
}

model Mandate {
  id            String   @id
  cartId        String
  cartHash      String   @unique
  walletAddress String
  amount        String
  items         Json
  typedData     Json     // EIP-712 structure
  signature     String?
  status        String   @default("PENDING")
  expiresAt     DateTime // 15 min
}

model Order {
  id              String   @id
  cartId          String
  mandateId       String
  walletAddress   String
  items           Json
  total           Float
  status          String   @default("PENDING")
  transactionHash String?
}
```

---

## 8 Simple API Endpoints

1. `GET /api/v1/tokens` - List all tokens
2. `GET /api/v1/tokens/:id` - Get token details
3. `POST /api/v1/cart` - Create/update cart
4. `GET /api/v1/cart/:id` - Get cart
5. `POST /api/v1/pricing/quote` - Calculate totals
6. `POST /api/v1/cart/:id/create-mandate` - Generate EIP-712
7. `POST /api/v1/cart/:id/verify-payment` - Verify signature
8. `GET /api/v1/orders/:id` - Get order status

---

## Implementation Steps

### Phase 1: Database (30 min)
- [ ] Create new Prisma schema with 4 tables
- [ ] Delete all old complex models
- [ ] Run migration

### Phase 2: Seed Data (30 min)
- [ ] Create 5 token records
- [ ] Add realistic prices
- [ ] Add token images

### Phase 3: Build APIs (2 hours)
- [ ] Tokens endpoints (GET /tokens, GET /tokens/:id)
- [ ] Cart endpoints (POST /cart, GET /cart/:id)
- [ ] Mandate creation (EIP-712 generation)
- [ ] Payment verification (signature check)
- [ ] Orders endpoint

### Phase 4: Testing (1 hour)
- [ ] Test all endpoints
- [ ] Generate OpenAPI spec
- [ ] Test with Termix Dashboard

---

## What Gets Removed

❌ Remove:
- Settlement engine
- Binance integration
- Multi-chain support
- Quote model
- AP2Session model
- Blockchain monitoring
- Payment processing
- Complex pricing logic

✅ Keep:
- Basic NestJS structure
- Prisma
- AP2 mandate generation
- EIP-712 signing
- Simple REST APIs

---

## Success Criteria

1. ✅ 5 tokens visible in Termix
2. ✅ Can add to cart
3. ✅ Cart shows correct totals
4. ✅ Mandate generates EIP-712
5. ✅ MetaMask can sign
6. ✅ Signature verification works
7. ✅ Order created
8. ✅ OpenAPI imports to Termix

---

## Timeline

- Phase 1: 30 min
- Phase 2: 30 min
- Phase 3: 2 hours
- Phase 4: 1 hour

**Total: 4 hours**

---

## Key Insight

From Termix Dashboard perspective:

**Buying a watch** → **Buying crypto**
1. Browse watches → Browse tokens
2. Add Rolex → Add BNB
3. See $13,450 → See $620
4. Sign purchase → Sign purchase
5. Payment verified → Payment verified
6. Order created → Order created

**EXACT SAME EXPERIENCE!**

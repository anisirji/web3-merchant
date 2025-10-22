# 🪙 Web3 Token Merchant - AP2 Compliant Backend

> A simplified, AP2-compliant token merchant backend - **exactly like watch-merchant but selling crypto tokens instead of watches**.

---

## 📚 **Documentation**

### **Start Here**
1. **[AP2_EXACT_SPEC.md](./AP2_EXACT_SPEC.md)** - Complete API specification matching watch-merchant
2. **[WATCH_TO_TOKEN_MAPPING.md](./WATCH_TO_TOKEN_MAPPING.md)** - What changes vs what stays same
3. **[SIMPLE_WEB3_MERCHANT_PLAN.md](./SIMPLE_WEB3_MERCHANT_PLAN.md)** - Implementation timeline

---

## 🎯 **Project Overview**

### **What Is This?**
A backend API for selling crypto tokens (BNB, USDT, BUSD, CAKE, XVS) using the **AP2 (Approval Protocol 2)** standard.

### **Key Features**
- ✅ **100% AP2 Compliant** - Works seamlessly with Termix Dashboard
- ✅ **Same as Watch Merchant** - Exact API structure, just different products
- ✅ **5 BNB Chain Tokens** - Simple, focused token selection
- ✅ **EIP-712 Signatures** - Secure mandate signing via MetaMask
- ✅ **Simple & Clean** - No complex swapping or settlement logic

---

## 🏗️ **Architecture**

```
Termix Dashboard → Web3 Token Backend → PostgreSQL
     (AP2 Client)     (This Repo)         (Database)
```

### **Tech Stack**
- **Backend:** NestJS + TypeScript
- **Database:** PostgreSQL + Prisma ORM
- **Signing:** EIP-712 (ethers.js)
- **Standard:** AP2 Compliant

---

## 📋 **API Endpoints**

### **Products (Tokens)**
- `GET /api/v1/products` - List all tokens
- `GET /api/v1/products/:id` - Get token details
- `GET /api/v1/products/slug/:slug` - Get by slug

### **Cart**
- `POST /api/v1/cart` - Create/update cart
- `GET /api/v1/cart/:id` - Get cart
- `PUT /api/v1/cart/:id/items/:sku` - Update item
- `DELETE /api/v1/cart/:id` - Delete cart

### **AP2 Mandate**
- `POST /api/v1/cart/:id/create-mandate` - Generate EIP-712 typed data
- `POST /api/v1/cart/:id/verify-payment` - Verify signature & create order

### **Orders**
- `GET /api/v1/orders/:id` - Get order status

### **Pricing** (Optional)
- `POST /api/v1/pricing/quote` - Calculate totals with fees

---

## 🪙 **Token Catalog**

| Token | Symbol | SKU | Price | Network |
|-------|--------|-----|-------|---------|
| Binance Coin | BNB | BNB-NATIVE | $620.50 | BNB Chain |
| Tether USD | USDT | USDT-BEP20 | $1.00 | BNB Chain |
| Binance USD | BUSD | BUSD-BEP20 | $1.00 | BNB Chain |
| PancakeSwap | CAKE | CAKE-BEP20 | $2.15 | BNB Chain |
| Venus | XVS | XVS-BEP20 | $7.85 | BNB Chain |

---

## 🔄 **User Flow**

```
1. User browses tokens in Termix Dashboard
2. User adds "1.5 BNB" to cart
3. Cart shows: 1.5 BNB × $620.50 = $930.75
4. User connects wallet (MetaMask)
5. Backend generates EIP-712 mandate
6. User signs mandate in MetaMask (no gas, just signature)
7. Termix sends signature to backend
8. Backend verifies signature
9. Backend creates order
10. Order status: PENDING → CONFIRMED
```

---

## 📊 **Database Schema**

### **4 Simple Tables**

1. **Token** - Product catalog (5 tokens)
2. **Cart** - Shopping cart (30 min expiry)
3. **Mandate** - AP2 mandate with EIP-712 data (15 min expiry)
4. **Order** - Confirmed orders after payment

See [AP2_EXACT_SPEC.md](./AP2_EXACT_SPEC.md#database-schema) for full schema.

---

## 🚀 **Quick Start**

### **Prerequisites**
- Node.js 18+
- PostgreSQL 14+
- Termix Dashboard (for testing)

### **Installation**

```bash
# Clone repo
git clone https://github.com/anisirji/web3-merchant.git
cd web3-merchant

# Install backend dependencies
cd backend
npm install

# Setup database
cp .env.example .env
# Edit .env with your DATABASE_URL

# Run migrations
npx prisma migrate dev

# Seed token data
npx prisma db seed

# Start backend
npm run start:dev
```

Backend runs on `http://localhost:3001`

### **Environment Variables**

```env
# Database
DATABASE_URL="postgresql://user:pass@localhost:5432/web3_merchant"

# Merchant Config
MERCHANT_NAME="Web3 Token Merchant"
MERCHANT_ID="web3-merchant"
MERCHANT_CONTRACT_ADDRESS="0x..." # Your wallet address

# Server
PORT=3001
NODE_ENV=development
```

---

## 🧪 **Testing**

### **Test with cURL**

```bash
# List tokens
curl http://localhost:3001/api/v1/products

# Create cart
curl -X POST http://localhost:3001/api/v1/cart \
  -H "Content-Type: application/json" \
  -d '{"items":[{"sku":"BNB-NATIVE","quantity":1.5}]}'

# Create mandate
curl -X POST http://localhost:3001/api/v1/cart/CART_ID/create-mandate \
  -H "Content-Type: application/json" \
  -d '{"walletAddress":"0x...","network":"BNB"}'
```

### **Test with Termix Dashboard**

1. Start backend: `npm run start:dev`
2. Open Termix Dashboard
3. Go to **AP2 Merchants** section
4. Click **Add Merchant**
5. Import OpenAPI: `http://localhost:3001/docs/openapi.yaml`
6. Test full flow!

---

## 📖 **Key Differences from Watch Merchant**

| Aspect | Watch Merchant | Web3 Token Merchant |
|--------|----------------|---------------------|
| **Products** | Physical watches | Crypto tokens |
| **SKU Format** | ROL-SUB-116610LN | BNB-NATIVE |
| **Brand** | Rolex, Omega | Native, Stablecoin, DeFi |
| **Quantity** | Integers only | Decimals allowed (1.5 BNB) |
| **Specs** | Case size, movement | Network, contract address |
| **Stock** | Limited (5 units) | High (1000 units) |
| **Weight** | 155g | 0 (not applicable) |

**Everything else:** IDENTICAL! ✅

---

## ✅ **AP2 Compliance Checklist**

- [x] Response format: `{success, data, meta}`
- [x] Error format: `{success: false, error: {...}}`
- [x] EIP-712 TypedData structure
- [x] PurchaseMandate with 7 fields
- [x] Mandate expiry: 15 minutes
- [x] Cart expiry: 30 minutes
- [x] Signature verification
- [x] Order creation after payment
- [x] OpenAPI specification

---

## 🛠️ **Development**

### **Project Structure**

```
backend/
├── src/
│   ├── modules/
│   │   ├── tokens/      # Token catalog (products)
│   │   ├── cart/        # Cart management
│   │   ├── mandates/    # AP2 mandate creation
│   │   ├── payments/    # Signature verification
│   │   └── orders/      # Order tracking
│   ├── prisma/
│   │   └── schema.prisma
│   └── main.ts
└── package.json
```

### **Available Scripts**

```bash
npm run start:dev    # Start development server
npm run build        # Build for production
npm run start:prod   # Start production server
npm run prisma:seed  # Seed database with tokens
npm run test         # Run tests
```

---

## 📝 **Implementation Status**

### **Current State**
This repo contains the **complex version** with:
- ❌ Settlement engine
- ❌ Binance integration
- ❌ Multi-chain support
- ❌ Complex pricing
- ❌ Too many database models

### **Next Step: Simplification**
Follow [SIMPLE_WEB3_MERCHANT_PLAN.md](./SIMPLE_WEB3_MERCHANT_PLAN.md) to:
1. Clean up database (4 tables only)
2. Remove complex services
3. Build 8 simple endpoints
4. Match watch-merchant exactly

**Timeline:** ~4 hours

---

## 🤝 **Integration with Termix**

### **Merchant Configuration in Termix**

```json
{
  "merchantId": "web3-merchant",
  "name": "Web3 Token Merchant",
  "baseUrl": "http://localhost:3001/api/v1",
  "openapiUrl": "http://localhost:3001/docs/openapi.yaml",
  "network": "BNB",
  "chainId": 56,
  "enabled": true
}
```

### **User Experience**

From Termix user's perspective:
1. Browse tokens (like browsing watches)
2. Add to cart (like adding Rolex)
3. Sign mandate (like signing purchase)
4. Payment verified (like order confirmed)

**EXACT SAME FLOW!**

---

## 📚 **Resources**

- [AP2 Protocol Spec](../AP2/)
- [Watch Merchant Reference](../watch-merchant-api/)
- [Termix Dashboard](../termix-dashboard/)
- [EIP-712 Standard](https://eips.ethereum.org/EIPS/eip-712)

---

## 🐛 **Troubleshooting**

### **Common Issues**

**Issue:** TypeScript compilation errors
**Fix:** Run `npx prisma generate` after schema changes

**Issue:** Database connection failed
**Fix:** Check `DATABASE_URL` in `.env`

**Issue:** Termix can't import OpenAPI
**Fix:** Ensure backend is running on correct port

**Issue:** Signature verification fails
**Fix:** Check `chainId` matches network (56 for BNB)

---

## 📄 **License**

MIT

---

## 🙏 **Acknowledgments**

- Built on AP2 (Approval Protocol 2) standard
- Follows watch-merchant API structure
- Integrated with Termix Dashboard

---

**Ready to sell crypto tokens the AP2 way!** 🚀
# web3-merchant

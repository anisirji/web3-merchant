# 🔄 WATCH MERCHANT → WEB3 TOKEN MERCHANT MAPPING

## Quick Reference: What Changes vs What Stays Same

---

## ✅ **STAYS EXACTLY THE SAME**

### API Structure
- ✅ All endpoint paths: `/api/v1/products`, `/api/v1/cart`, etc.
- ✅ Response format: `{success, data, meta}`
- ✅ Error format: `{success: false, error: {code, message}}`
- ✅ HTTP methods: GET, POST, PUT, DELETE
- ✅ Status codes: 200, 201, 400, 404, 500

### AP2 Mandate Structure
- ✅ EIP-712 TypedData format
- ✅ Domain fields: `name`, `version`, `chainId`, `verifyingContract`
- ✅ PurchaseMandate type with 7 fields
- ✅ Message structure
- ✅ 15-minute expiry
- ✅ Signature verification flow

### Cart Flow
- ✅ POST /cart - create/update
- ✅ GET /cart/:id - retrieve
- ✅ PUT /cart/:id/items/:sku - update item
- ✅ DELETE /cart/:id - delete
- ✅ 30-minute cart expiry

---

## 🔄 **WHAT CHANGES** (Terminology Only)

| Watch Merchant | Web3 Token Merchant | Note |
|----------------|---------------------|------|
| **Products** | **Tokens** | API still calls them "products" |
| Rolex Submariner | Binance Coin (BNB) | Physical → Digital |
| Watch SKU: "ROL-SUB-116610LN" | Token SKU: "BNB-NATIVE" | Same format |
| Brand: "Rolex" | Brand: "Native" | Becomes category |
| Price: $13,450 | Price: $620.50 | USD price |
| Stock: 5 units | Stock: 1000 units | Always high for crypto |
| Weight: 155g | Weight: 0 | Not applicable |
| Case size: "41mm" | Network: "BNB Chain" | Different specs |
| Warranty: "5 years" | Token type: "Native" | Different specs |

---

## 📊 **DETAILED MAPPING**

### **Product → Token Fields**

```javascript
// Watch Product
{
  "id": "watch-001",
  "sku": "ROL-SUB-116610LN",
  "name": "Submariner Date",
  "slug": "rolex-submariner-date",
  "brand": "Rolex",
  "price": 13450,
  "currency": "USD",
  "images": ["https://...watch-image.jpg"],
  "description": "Legendary dive watch...",
  "shortDescription": "Iconic dive watch...",
  "stock": 5,
  "categories": ["Luxury", "Dive", "Automatic"],
  "specs": {
    "caseSize": "41mm",
    "caseMaterial": "Oystersteel",
    "movement": "Automatic",
    "waterResistance": "300m"
  },
  "rating": 4.9,
  "reviewCount": 247,
  "tags": ["bestseller", "iconic"],
  "weight": 155
}

// Token Product (SAME STRUCTURE!)
{
  "id": "token-001",
  "sku": "BNB-NATIVE",
  "name": "Binance Coin",
  "slug": "binance-coin",
  "brand": "Native",                    // ← Category instead of brand
  "price": 620.50,
  "currency": "USD",
  "images": ["https://...bnb-logo.png"],  // ← Crypto logo
  "description": "Native token of BNB Chain...",
  "shortDescription": "BNB Chain native token...",
  "stock": 1000,                        // ← Always high
  "categories": ["Native", "Layer1", "Gas"],  // ← Crypto categories
  "specs": {                            // ← Different specs
    "network": "BNB Chain",
    "contractAddress": "0x000...",
    "decimals": "18",
    "tokenType": "Native"
  },
  "rating": 4.8,
  "reviewCount": 1523,
  "tags": ["popular", "native"],
  "weight": 0                           // ← Not applicable
}
```

**KEY INSIGHT:** Structure is IDENTICAL, only values change!

---

### **Cart Item Mapping**

```javascript
// Watch in Cart
{
  "sku": "ROL-SUB-116610LN",
  "name": "Submariner Date",
  "quantity": 1,          // Integer
  "price": 13450,
  "image": "https://...watch.jpg",
  "total": 13450
}

// Token in Cart
{
  "sku": "BNB-NATIVE",
  "name": "Binance Coin",
  "quantity": 1.5,        // ← Can be decimal!
  "price": 620.50,
  "image": "https://...bnb.png",
  "total": 930.75
}
```

**Only difference:** Tokens can have decimal quantities (1.5 BNB)

---

### **Mandate Message Mapping**

```javascript
// Watch Merchant Mandate
{
  "cartId": "cart_abc123",
  "merchantId": "watch-merchant",
  "amount": "13450000000000000000000",  // $13,450 in wei
  "currency": "USD",
  "items": "[{\"sku\":\"ROL-SUB-116610LN\",\"qty\":1}]",
  "timestamp": 1729609200,
  "expiresAt": 1729610100
}

// Token Merchant Mandate (EXACT SAME!)
{
  "cartId": "cart_abc123",
  "merchantId": "web3-merchant",        // ← Different ID
  "amount": "847480000000000000000",    // $847.48 in wei
  "currency": "USD",
  "items": "[{\"sku\":\"BNB-NATIVE\",\"qty\":1.5}]",  // ← Token SKU
  "timestamp": 1729609200,
  "expiresAt": 1729610100
}
```

**Only differences:** merchantId and item SKUs

---

## 🎯 **CONFIGURATION CHANGES**

### Environment Variables

```bash
# Watch Merchant
MERCHANT_NAME="Watch Merchant"
MERCHANT_ID="watch-merchant"
MERCHANT_CONTRACT_ADDRESS="0x..."
PORT=3002

# Token Merchant (CHANGE THESE)
MERCHANT_NAME="Web3 Token Merchant"  # ← Change
MERCHANT_ID="web3-merchant"          # ← Change
MERCHANT_CONTRACT_ADDRESS="0x..."    # ← Your address
PORT=3001                             # ← Different port
```

---

## 📋 **5-TOKEN CATALOG**

| # | Watch Merchant | → | Web3 Token Merchant |
|---|----------------|---|---------------------|
| 1 | Rolex Submariner ($13,450) | → | BNB (sku: BNB-NATIVE, $620.50) |
| 2 | Omega Seamaster ($6,200) | → | USDT (sku: USDT-BEP20, $1.00) |
| 3 | Seiko Prospex ($525) | → | BUSD (sku: BUSD-BEP20, $1.00) |
| 4 | Patek Philippe ($28,500) | → | CAKE (sku: CAKE-BEP20, $2.15) |
| 5 | TAG Heuer ($4,100) | → | XVS (sku: XVS-BEP20, $7.85) |

---

## 🔧 **CODE CHANGES NEEDED**

### Minimal Changes Required:

1. **Product Seed Data**
   - Replace watch data with token data
   - Keep same JSON structure

2. **Environment Variables**
   - Change `MERCHANT_NAME` and `MERCHANT_ID`
   - Set `MERCHANT_CONTRACT_ADDRESS`

3. **OpenAPI Spec**
   - Change title: "Watch Merchant" → "Web3 Token Merchant"
   - Update descriptions to mention tokens
   - Keep all endpoints and schemas

4. **Response Data**
   - Return token data instead of watch data
   - Keep exact same response structure

**That's it! No API changes needed!**

---

## ✅ **VALIDATION CHECKLIST**

### Before Launch
- [ ] All endpoints return `{success, data}` format
- [ ] Products endpoint returns tokens in watch format
- [ ] Cart accepts decimal quantities (1.5 BNB)
- [ ] Mandate uses `merchantId: "web3-merchant"`
- [ ] EIP-712 domain.name = "Web3 Token Merchant"
- [ ] Items in mandate use `qty` not `quantity`
- [ ] Cart expiry = 30 minutes
- [ ] Mandate expiry = 15 minutes
- [ ] Signature verification works
- [ ] Order creation after payment

### Testing with Termix
- [ ] Import OpenAPI spec successfully
- [ ] Browse tokens (products)
- [ ] Add token to cart
- [ ] Create mandate
- [ ] Sign in MetaMask
- [ ] Verify payment
- [ ] View order

---

## 🎨 **VISUAL COMPARISON**

```
TERMIX DASHBOARD VIEW:
┌────────────────────────────────────┐
│  Watch Merchant                    │  │  Web3 Token Merchant              │
├────────────────────────────────────┤  ├────────────────────────────────────┤
│  🕰️  Rolex Submariner              │  │  🪙  Binance Coin (BNB)            │
│     $13,450                        │  │     $620.50                        │
│     [Add to Cart]                  │  │     [Add to Cart]                  │
│                                    │  │                                    │
│  🕰️  Omega Seamaster               │  │  🪙  Tether USD (USDT)             │
│     $6,200                         │  │     $1.00                          │
│     [Add to Cart]                  │  │     [Add to Cart]                  │
└────────────────────────────────────┘  └────────────────────────────────────┘

EXACT SAME USER EXPERIENCE!
```

---

## 🚀 **MIGRATION STEPS**

1. **Copy watch-merchant structure** ✅
2. **Replace product data with tokens** ✅
3. **Update 3 env variables** ✅
4. **Test all endpoints** ✅
5. **Deploy & import to Termix** ✅

**Total time: ~30 minutes of actual changes!**

---

**The key insight: We're just changing the product catalog. The entire AP2 infrastructure stays identical!** 🎯

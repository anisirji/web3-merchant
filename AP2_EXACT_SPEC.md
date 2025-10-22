# 🎯 WEB3 TOKEN MERCHANT - EXACT AP2 SPECIFICATION
## **100% Compatible with Watch Merchant AP2 Implementation**

---

## 📋 CRITICAL: Must Match Watch Merchant Exactly

### **Response Format** (EXACT)
```typescript
// Success Response
{
  "success": true,
  "data": { ... },
  "meta": { ... }  // Optional
}

// Error Response
{
  "success": false,
  "error": {
    "code": "ERROR_CODE",
    "message": "Human-readable message",
    "details": { ... }  // Optional
  }
}
```

---

## 🔗 **REQUIRED AP2 ENDPOINTS** (Exact Match)

### **1. Products → Tokens**
```
GET /api/v1/products
GET /api/v1/products/:id
GET /api/v1/products/slug/:slug
```

**Note:** We call them "products" in the API (for AP2 compatibility) but they're tokens.

#### Request: `GET /api/v1/products`
Query params (all optional):
- `search`: string
- `brand`: string | string[] (becomes `category` for tokens: "Native", "Stablecoin", "DeFi")
- `category`: string | string[] (token use cases)
- `priceMin`: number
- `priceMax`: number
- `minRating`: number (0-5)
- `tags`: string | string[]
- `inStock`: boolean
- `sort`: "price_asc" | "price_desc" | "rating" | "newest"
- `page`: number (default: 1)
- `limit`: number (default: 20, max: 100)

#### Response Format:
```json
{
  "success": true,
  "data": [
    {
      "id": "token-001",
      "sku": "BNB-NATIVE",
      "name": "Binance Coin",
      "slug": "binance-coin",
      "brand": "Native",                    // Token category
      "price": 620.50,
      "currency": "USD",
      "images": [
        "https://cryptologos.cc/logos/bnb-bnb-logo.png"
      ],
      "description": "Native token of BNB Chain. Used for gas fees and governance.",
      "shortDescription": "BNB Chain native token for gas and governance",
      "stock": 1000,                         // Always high number
      "categories": ["Native", "Layer1", "Gas"],
      "specs": {
        "network": "BNB Chain",
        "contractAddress": "0x0000000000000000000000000000000000000000",
        "decimals": "18",
        "tokenType": "Native",
        "marketCap": "$95B",
        "circulatingSupply": "153M BNB"
      },
      "rating": 4.8,
      "reviewCount": 1523,
      "tags": ["popular", "native", "gas-token"],
      "weight": 0,                           // Not applicable for crypto
      "createdAt": "2024-01-15T08:00:00Z",
      "updatedAt": "2025-01-05T10:30:00Z"
    }
  ],
  "meta": {
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 5,
      "totalPages": 1
    }
  }
}
```

---

### **2. Cart Management** (EXACT)

#### `POST /api/v1/cart`
```json
// Request
{
  "cartId": "cart_abc123",  // Optional - for updating existing
  "items": [
    {
      "sku": "BNB-NATIVE",
      "quantity": 1.5         // Can be decimal for tokens
    }
  ]
}

// Response (201 Created or 200 OK)
{
  "success": true,
  "data": {
    "cartId": "cart_abc123",
    "items": [
      {
        "sku": "BNB-NATIVE",
        "name": "Binance Coin",
        "quantity": 1.5,
        "price": 620.50,
        "image": "https://...",
        "total": 930.75
      }
    ],
    "totals": {
      "subtotal": 930.75,
      "itemCount": 1           // Number of different tokens, not quantity
    },
    "createdAt": "2025-10-22T14:00:00Z",
    "expiresAt": "2025-10-22T14:30:00Z"
  }
}
```

#### `GET /api/v1/cart/:cartId`
```json
// Response (200 OK)
{
  "success": true,
  "data": {
    "cartId": "cart_abc123",
    "items": [ ... ],
    "totals": {
      "subtotal": 930.75,
      "itemCount": 1
    }
  }
}

// Error (404 Not Found)
{
  "success": false,
  "error": {
    "code": "CART_NOT_FOUND",
    "message": "Cart not found or expired"
  }
}
```

#### `PUT /api/v1/cart/:cartId/items/:sku`
```json
// Request
{
  "quantity": 2.5  // Set to 0 to remove
}

// Response (200 OK)
{
  "success": true,
  "data": {
    "cartId": "cart_abc123",
    "items": [ ... ],
    "totals": { ... }
  }
}
```

#### `DELETE /api/v1/cart/:cartId`
```json
// Response (200 OK)
{
  "success": true,
  "data": {
    "message": "Cart deleted successfully"
  }
}
```

---

### **3. Pricing Quote** (EXACT)

#### `POST /api/v1/pricing/quote`
```json
// Request
{
  "items": [
    {
      "sku": "BNB-NATIVE",
      "quantity": 1.5
    }
  ],
  "couponCode": "CRYPTO10",          // Optional
  "shippingDestination": {           // Optional (not used for crypto, but keep for compatibility)
    "country": "US",
    "postalCode": "10001"
  }
}

// Response (200 OK)
{
  "success": true,
  "data": {
    "subtotal": 930.75,
    "fees": {
      "serviceFee": 9.31,            // 1% service fee
      "networkFee": 0.50,             // Estimated gas fee
      "slippageTolerance": "0.5%"     // For price volatility
    },
    "discount": 93.08,                // From coupon
    "total": 847.48,
    "currency": "USD",
    "breakdown": [
      {
        "sku": "BNB-NATIVE",
        "name": "Binance Coin",
        "quantity": 1.5,
        "unitPrice": 620.50,
        "subtotal": 930.75
      }
    ]
  }
}
```

---

### **4. Create Mandate** (EXACT - CRITICAL!)

#### `POST /api/v1/cart/:cartId/create-mandate`
```json
// Request
{
  "walletAddress": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb",
  "network": "BNB"                    // "sepolia" or "BNB" (like watch-merchant)
}

// Response (200 OK)
{
  "success": true,
  "data": {
    "cartHash": "0xabcdef1234567890abcdef1234567890abcdef1234567890abcdef123456",
    "amount": "847.48",
    "merchantAddress": "0xMERCHANT_WALLET_ADDRESS_HERE",
    "items": [
      {
        "sku": "BNB-NATIVE",
        "qty": 1.5                    // Note: "qty" not "quantity" (watch-merchant format)
      }
    ],
    "typedData": {
      "domain": {
        "name": "Web3 Token Merchant",           // Change from "Watch Merchant"
        "version": "1",
        "chainId": 56,                            // 56 for BNB, 11155111 for Sepolia
        "verifyingContract": "0xMERCHANT_CONTRACT_ADDRESS"
      },
      "types": {
        "PurchaseMandate": [
          { "name": "cartId", "type": "string" },
          { "name": "merchantId", "type": "string" },
          { "name": "amount", "type": "uint256" },
          { "name": "currency", "type": "string" },
          { "name": "items", "type": "string" },
          { "name": "timestamp", "type": "uint256" },
          { "name": "expiresAt", "type": "uint256" }
        ]
      },
      "primaryType": "PurchaseMandate",
      "message": {
        "cartId": "cart_abc123",
        "merchantId": "web3-merchant",           // Change from "watch-merchant"
        "amount": "847480000000000000000",       // Total in wei (amount * 1e18)
        "currency": "USD",
        "items": "[{\"sku\":\"BNB-NATIVE\",\"qty\":1.5}]",  // JSON string
        "timestamp": 1729609200,                  // Unix timestamp (seconds)
        "expiresAt": 1729610100                   // timestamp + 900 (15 min)
      }
    },
    "expiresAt": "2025-10-22T14:15:00Z"          // ISO 8601 format
  }
}
```

**CRITICAL POINTS:**
1. `cartHash` = First 64 chars of hex-encoded JSON.stringify(message)
2. `amount` in wei = total * 1e18
3. `items` = JSON string (not object!)
4. `qty` not `quantity` in items array
5. Timestamps in seconds (not milliseconds)
6. Expiry = 15 minutes (900 seconds)

---

### **5. Verify Payment** (EXACT)

#### `POST /api/v1/cart/:cartId/verify-payment`
```json
// Request
{
  "signature": "0x8f3e2b1a9c7d6e5f4a3b2c1d0e9f8a7b...",  // From MetaMask
  "mandateHash": "0xabcdef1234567890..."               // From create-mandate
}

// Response (200 OK)
{
  "success": true,
  "data": {
    "success": true,                                    // Redundant but keep for compatibility
    "orderId": "order_1729609200_abc123",
    "transactionHash": "0x123abc456def...",             // Mock for now
    "message": "Payment verified and order created successfully"
  }
}

// Error (404 Not Found)
{
  "success": false,
  "error": {
    "code": "CART_NOT_FOUND",
    "message": "Cart not found or expired"
  }
}

// Error (400 Bad Request)
{
  "success": false,
  "error": {
    "code": "MISSING_PARAMS",
    "message": "Signature and mandateHash are required"
  }
}
```

---

### **6. Orders** (NEW - Add to match AP2)

#### `GET /api/v1/orders/:orderId`
```json
// Response (200 OK)
{
  "success": true,
  "data": {
    "orderId": "order_1729609200_abc123",
    "status": "PENDING",                 // PENDING | CONFIRMED | FAILED
    "items": [
      {
        "sku": "BNB-NATIVE",
        "name": "Binance Coin",
        "quantity": 1.5,
        "price": 620.50,
        "total": 930.75
      }
    ],
    "total": 847.48,
    "currency": "USD",
    "walletAddress": "0x742d35...",
    "transactionHash": null,              // Filled when processed
    "createdAt": "2025-10-22T14:00:00Z",
    "updatedAt": "2025-10-22T14:00:00Z"
  }
}
```

---

## 🗄️ **DATABASE SCHEMA** (Aligned with Watch Merchant)

```prisma
// Token = Product
model Token {
  id               String   @id @default(uuid())
  sku              String   @unique              // "BNB-NATIVE"
  name             String                        // "Binance Coin"
  slug             String   @unique              // "binance-coin"
  brand            String                        // "Native" (category)
  price            Float                         // 620.50
  currency         String   @default("USD")
  images           Json                          // ["https://..."]
  description      String   @db.Text
  shortDescription String
  stock            Int      @default(1000)       // Always high
  categories       Json                          // ["Native", "Layer1"]
  specs            Json                          // {network, contractAddress, etc}
  rating           Float    @default(0)
  reviewCount      Int      @default(0)
  tags             Json                          // ["popular", "native"]
  weight           Int      @default(0)          // Not used
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt

  @@index([sku])
  @@index([slug])
  @@index([brand])
}

// Cart (Exact same as Watch Merchant)
model Cart {
  id        String   @id @default(uuid())      // "cart_abc123"
  items     Json                                // [{sku, name, quantity, price, image, total}]
  totals    Json                                // {subtotal, itemCount}
  createdAt DateTime @default(now())
  expiresAt DateTime                            // created + 30 min

  @@index([expiresAt])
}

// Mandate (Store for verification)
model Mandate {
  id            String   @id @default(uuid())
  cartId        String
  cartHash      String   @unique
  walletAddress String
  network       String                          // "BNB" or "sepolia"
  amount        String                          // "847.48"
  items         Json                            // [{sku, qty}]
  typedData     Json                            // Full EIP-712 structure
  signature     String?                         // User's signature
  status        String   @default("PENDING")    // PENDING | VERIFIED | EXPIRED
  createdAt     DateTime @default(now())
  expiresAt     DateTime                        // created + 15 min

  @@index([cartHash])
  @@index([walletAddress])
  @@index([status])
}

// Order (After payment verification)
model Order {
  id              String   @id                  // "order_1729609200_abc123"
  cartId          String?
  mandateId       String
  walletAddress   String
  items           Json                          // [{sku, name, quantity, price, total}]
  total           Float
  currency        String   @default("USD")
  status          String   @default("PENDING")  // PENDING | CONFIRMED | FAILED
  transactionHash String?                       // Payment tx hash
  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  @@index([walletAddress])
  @@index([status])
}
```

---

## 🎨 **TOKEN DATA STRUCTURE** (Exact Product Format)

```json
{
  "id": "token-001",
  "sku": "BNB-NATIVE",
  "name": "Binance Coin",
  "slug": "binance-coin",
  "brand": "Native",
  "price": 620.50,
  "currency": "USD",
  "images": [
    "https://cryptologos.cc/logos/bnb-bnb-logo.png"
  ],
  "description": "Native token of BNB Chain. Used for gas fees, staking, and governance. BNB is the backbone of the entire BNB ecosystem.",
  "shortDescription": "BNB Chain native token for gas and governance",
  "stock": 1000,
  "categories": ["Native", "Layer1", "Gas"],
  "specs": {
    "network": "BNB Chain",
    "contractAddress": "0x0000000000000000000000000000000000000000",
    "decimals": "18",
    "tokenType": "Native",
    "marketCap": "$95B",
    "circulatingSupply": "153M BNB",
    "maxSupply": "200M BNB"
  },
  "rating": 4.8,
  "reviewCount": 1523,
  "tags": ["popular", "native", "gas-token"],
  "weight": 0,
  "createdAt": "2024-01-15T08:00:00Z",
  "updatedAt": "2025-01-22T10:30:00Z"
}
```

---

## ✅ **VALIDATION CHECKLIST**

### API Compatibility
- [ ] Response format: `{success, data, meta}` or `{success, error}`
- [ ] Endpoints match: `/api/v1/products`, `/api/v1/cart`, etc.
- [ ] Query params match watch-merchant
- [ ] Error codes match: `CART_NOT_FOUND`, `PRODUCT_NOT_FOUND`, etc.

### Mandate (EIP-712)
- [ ] Domain has: `name`, `version`, `chainId`, `verifyingContract`
- [ ] Types.PurchaseMandate has exact 7 fields
- [ ] Message has: `cartId`, `merchantId`, `amount` (wei), `currency`, `items` (JSON string), `timestamp`, `expiresAt`
- [ ] cartHash = hex(JSON.stringify(message)).slice(0,64)
- [ ] Expiry = 15 minutes

### Data Format
- [ ] Tokens use Product schema
- [ ] Cart items have: `sku`, `name`, `quantity`, `price`, `image`, `total`
- [ ] Mandate items use: `qty` not `quantity`
- [ ] Timestamps: seconds for EIP-712, ISO8601 for JSON

---

## 🚀 **IMPLEMENTATION PRIORITY**

1. ✅ Token catalog (products)
2. ✅ Cart CRUD
3. ✅ Mandate creation (EXACT EIP-712)
4. ✅ Signature verification
5. ✅ Order creation
6. ✅ Pricing quote (optional but recommended)

---

**This spec ensures 100% compatibility with Termix Dashboard's AP2 implementation!**

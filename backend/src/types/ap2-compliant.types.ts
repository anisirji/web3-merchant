// AP2-compliant type definitions based on canonical AP2 spec

export interface AP2IntentMandate {
  id: string;
  type: 'INTENT';
  sessionId: string;
  merchantId: string;
  natural_language_description: string;
  intent: {
    action: 'BUY' | 'SELL' | 'SWAP';
    source_asset?: string;
    target_asset?: string;
    amount?: string;
    max_slippage?: number;
  };
  hash: string;
  expiresAt: string;
  createdAt: string;
}

export interface CartItem {
  id: string;
  product_id: string;
  name: string;
  quantity: number;
  unit_price: string;
  total_price: string;
  metadata?: Record<string, any>;
}

export interface AP2CartMandate {
  id: string;
  type: 'CART';
  sessionId: string;
  merchantId: string;
  natural_language_description: string;
  cart_contents: {
    items: CartItem[];
    subtotal: string;
    fees: {
      service_fee: string;
      network_fee: string;
      slippage_tolerance: string;
    };
    total: string;
    currency: string;
  };
  quote_id: string;
  expires_at: string;
  hash: string;
  createdAt: string;
}

export interface PaymentMethod {
  type: 'WALLET' | 'CARD' | 'BANK';
  wallet_address?: string;
  network?: string;
}

export interface AP2PaymentMandate {
  id: string;
  type: 'PAYMENT';
  sessionId: string;
  merchantId: string;
  natural_language_description: string;
  payment_details: {
    cart_id: string;
    amount: string;
    currency: string;
    payment_method: PaymentMethod;
    recipient_address?: string;
  };
  authorization: {
    signature?: string;
    signed_by: string;
    signed_at?: string;
  };
  hash: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'EXPIRED';
  expiresAt: string;
  createdAt: string;
}

export interface AP2SessionState {
  session_id: string;
  merchant_id: string;
  status: string;
  mandates: {
    intent?: AP2IntentMandate;
    cart?: AP2CartMandate;
    payment?: AP2PaymentMandate;
  };
  events: Array<{
    type: string;
    timestamp: string;
    data: Record<string, any>;
  }>;
  created_at: string;
  updated_at: string;
}

// Helper to create natural language descriptions
export function generateNaturalLanguageDescription(
  type: 'INTENT' | 'CART' | 'PAYMENT',
  data: any
): string {
  switch (type) {
    case 'INTENT':
      return `User intends to ${data.action.toLowerCase()} ${data.amount} ${data.symbol}`;

    case 'CART':
      return `Quote for ${data.side.toLowerCase()}ing ${data.amount} ${data.symbol} at ${data.price} with ${data.feeBps / 100}% fee`;

    case 'PAYMENT':
      return `Payment authorization for ${data.totalAmount} to ${data.side.toLowerCase()} ${data.amount} ${data.symbol}`;

    default:
      return 'Transaction mandate';
  }
}
export enum MandateType {
  INTENT = 'INTENT',
  CART = 'CART',
  PAYMENT = 'PAYMENT',
}

export enum MandateStatus {
  PENDING = 'PENDING',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
  EXPIRED = 'EXPIRED',
}

export enum OrderStatus {
  PENDING = 'PENDING',
  CONFIRMING = 'CONFIRMING',
  CONFIRMED = 'CONFIRMED',
  FAILED = 'FAILED',
}

export enum SessionStatus {
  INITIALIZED = 'INITIALIZED',
  QUOTE_CREATED = 'QUOTE_CREATED',
  QUOTE_EXPIRED = 'QUOTE_EXPIRED',
  CART_CREATED = 'CART_CREATED',
  CHECKOUT_INITIATED = 'CHECKOUT_INITIATED',
  PAYMENT_APPROVED = 'PAYMENT_APPROVED',
  PAYMENT_EXECUTED = 'PAYMENT_EXECUTED',
  SETTLEMENT_PENDING = 'SETTLEMENT_PENDING',
  SETTLEMENT_CONFIRMED = 'SETTLEMENT_CONFIRMED',
  FAILED = 'FAILED',
}

export interface IntentMandate {
  id: string;
  type: MandateType.INTENT;
  sessionId: string;
  merchantId: string;
  payload: {
    action: 'BUY' | 'SELL';
    symbol: string;
    estimatedAmount: string;
    network: string;
  };
  hash: string;
  expiresAt: string;
  createdAt: string;
}

export interface CartMandate {
  id: string;
  type: MandateType.CART;
  sessionId: string;
  merchantId: string;
  payload: {
    quoteId: string;
    symbol: string;
    side: 'BUY' | 'SELL';
    amount: string;
    price: string;
    feeBps: number;
    slippage: number;
    network: string;
  };
  hash: string;
  expiresAt: string;
  createdAt: string;
}

export interface PaymentMandate {
  id: string;
  type: MandateType.PAYMENT;
  sessionId: string;
  merchantId: string;
  cartId: string;
  walletAddress: string;
  payload: {
    cartId: string;
    amount: string;
    symbol: string;
    price: string;
    totalAmount: string;
    network: string;
  };
  signature: string;
  hash: string;
  status: MandateStatus;
  expiresAt: string;
  createdAt: string;
}

export interface AP2SessionSnapshot {
  sessionId: string;
  merchantId: string;
  mandates: {
    intent?: IntentMandate;
    cart?: CartMandate;
    payment?: PaymentMandate;
  };
  status: SessionStatus;
  timeline: Array<{
    status: SessionStatus;
    timestamp: string;
    data?: any;
  }>;
  order?: {
    id: string;
    status: OrderStatus;
    txHash?: string;
    settledAt?: string;
  };
  createdAt: string;
  updatedAt: string;
}
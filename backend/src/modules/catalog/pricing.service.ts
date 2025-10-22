import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

interface PriceQuote {
  symbol: string;
  price: string;
  bid: string;
  ask: string;
  spread: number;
  timestamp: number;
}

@Injectable()
export class PricingService {
  private priceCache = new Map<string, PriceQuote>();
  private readonly mockPrices = {
    'MATIC/USDT': { price: '0.85', spread: 0.002 },
    'MATIC/USDC': { price: '0.85', spread: 0.002 },
    'ETH/USDT': { price: '2450.00', spread: 0.001 },
    'ETH/USDC': { price: '2450.00', spread: 0.001 },
  };

  constructor(private readonly configService: ConfigService) {
    // Update prices periodically
    setInterval(() => this.updatePrices(), 5000);
    this.updatePrices();
  }

  private updatePrices() {
    // In production, this would fetch from real price feeds
    // For MVP, we'll use mock prices with slight variations
    Object.entries(this.mockPrices).forEach(([pair, config]) => {
      const basePrice = parseFloat(config.price);
      const variation = (Math.random() - 0.5) * 0.01; // ±0.5% variation
      const price = (basePrice * (1 + variation)).toFixed(pair.includes('ETH') ? 2 : 4);
      const spread = config.spread;

      const priceQuote: PriceQuote = {
        symbol: pair,
        price,
        bid: (parseFloat(price) * (1 - spread)).toFixed(pair.includes('ETH') ? 2 : 4),
        ask: (parseFloat(price) * (1 + spread)).toFixed(pair.includes('ETH') ? 2 : 4),
        spread,
        timestamp: Date.now(),
      };

      this.priceCache.set(pair, priceQuote);
    });
  }

  getPrice(baseSymbol: string, quoteSymbol: string): PriceQuote | null {
    const pair = `${baseSymbol.toUpperCase()}/${quoteSymbol.toUpperCase()}`;
    return this.priceCache.get(pair) || null;
  }

  calculateQuote(
    baseSymbol: string,
    quoteSymbol: string,
    amount: string,
    side: 'BUY' | 'SELL',
  ): {
    price: string;
    totalAmount: string;
    feeBps: number;
    slippage: number;
  } {
    const priceQuote = this.getPrice(baseSymbol, quoteSymbol);
    if (!priceQuote) {
      throw new Error(`No price available for ${baseSymbol}/${quoteSymbol}`);
    }

    // Use bid for selling, ask for buying
    const executionPrice = side === 'BUY' ? priceQuote.ask : priceQuote.bid;
    const amountNum = parseFloat(amount);
    const priceNum = parseFloat(executionPrice);

    // Calculate with fee (30 bps = 0.3%)
    const feeBps = 30;
    const feeMultiplier = 1 + feeBps / 10000;

    let totalAmount: string;
    if (side === 'BUY') {
      // Buying: amount is in base token, calculate quote needed
      totalAmount = (amountNum * priceNum * feeMultiplier).toFixed(
        quoteSymbol.includes('USD') ? 2 : 6
      );
    } else {
      // Selling: amount is in base token, calculate quote received
      totalAmount = (amountNum * priceNum / feeMultiplier).toFixed(
        quoteSymbol.includes('USD') ? 2 : 6
      );
    }

    return {
      price: executionPrice,
      totalAmount,
      feeBps,
      slippage: 0.005, // 0.5% slippage tolerance
    };
  }
}
import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { firstValueFrom } from 'rxjs';
import * as crypto from 'crypto';
import { Cron, CronExpression } from '@nestjs/schedule';

interface BinanceTickerPrice {
  symbol: string;
  price: string;
}

interface BinanceBookTicker {
  symbol: string;
  bidPrice: string;
  bidQty: string;
  askPrice: string;
  askQty: string;
}

interface OrderResponse {
  symbol: string;
  orderId: number;
  orderListId: number;
  clientOrderId: string;
  transactTime: number;
  price: string;
  origQty: string;
  executedQty: string;
  cummulativeQuoteQty: string;
  status: string;
  timeInForce: string;
  type: string;
  side: string;
  fills: Array<{
    price: string;
    qty: string;
    commission: string;
    commissionAsset: string;
    tradeId: number;
  }>;
}

@Injectable()
export class BinanceService implements OnModuleInit {
  private readonly logger = new Logger(BinanceService.name);
  private readonly apiKey: string;
  private readonly apiSecret: string;
  private readonly baseUrl: string;
  private priceCache: Map<string, { price: number; timestamp: number }> = new Map();
  private readonly CACHE_TTL = 5000; // 5 seconds
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY = 1000; // 1 second

  constructor(
    private readonly httpService: HttpService,
    private readonly configService: ConfigService,
  ) {
    this.apiKey = this.configService.get<string>('BINANCE_API_KEY', '');
    this.apiSecret = this.configService.get<string>('BINANCE_API_SECRET', '');
    this.baseUrl = this.configService.get<string>('BINANCE_API_URL', 'https://api.binance.com');
  }

  async onModuleInit() {
    this.logger.log('Binance service initialized');
    if (!this.apiKey || !this.apiSecret) {
      this.logger.warn('Binance API credentials not configured - using mock prices');
    }
  }

  /**
   * Get current price for a trading pair
   */
  async getPrice(symbol: string): Promise<number> {
    // Check cache first
    const cached = this.priceCache.get(symbol);
    if (cached && Date.now() - cached.timestamp < this.CACHE_TTL) {
      return cached.price;
    }

    try {
      const url = `${this.baseUrl}/api/v3/ticker/price`;
      const response = await firstValueFrom(
        this.httpService.get<BinanceTickerPrice>(url, {
          params: { symbol: symbol.toUpperCase() }
        })
      );

      const price = parseFloat(response.data.price);

      // Update cache
      this.priceCache.set(symbol, {
        price,
        timestamp: Date.now()
      });

      return price;
    } catch (error) {
      this.logger.error(`Failed to fetch price for ${symbol}:`, error);

      // Fallback to cached price if available
      if (cached) {
        return cached.price;
      }

      // Last resort: return mock price
      return this.getMockPrice(symbol);
    }
  }

  /**
   * Get order book for better pricing
   */
  async getBookTicker(symbol: string): Promise<{ bid: number; ask: number; spread: number }> {
    try {
      const url = `${this.baseUrl}/api/v3/ticker/bookTicker`;
      const response = await firstValueFrom(
        this.httpService.get<BinanceBookTicker>(url, {
          params: { symbol: symbol.toUpperCase() }
        })
      );

      const bid = parseFloat(response.data.bidPrice);
      const ask = parseFloat(response.data.askPrice);
      const spread = ((ask - bid) / ask) * 100;

      return { bid, ask, spread };
    } catch (error) {
      this.logger.error(`Failed to fetch book ticker for ${symbol}:`, error);

      // Fallback to simple price
      const price = await this.getPrice(symbol);
      return {
        bid: price * 0.999,
        ask: price * 1.001,
        spread: 0.2
      };
    }
  }

  /**
   * Get prices for multiple pairs
   */
  async getBulkPrices(symbols: string[]): Promise<Map<string, number>> {
    const prices = new Map<string, number>();

    try {
      const url = `${this.baseUrl}/api/v3/ticker/price`;
      const response = await firstValueFrom(
        this.httpService.get<BinanceTickerPrice[]>(url)
      );

      const priceMap = new Map(
        response.data.map(item => [item.symbol, parseFloat(item.price)])
      );

      for (const symbol of symbols) {
        const price = priceMap.get(symbol.toUpperCase());
        if (price) {
          prices.set(symbol, price);

          // Update cache
          this.priceCache.set(symbol, {
            price,
            timestamp: Date.now()
          });
        }
      }
    } catch (error) {
      this.logger.error('Failed to fetch bulk prices:', error);

      // Fallback to individual fetches
      for (const symbol of symbols) {
        const price = await this.getPrice(symbol);
        prices.set(symbol, price);
      }
    }

    return prices;
  }

  /**
   * Create a spot market order
   */
  async createMarketOrder(
    symbol: string,
    side: 'BUY' | 'SELL',
    quantity: number
  ): Promise<OrderResponse> {
    if (!this.apiKey || !this.apiSecret) {
      throw new Error('Binance API credentials not configured');
    }

    const timestamp = Date.now();
    const params = {
      symbol: symbol.toUpperCase(),
      side,
      type: 'MARKET',
      quantity: quantity.toFixed(8),
      timestamp,
      recvWindow: 5000
    };

    const signature = this.generateSignature(params);
    const url = `${this.baseUrl}/api/v3/order`;

    try {
      const response = await firstValueFrom(
        this.httpService.post<OrderResponse>(url, null, {
          params: { ...params, signature },
          headers: {
            'X-MBX-APIKEY': this.apiKey
          }
        })
      );

      this.logger.log(`Order executed: ${JSON.stringify(response.data)}`);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to create market order:', error);
      throw error;
    }
  }

  /**
   * Check order status
   */
  async getOrderStatus(symbol: string, orderId: number): Promise<any> {
    if (!this.apiKey || !this.apiSecret) {
      throw new Error('Binance API credentials not configured');
    }

    const timestamp = Date.now();
    const params = {
      symbol: symbol.toUpperCase(),
      orderId,
      timestamp,
      recvWindow: 5000
    };

    const signature = this.generateSignature(params);
    const url = `${this.baseUrl}/api/v3/order`;

    try {
      const response = await firstValueFrom(
        this.httpService.get(url, {
          params: { ...params, signature },
          headers: {
            'X-MBX-APIKEY': this.apiKey
          }
        })
      );

      return response.data;
    } catch (error) {
      this.logger.error(`Failed to get order status for ${orderId}:`, error);
      throw error;
    }
  }

  /**
   * Initiate withdrawal to external wallet
   */
  async withdraw(
    coin: string,
    network: string,
    address: string,
    amount: number
  ): Promise<{ id: string; txId?: string }> {
    if (!this.apiKey || !this.apiSecret) {
      throw new Error('Binance API credentials not configured');
    }

    const timestamp = Date.now();
    const params = {
      coin: coin.toUpperCase(),
      network,
      address,
      amount: amount.toFixed(8),
      timestamp,
      recvWindow: 5000
    };

    const signature = this.generateSignature(params);
    const url = `${this.baseUrl}/sapi/v1/capital/withdraw/apply`;

    try {
      const response = await firstValueFrom(
        this.httpService.post(url, null, {
          params: { ...params, signature },
          headers: {
            'X-MBX-APIKEY': this.apiKey
          }
        })
      );

      this.logger.log(`Withdrawal initiated: ${JSON.stringify(response.data)}`);
      return response.data;
    } catch (error) {
      this.logger.error('Failed to initiate withdrawal:', error);
      throw error;
    }
  }

  /**
   * Get account balance
   */
  async getAccountBalance(): Promise<Map<string, number>> {
    if (!this.apiKey || !this.apiSecret) {
      return new Map();
    }

    const timestamp = Date.now();
    const params = { timestamp, recvWindow: 5000 };
    const signature = this.generateSignature(params);
    const url = `${this.baseUrl}/api/v3/account`;

    try {
      const response = await firstValueFrom(
        this.httpService.get(url, {
          params: { ...params, signature },
          headers: {
            'X-MBX-APIKEY': this.apiKey
          }
        })
      );

      const balances = new Map<string, number>();
      for (const balance of response.data.balances) {
        const free = parseFloat(balance.free);
        if (free > 0) {
          balances.set(balance.asset, free);
        }
      }

      return balances;
    } catch (error) {
      this.logger.error('Failed to get account balance:', error);
      return new Map();
    }
  }

  /**
   * Generate HMAC signature for Binance API
   */
  private generateSignature(params: any): string {
    const queryString = Object.entries(params)
      .map(([key, value]) => `${key}=${value}`)
      .join('&');

    return crypto
      .createHmac('sha256', this.apiSecret)
      .update(queryString)
      .digest('hex');
  }

  /**
   * Fallback mock prices for testing
   */
  private getMockPrice(symbol: string): number {
    const mockPrices: Record<string, number> = {
      'BTCUSDT': 45000,
      'ETHUSDT': 3000,
      'BNBUSDT': 350,
      'MATICUSDT': 0.85,
      'AVAXUSDT': 35,
      'SOLUSDT': 100
    };

    return mockPrices[symbol.toUpperCase()] || 1;
  }

  /**
   * Refresh price cache periodically
   */
  @Cron(CronExpression.EVERY_5_SECONDS)
  async refreshPriceCache() {
    const symbols = Array.from(this.priceCache.keys());
    if (symbols.length > 0) {
      await this.getBulkPrices(symbols);
    }
  }

  /**
   * Calculate slippage for a trade
   */
  async calculateSlippage(
    symbol: string,
    side: 'BUY' | 'SELL',
    amount: number
  ): Promise<{ expectedPrice: number; worstPrice: number; slippageBps: number }> {
    const bookTicker = await this.getBookTicker(symbol);
    const expectedPrice = side === 'BUY' ? bookTicker.ask : bookTicker.bid;

    // Estimate worst case with 1% slippage
    const worstPrice = side === 'BUY'
      ? expectedPrice * 1.01
      : expectedPrice * 0.99;

    const slippageBps = Math.abs((worstPrice - expectedPrice) / expectedPrice) * 10000;

    return {
      expectedPrice,
      worstPrice,
      slippageBps: Math.round(slippageBps)
    };
  }
}
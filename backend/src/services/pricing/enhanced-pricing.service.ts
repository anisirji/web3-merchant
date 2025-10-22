import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../modules/prisma/prisma.service';
import { BinanceService } from '../binance/binance.service';
import { SupportedChain, CHAIN_CONFIGS } from '../../config/chains.config';
import { Cron, CronExpression } from '@nestjs/schedule';

interface PriceQuote {
  chainId: string;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut: number;
  price: number;
  priceImpact: number;
  route: string[];
  gasEstimate?: string;
  validUntil: Date;
  source: 'binance' | 'coingecko' | 'mock';
  slippageBps: number;
  exchangeFee: number;
}

interface ChainPrice {
  chain: SupportedChain;
  token: string;
  priceUSD: number;
  volume24h: number;
  change24h: number;
  lastUpdated: Date;
}

@Injectable()
export class EnhancedPricingService implements OnModuleInit {
  private readonly logger = new Logger(EnhancedPricingService.name);
  private priceFeeds: Map<string, ChainPrice> = new Map();
  private readonly QUOTE_EXPIRY_SECONDS = 60;
  private readonly MAX_SLIPPAGE_BPS = 100; // 1%

  constructor(
    private readonly prisma: PrismaService,
    private readonly binanceService: BinanceService,
  ) {}

  async onModuleInit() {
    this.logger.log('Enhanced pricing service initialized');
    await this.initializePriceFeeds();
  }

  /**
   * Initialize price feeds for all supported chains and tokens
   */
  private async initializePriceFeeds() {
    const chains = Object.values(SupportedChain);

    for (const chain of chains) {
      const config = CHAIN_CONFIGS[chain];

      // Add native token
      await this.updatePriceFeed(chain, config.nativeCurrency.symbol);

      // Add supported tokens
      for (const token of config.supportedTokens) {
        await this.updatePriceFeed(chain, token);
      }
    }
  }

  /**
   * Get price quote for a swap
   */
  async getQuote(
    chain: SupportedChain,
    tokenIn: string,
    tokenOut: string,
    amountIn: number
  ): Promise<PriceQuote> {
    const chainConfig = CHAIN_CONFIGS[chain];

    // Get prices from Binance
    const priceIn = await this.getTokenPrice(chain, tokenIn);
    const priceOut = await this.getTokenPrice(chain, tokenOut);

    // Calculate output amount
    const amountInUSD = amountIn * priceIn;
    const amountOut = amountInUSD / priceOut;

    // Calculate slippage
    const binanceSymbol = this.getBinanceSymbol(tokenIn, tokenOut);
    let slippageBps = 50; // Default 0.5%
    let exchangeFee = 0.001; // Default 0.1%

    if (binanceSymbol) {
      const slippageData = await this.binanceService.calculateSlippage(
        binanceSymbol,
        'SELL',
        amountIn
      );
      slippageBps = Math.min(slippageData.slippageBps, this.MAX_SLIPPAGE_BPS);
    }

    // Adjust for slippage
    const adjustedAmountOut = amountOut * (1 - slippageBps / 10000);

    // Calculate price impact
    const priceImpact = this.calculatePriceImpact(amountInUSD);

    // Estimate gas based on chain
    const gasEstimate = this.estimateGas(chain, tokenIn, tokenOut);

    // Create quote
    const quote: PriceQuote = {
      chainId: chainConfig.chainId.toString(),
      tokenIn,
      tokenOut,
      amountIn,
      amountOut: adjustedAmountOut,
      price: priceOut / priceIn,
      priceImpact,
      route: [tokenIn, tokenOut],
      gasEstimate,
      validUntil: new Date(Date.now() + this.QUOTE_EXPIRY_SECONDS * 1000),
      source: binanceSymbol ? 'binance' : 'mock',
      slippageBps,
      exchangeFee: exchangeFee * amountInUSD
    };

    // Note: Quotes are now stored in cart.service.ts when creating a cart
    // await this.storeQuote(quote);

    return quote;
  }

  /**
   * Get token price for a specific chain
   */
  async getTokenPrice(chain: SupportedChain, token: string): Promise<number> {
    const key = `${chain}-${token}`;
    const cached = this.priceFeeds.get(key);

    // Return cached price if fresh
    if (cached && Date.now() - cached.lastUpdated.getTime() < 5000) {
      return cached.priceUSD;
    }

    // Fetch from Binance
    const binanceSymbol = this.getBinanceSymbolForToken(token);
    if (binanceSymbol) {
      try {
        const price = await this.binanceService.getPrice(binanceSymbol);
        await this.updatePriceFeed(chain, token, price);
        return price;
      } catch (error) {
        this.logger.error(`Failed to fetch price for ${token} on ${chain}:`, error);
      }
    }

    // Fallback to mock prices
    return this.getMockPrice(token);
  }

  /**
   * Update price feed for a token
   */
  private async updatePriceFeed(
    chain: SupportedChain,
    token: string,
    price?: number
  ): Promise<void> {
    const key = `${chain}-${token}`;

    const priceUSD = price || (await this.getTokenPrice(chain, token));

    const chainPrice: ChainPrice = {
      chain,
      token,
      priceUSD,
      volume24h: Math.random() * 1000000, // Mock volume
      change24h: (Math.random() - 0.5) * 10, // Mock 24h change
      lastUpdated: new Date()
    };

    this.priceFeeds.set(key, chainPrice);

    // Store in database for audit
    await this.prisma.priceFeed.create({
      data: {
        chain,
        token,
        priceUSD,
        source: price ? 'binance' : 'mock',
        timestamp: new Date()
      }
    });
  }

  /**
   * Get Binance trading symbol
   */
  private getBinanceSymbol(tokenIn: string, tokenOut: string): string | null {
    const pairs: Record<string, string> = {
      'ETH-USDT': 'ETHUSDT',
      'BNB-USDT': 'BNBUSDT',
      'MATIC-USDT': 'MATICUSDT',
      'AVAX-USDT': 'AVAXUSDT',
      'SOL-USDT': 'SOLUSDT',
      'ETH-USDC': 'ETHUSDC',
      'BNB-USDC': 'BNBUSDC',
      'BTC-USDT': 'BTCUSDT'
    };

    const key = `${tokenIn.toUpperCase()}-${tokenOut.toUpperCase()}`;
    return pairs[key] || null;
  }

  /**
   * Get Binance symbol for a single token
   */
  private getBinanceSymbolForToken(token: string): string | null {
    const symbols: Record<string, string> = {
      'ETH': 'ETHUSDT',
      'BNB': 'BNBUSDT',
      'MATIC': 'MATICUSDT',
      'AVAX': 'AVAXUSDT',
      'SOL': 'SOLUSDT',
      'BTC': 'BTCUSDT',
      'USDC': 'USDCUSDT',
      'USDT': null, // USDT is the base
      'DAI': 'DAIUSDT'
    };

    return symbols[token.toUpperCase()];
  }

  /**
   * Calculate price impact based on trade size
   */
  private calculatePriceImpact(amountUSD: number): number {
    // Simple model: 0.1% per $10k
    return Math.min((amountUSD / 10000) * 0.1, 5); // Max 5% impact
  }

  /**
   * Estimate gas for a transaction
   */
  private estimateGas(chain: SupportedChain, tokenIn: string, tokenOut: string): string {
    const config = CHAIN_CONFIGS[chain];

    if (!config.isEVM) {
      // Solana has different fee structure
      return '0.00025'; // SOL
    }

    // EVM chains
    const isNative = tokenIn === config.nativeCurrency.symbol ||
                    tokenOut === config.nativeCurrency.symbol;

    const gasLimit = isNative ? '21000' : config.gasLimit || '100000';
    return gasLimit;
  }

  /**
   * Store quote in database (DEPRECATED - quotes are now stored in cart.service.ts)
   * This method is kept for backward compatibility but should not be used.
   */
  private async storeQuote(quote: PriceQuote, sessionId?: string): Promise<void> {
    // Skip if no sessionId provided
    if (!sessionId) {
      return;
    }

    await this.prisma.quote.create({
      data: {
        sessionId,
        chainId: quote.chainId,
        tokenIn: quote.tokenIn,
        tokenOut: quote.tokenOut,
        amountIn: quote.amountIn,
        amountOut: quote.amountOut,
        price: quote.price,
        slippageBps: quote.slippageBps,
        exchangeFee: quote.exchangeFee,
        validUntil: quote.validUntil,
        source: quote.source,
        feeBps: 0,
        slippage: 0,
        expiresAt: quote.validUntil
      }
    });
  }

  /**
   * Get mock price for testing
   */
  private getMockPrice(token: string): number {
    const prices: Record<string, number> = {
      'ETH': 3000,
      'BNB': 350,
      'MATIC': 0.85,
      'AVAX': 35,
      'SOL': 100,
      'BTC': 45000,
      'USDC': 1,
      'USDT': 1,
      'DAI': 1,
      'BUSD': 1
    };

    return prices[token.toUpperCase()] || 1;
  }

  /**
   * Get all supported tokens for a chain
   */
  async getSupportedTokens(chain: SupportedChain): Promise<string[]> {
    const config = CHAIN_CONFIGS[chain];
    return [config.nativeCurrency.symbol, ...config.supportedTokens];
  }

  /**
   * Get price history for a token
   */
  async getPriceHistory(
    chain: SupportedChain,
    token: string,
    hours: number = 24
  ): Promise<any[]> {
    const since = new Date(Date.now() - hours * 60 * 60 * 1000);

    return await this.prisma.priceFeed.findMany({
      where: {
        chain,
        token,
        timestamp: {
          gte: since
        }
      },
      orderBy: {
        timestamp: 'asc'
      }
    });
  }

  /**
   * Refresh all price feeds
   */
  @Cron(CronExpression.EVERY_5_SECONDS)
  async refreshPrices() {
    const tokens = ['ETH', 'BNB', 'MATIC', 'AVAX', 'SOL', 'USDC', 'USDT'];
    const symbols = tokens
      .map(token => this.getBinanceSymbolForToken(token))
      .filter(symbol => symbol !== null) as string[];

    if (symbols.length > 0) {
      const prices = await this.binanceService.getBulkPrices(symbols);

      for (const [symbol, price] of prices.entries()) {
        // Update across all chains where this token is supported
        for (const chain of Object.values(SupportedChain)) {
          const token = symbol.replace('USDT', '').replace('USDC', '');
          if (token) {
            const key = `${chain}-${token}`;
            const existing = this.priceFeeds.get(key);
            if (existing) {
              existing.priceUSD = price;
              existing.lastUpdated = new Date();
            }
          }
        }
      }
    }
  }
}
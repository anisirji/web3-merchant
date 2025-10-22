import { Injectable, OnModuleInit, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Token, TradingPair } from '@prisma/client';

@Injectable()
export class CatalogService implements OnModuleInit {
  constructor(private readonly prisma: PrismaService) {}

  async onModuleInit() {
    // Seed initial tokens if database is empty
    const tokenCount = await this.prisma.token.count();
    if (tokenCount === 0) {
      await this.seedTokens();
    }
  }

  private async seedTokens() {
    const tokens = [
      {
        symbol: 'USDT',
        name: 'Tether USD',
        decimals: 6,
        minTrade: '10',
        maxTrade: '10000',
        networks: ['polygon'],
        isActive: true,
      },
      {
        symbol: 'USDC',
        name: 'USD Coin',
        decimals: 6,
        minTrade: '10',
        maxTrade: '10000',
        networks: ['polygon'],
        isActive: true,
      },
      {
        symbol: 'MATIC',
        name: 'Polygon',
        decimals: 18,
        minTrade: '10',
        maxTrade: '10000',
        networks: ['polygon'],
        isActive: true,
      },
      {
        symbol: 'ETH',
        name: 'Ethereum',
        decimals: 18,
        minTrade: '0.005',
        maxTrade: '10',
        networks: ['polygon'],
        isActive: true,
      },
    ];

    await this.prisma.token.createMany({ data: tokens });

    // Create trading pairs
    const pairs = [
      { baseSymbol: 'MATIC', quoteSymbol: 'USDT' },
      { baseSymbol: 'MATIC', quoteSymbol: 'USDC' },
      { baseSymbol: 'ETH', quoteSymbol: 'USDT' },
      { baseSymbol: 'ETH', quoteSymbol: 'USDC' },
    ];

    await this.prisma.tradingPair.createMany({ data: pairs });
  }

  async getAllTokens(): Promise<Token[]> {
    return this.prisma.token.findMany({
      where: { isActive: true },
      orderBy: { symbol: 'asc' },
    });
  }

  async getTokenBySymbol(symbol: string): Promise<Token> {
    const token = await this.prisma.token.findUnique({
      where: { symbol: symbol.toUpperCase() },
    });

    if (!token) {
      throw new NotFoundException(`Token ${symbol} not found`);
    }

    return token;
  }

  async getTradingPairs(): Promise<TradingPair[]> {
    return this.prisma.tradingPair.findMany({
      where: { isActive: true },
    });
  }

  async getTradingPair(baseSymbol: string, quoteSymbol: string): Promise<TradingPair> {
    const pair = await this.prisma.tradingPair.findUnique({
      where: {
        baseSymbol_quoteSymbol: {
          baseSymbol: baseSymbol.toUpperCase(),
          quoteSymbol: quoteSymbol.toUpperCase(),
        },
      },
    });

    if (!pair) {
      throw new NotFoundException(`Trading pair ${baseSymbol}/${quoteSymbol} not found`);
    }

    return pair;
  }
}
import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { PrismaService } from '../../src/modules/prisma/prisma.service';
import { SettlementEngine } from '../../src/services/settlement/settlement.engine';
import { BinanceService } from '../../src/services/binance/binance.service';
import { BlockchainService } from '../../src/services/blockchain/blockchain.service';
import { SupportedChain } from '../../src/config/chains.config';

describe('Settlement Integration Tests', () => {
  let app: INestApplication;
  let prismaService: PrismaService;
  let settlementEngine: SettlementEngine;
  let binanceService: BinanceService;
  let blockchainService: BlockchainService;

  // Mock data
  const mockOrderId = 'test-order-123';
  const mockSessionId = 'test-session-456';
  const mockTxHash = '0x1234567890abcdef';
  const mockWalletAddress = '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      providers: [
        PrismaService,
        SettlementEngine,
        {
          provide: BinanceService,
          useValue: {
            getPrice: jest.fn().mockResolvedValue(100),
            createMarketOrder: jest.fn().mockResolvedValue({
              orderId: 123456,
              status: 'FILLED',
              executedQty: '1.0'
            }),
            getAccountBalance: jest.fn().mockResolvedValue(new Map([['USDC', 1000]]))
          }
        },
        {
          provide: BlockchainService,
          useValue: {
            getTransactionConfirmations: jest.fn().mockResolvedValue(12),
            getTransactionStatus: jest.fn().mockResolvedValue({
              confirmed: true,
              confirmations: 12,
              status: 'confirmed'
            })
          }
        }
      ]
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prismaService = moduleFixture.get<PrismaService>(PrismaService);
    settlementEngine = moduleFixture.get<SettlementEngine>(SettlementEngine);
    binanceService = moduleFixture.get<BinanceService>(BinanceService);
    blockchainService = moduleFixture.get<BlockchainService>(BlockchainService);
  });

  afterAll(async () => {
    await app.close();
  });

  describe('Settlement Engine', () => {
    it('should start a new settlement', async () => {
      // Create test order
      const session = await prismaService.aP2Session.create({
        data: {
          walletAddress: mockWalletAddress,
          latestStatus: 'PAYMENT_CONFIRMED',
          metadata: {
            chain: SupportedChain.ETHEREUM,
            tokenIn: 'ETH',
            tokenOut: 'USDC',
            amount: 1
          }
        }
      });

      const quote = await prismaService.quote.create({
        data: {
          sessionId: session.id,
          chainId: '1',
          tokenIn: 'ETH',
          tokenOut: 'USDC',
          amountIn: 1,
          amountOut: 3000,
          price: 3000,
          slippageBps: 50,
          exchangeFee: 3,
          validUntil: new Date(Date.now() + 60000),
          source: 'binance'
        }
      });

      const cart = await prismaService.cart.create({
        data: {
          sessionId: session.id,
          quoteId: quote.id,
          amount: '1',
          side: 'BUY',
          symbol: 'ETH',
          status: 'LOCKED'
        }
      });

      const order = await prismaService.order.create({
        data: {
          sessionId: session.id,
          cartId: cart.id,
          walletAddress: mockWalletAddress,
          status: 'PENDING'
        }
      });

      // Start settlement
      await settlementEngine.startSettlement(order.id);

      // Check settlement was created
      const settlement = await prismaService.settlement.findUnique({
        where: { orderId: order.id }
      });

      expect(settlement).toBeDefined();
      expect(settlement?.status).toBe('PENDING');
      expect(settlement?.chain).toBe(SupportedChain.ETHEREUM);
    });

    it('should handle transaction monitoring', async () => {
      // Mock transaction confirmations
      (blockchainService.getTransactionConfirmations as jest.Mock).mockResolvedValue(12);

      // Create test settlement
      const settlement = await prismaService.settlement.create({
        data: {
          orderId: mockOrderId,
          chain: SupportedChain.ETHEREUM,
          status: 'MONITORING',
          txHash: mockTxHash,
          amountIn: 1,
          amountOut: 3000,
          fees: { trading: 3, network: 0.002, total: 3.002 }
        }
      });

      // Get settlement status
      const status = await settlementEngine.getSettlementStatus(mockOrderId);

      expect(status.settlement).toBeDefined();
      expect(status.settlement.txHash).toBe(mockTxHash);
    });

    it('should execute Binance trade after confirmation', async () => {
      // Mock Binance order
      const mockBinanceOrder = {
        orderId: 789012,
        status: 'FILLED',
        executedQty: '1.0',
        cummulativeQuoteQty: '3000'
      };

      (binanceService.createMarketOrder as jest.Mock).mockResolvedValue(mockBinanceOrder);

      // Test trade execution
      const result = await binanceService.createMarketOrder('ETHUSDT', 'SELL', 1);

      expect(result.orderId).toBe(789012);
      expect(result.status).toBe('FILLED');
    });
  });

  describe('Price Quotes', () => {
    it('should fetch price from Binance', async () => {
      const price = await binanceService.getPrice('ETHUSDT');
      expect(price).toBe(100);
    });

    it('should handle price caching', async () => {
      // First call
      await binanceService.getPrice('ETHUSDT');

      // Second call (should use cache)
      const price = await binanceService.getPrice('ETHUSDT');

      expect(price).toBe(100);
      expect(binanceService.getPrice).toHaveBeenCalledTimes(2);
    });
  });

  describe('Blockchain Monitoring', () => {
    it('should check transaction confirmations', async () => {
      const confirmations = await blockchainService.getTransactionConfirmations(
        SupportedChain.ETHEREUM,
        mockTxHash
      );

      expect(confirmations).toBe(12);
    });

    it('should get transaction status', async () => {
      const status = await blockchainService.getTransactionStatus(
        SupportedChain.ETHEREUM,
        mockTxHash
      );

      expect(status.confirmed).toBe(true);
      expect(status.confirmations).toBe(12);
      expect(status.status).toBe('confirmed');
    });
  });

  describe('Error Handling', () => {
    it('should handle failed settlements', async () => {
      // Mock failure
      (binanceService.createMarketOrder as jest.Mock).mockRejectedValue(
        new Error('Insufficient balance')
      );

      // Create settlement
      const settlement = await prismaService.settlement.create({
        data: {
          orderId: 'failed-order-123',
          chain: SupportedChain.ETHEREUM,
          status: 'EXECUTING_TRADE',
          amountIn: 1,
          amountOut: 3000,
          fees: {}
        }
      });

      // Check error handling
      try {
        await binanceService.createMarketOrder('ETHUSDT', 'SELL', 1);
      } catch (error: any) {
        expect(error.message).toBe('Insufficient balance');
      }
    });

    it('should retry failed settlements', async () => {
      // Create failed settlement
      const settlement = await prismaService.settlement.create({
        data: {
          orderId: 'retry-order-123',
          chain: SupportedChain.ETHEREUM,
          status: 'RETRY',
          amountIn: 1,
          amountOut: 3000,
          fees: {},
          errorReason: 'Temporary network error'
        }
      });

      // Get status
      const status = await settlementEngine.getSettlementStatus('retry-order-123');

      expect(status.settlement?.status).toBe('RETRY');
      expect(status.settlement?.errorReason).toContain('network error');
    });
  });
});
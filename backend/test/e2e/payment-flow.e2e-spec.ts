import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../../src/app.module';
import { PrismaService } from '../../src/modules/prisma/prisma.service';
import { SupportedChain } from '../../src/config/chains.config';

describe('Payment Flow E2E', () => {
  let app: INestApplication;
  let prismaService: PrismaService;

  const API_KEY = 'mk_test_1234567890abcdef';
  const mockWalletAddress = '0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb4';

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule]
    }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    prismaService = moduleFixture.get<PrismaService>(PrismaService);

    // Seed test API key
    await prismaService.apiKey.create({
      data: {
        key: API_KEY,
        name: 'Test API Key',
        merchantId: 'test-merchant',
        scopes: ['read', 'write'],
        isActive: true
      }
    });
  });

  afterAll(async () => {
    // Cleanup
    await prismaService.apiKey.deleteMany();
    await prismaService.aP2Session.deleteMany();
    await app.close();
  });

  describe('Complete Payment Flow', () => {
    let sessionId: string;
    let quoteId: string;

    it('should get price quote', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/checkout/quote')
        .set('X-API-Key', API_KEY)
        .send({
          chain: SupportedChain.POLYGON,
          tokenIn: 'MATIC',
          tokenOut: 'USDT',
          amount: 100,
          walletAddress: mockWalletAddress
        })
        .expect(201);

      expect(response.body).toHaveProperty('quote');
      expect(response.body).toHaveProperty('mandate');
      expect(response.body).toHaveProperty('sessionId');

      sessionId = response.body.sessionId;
      quoteId = response.body.quote.id;

      // Validate quote structure
      const { quote } = response.body;
      expect(quote.chainId).toBe('137'); // Polygon chain ID
      expect(quote.tokenIn).toBe('MATIC');
      expect(quote.tokenOut).toBe('USDT');
      expect(quote.amountIn).toBe(100);
      expect(quote.amountOut).toBeGreaterThan(0);
      expect(quote.slippageBps).toBeGreaterThanOrEqual(0);
    });

    it('should create checkout session', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/checkout/create')
        .set('X-API-Key', API_KEY)
        .send({
          chain: SupportedChain.ETHEREUM,
          tokenIn: 'ETH',
          tokenOut: 'USDC',
          amount: 0.1,
          walletAddress: mockWalletAddress
        })
        .expect(201);

      expect(response.body).toHaveProperty('id');
      expect(response.body).toHaveProperty('sessionId');
      expect(response.body).toHaveProperty('chain');
      expect(response.body).toHaveProperty('expectedSlippage');
      expect(response.body).toHaveProperty('exchangeFees');

      sessionId = response.body.sessionId;

      // Validate mandate structure
      expect(response.body.chain).toBe(SupportedChain.ETHEREUM);
      expect(response.body.walletAddress).toBe(mockWalletAddress);
      expect(response.body.exchangeFees).toHaveProperty('trading');
      expect(response.body.exchangeFees).toHaveProperty('network');
      expect(response.body.exchangeFees).toHaveProperty('total');
    });

    it('should prepare payment for signing', async () => {
      const response = await request(app.getHttpServer())
        .post(`/api/checkout/prepare/${sessionId}`)
        .set('X-API-Key', API_KEY)
        .expect(200);

      expect(response.body).toHaveProperty('mandate');
      expect(response.body).toHaveProperty('signatureRequest');
      expect(response.body).toHaveProperty('networkConfig');

      // Validate signature request for EVM
      const { signatureRequest } = response.body;
      expect(signatureRequest).toHaveProperty('domain');
      expect(signatureRequest).toHaveProperty('types');
      expect(signatureRequest).toHaveProperty('value');

      // Validate network config
      const { networkConfig } = response.body;
      expect(networkConfig).toHaveProperty('chainId');
      expect(networkConfig).toHaveProperty('name');
      expect(networkConfig).toHaveProperty('rpcUrl');
    });

    it('should confirm payment with signature', async () => {
      // Mock signature
      const mockSignature = '0x' + '1'.repeat(130);

      const response = await request(app.getHttpServer())
        .post(`/api/checkout/confirm/${sessionId}`)
        .set('X-API-Key', API_KEY)
        .send({
          signature: mockSignature
        })
        .expect(200);

      expect(response.body).toHaveProperty('success');
      expect(response.body).toHaveProperty('orderId');
      expect(response.body.success).toBe(true);
    });

    it('should get checkout status', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/checkout/status/${sessionId}`)
        .set('X-API-Key', API_KEY)
        .expect(200);

      expect(response.body).toHaveProperty('sessionId');
      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('walletAddress');
      expect(response.body).toHaveProperty('mandates');
      expect(response.body).toHaveProperty('orders');
      expect(response.body).toHaveProperty('recentEvents');

      expect(response.body.sessionId).toBe(sessionId);
      expect(response.body.walletAddress).toBe(mockWalletAddress);
    });
  });

  describe('Error Handling', () => {
    it('should reject invalid API key', async () => {
      await request(app.getHttpServer())
        .post('/api/checkout/quote')
        .set('X-API-Key', 'invalid-key')
        .send({
          chain: SupportedChain.POLYGON,
          tokenIn: 'MATIC',
          tokenOut: 'USDT',
          amount: 100,
          walletAddress: mockWalletAddress
        })
        .expect(401);
    });

    it('should reject unsupported chain', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/checkout/quote')
        .set('X-API-Key', API_KEY)
        .send({
          chain: 'unsupported-chain',
          tokenIn: 'UNKNOWN',
          tokenOut: 'USDT',
          amount: 100,
          walletAddress: mockWalletAddress
        })
        .expect(400);

      expect(response.body.message).toContain('Unsupported chain');
    });

    it('should reject invalid wallet address', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/checkout/quote')
        .set('X-API-Key', API_KEY)
        .send({
          chain: SupportedChain.ETHEREUM,
          tokenIn: 'ETH',
          tokenOut: 'USDT',
          amount: 1,
          walletAddress: 'invalid-address'
        })
        .expect(400);

      expect(response.body.message).toContain('Invalid');
    });

    it('should reject negative amounts', async () => {
      const response = await request(app.getHttpServer())
        .post('/api/checkout/quote')
        .set('X-API-Key', API_KEY)
        .send({
          chain: SupportedChain.ETHEREUM,
          tokenIn: 'ETH',
          tokenOut: 'USDT',
          amount: -1,
          walletAddress: mockWalletAddress
        })
        .expect(400);

      expect(response.body.message).toContain('invalid amount');
    });
  });

  describe('Monitoring Endpoints', () => {
    it('should get system health', async () => {
      const response = await request(app.getHttpServer())
        .get('/monitoring/health')
        .expect(200);

      expect(response.body).toHaveProperty('status');
      expect(response.body).toHaveProperty('issues');
      expect(['healthy', 'degraded', 'unhealthy']).toContain(response.body.status);
    });

    it('should get system metrics', async () => {
      const response = await request(app.getHttpServer())
        .get('/monitoring/metrics')
        .set('X-API-Key', API_KEY)
        .expect(200);

      expect(response.body).toHaveProperty('activeOrders');
      expect(response.body).toHaveProperty('pendingSettlements');
      expect(response.body).toHaveProperty('totalVolume24h');
      expect(response.body).toHaveProperty('chainHealth');
      expect(response.body).toHaveProperty('exchangeHealth');
    });

    it('should export Prometheus metrics', async () => {
      const response = await request(app.getHttpServer())
        .get('/monitoring/metrics/export')
        .expect(200);

      expect(response.body).toHaveProperty('contentType');
      expect(response.body).toHaveProperty('data');
      expect(response.body.contentType).toBe('text/plain');
      expect(response.body.data).toContain('crypto_merchant_active_orders');
    });
  });

  describe('Order History', () => {
    it('should get order history for wallet', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/orders/history')
        .set('X-API-Key', API_KEY)
        .query({ walletAddress: mockWalletAddress })
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      // Should contain orders created in previous tests
      if (response.body.length > 0) {
        const order = response.body[0];
        expect(order).toHaveProperty('id');
        expect(order).toHaveProperty('sessionId');
        expect(order).toHaveProperty('walletAddress');
        expect(order).toHaveProperty('status');
      }
    });

    it('should filter orders by status', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/orders/history')
        .set('X-API-Key', API_KEY)
        .query({
          walletAddress: mockWalletAddress,
          status: 'PENDING'
        })
        .expect(200);

      expect(Array.isArray(response.body)).toBe(true);
      response.body.forEach((order: any) => {
        expect(order.status).toBe('PENDING');
      });
    });
  });

  describe('Rate Limiting', () => {
    it('should enforce rate limits', async () => {
      // Make multiple requests quickly
      const requests = [];
      for (let i = 0; i < 105; i++) {
        requests.push(
          request(app.getHttpServer())
            .get('/monitoring/health')
        );
      }

      const responses = await Promise.allSettled(requests);

      // Some requests should be rate limited (status 429)
      const rateLimited = responses.filter((r: any) =>
        r.status === 'fulfilled' && r.value.status === 429
      );

      expect(rateLimited.length).toBeGreaterThan(0);
    });
  });
});
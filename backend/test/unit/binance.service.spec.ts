import { Test, TestingModule } from '@nestjs/testing';
import { BinanceService } from '../../src/services/binance/binance.service';
import { HttpService } from '@nestjs/axios';
import { ConfigService } from '@nestjs/config';
import { of, throwError } from 'rxjs';

describe('BinanceService', () => {
  let service: BinanceService;
  let httpService: HttpService;
  let configService: ConfigService;

  const mockHttpService = {
    get: jest.fn(),
    post: jest.fn()
  };

  const mockConfigService = {
    get: jest.fn((key: string) => {
      const config: any = {
        'BINANCE_API_KEY': 'test-api-key',
        'BINANCE_API_SECRET': 'test-api-secret',
        'BINANCE_API_URL': 'https://api.binance.com'
      };
      return config[key];
    })
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BinanceService,
        { provide: HttpService, useValue: mockHttpService },
        { provide: ConfigService, useValue: mockConfigService }
      ]
    }).compile();

    service = module.get<BinanceService>(BinanceService);
    httpService = module.get<HttpService>(HttpService);
    configService = module.get<ConfigService>(ConfigService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('getPrice', () => {
    it('should fetch price from Binance API', async () => {
      const mockResponse = {
        data: {
          symbol: 'ETHUSDT',
          price: '3000.00'
        }
      };

      mockHttpService.get.mockReturnValue(of(mockResponse));

      const price = await service.getPrice('ETHUSDT');

      expect(price).toBe(3000);
      expect(mockHttpService.get).toHaveBeenCalledWith(
        'https://api.binance.com/api/v3/ticker/price',
        expect.objectContaining({
          params: { symbol: 'ETHUSDT' }
        })
      );
    });

    it('should use cached price if available', async () => {
      const mockResponse = {
        data: {
          symbol: 'BTCUSDT',
          price: '45000.00'
        }
      };

      mockHttpService.get.mockReturnValue(of(mockResponse));

      // First call - should fetch from API
      const price1 = await service.getPrice('BTCUSDT');
      expect(price1).toBe(45000);

      // Second call within cache TTL - should use cache
      const price2 = await service.getPrice('BTCUSDT');
      expect(price2).toBe(45000);

      // Should only call API once
      expect(mockHttpService.get).toHaveBeenCalledTimes(1);
    });

    it('should fallback to mock price on error', async () => {
      mockHttpService.get.mockReturnValue(
        throwError(() => new Error('API Error'))
      );

      const price = await service.getPrice('ETHUSDT');

      expect(price).toBe(3000); // Mock price for ETHUSDT
    });
  });

  describe('getBookTicker', () => {
    it('should fetch order book data', async () => {
      const mockResponse = {
        data: {
          symbol: 'ETHUSDT',
          bidPrice: '2995.00',
          bidQty: '10.5',
          askPrice: '3005.00',
          askQty: '8.3'
        }
      };

      mockHttpService.get.mockReturnValue(of(mockResponse));

      const bookTicker = await service.getBookTicker('ETHUSDT');

      expect(bookTicker.bid).toBe(2995);
      expect(bookTicker.ask).toBe(3005);
      expect(bookTicker.spread).toBeCloseTo(0.333, 2);
    });

    it('should fallback to simple price on error', async () => {
      mockHttpService.get.mockImplementation((url: string) => {
        if (url.includes('bookTicker')) {
          return throwError(() => new Error('API Error'));
        }
        return of({
          data: {
            symbol: 'ETHUSDT',
            price: '3000.00'
          }
        });
      });

      const bookTicker = await service.getBookTicker('ETHUSDT');

      expect(bookTicker.bid).toBeCloseTo(2997, 0);
      expect(bookTicker.ask).toBeCloseTo(3003, 0);
      expect(bookTicker.spread).toBe(0.2);
    });
  });

  describe('createMarketOrder', () => {
    it('should create a market order', async () => {
      const mockResponse = {
        data: {
          symbol: 'ETHUSDT',
          orderId: 123456,
          status: 'FILLED',
          executedQty: '1.00000000',
          cummulativeQuoteQty: '3000.00000000',
          fills: [
            {
              price: '3000.00',
              qty: '1.00',
              commission: '0.001',
              commissionAsset: 'ETH'
            }
          ]
        }
      };

      mockHttpService.post.mockReturnValue(of(mockResponse));

      const order = await service.createMarketOrder('ETHUSDT', 'BUY', 1);

      expect(order.orderId).toBe(123456);
      expect(order.status).toBe('FILLED');
      expect(order.executedQty).toBe('1.00000000');
    });

    it('should throw error if API credentials not configured', async () => {
      mockConfigService.get.mockImplementation((key: string) => {
        if (key === 'BINANCE_API_KEY' || key === 'BINANCE_API_SECRET') {
          return '';
        }
        return 'https://api.binance.com';
      });

      await expect(
        service.createMarketOrder('ETHUSDT', 'BUY', 1)
      ).rejects.toThrow('Binance API credentials not configured');
    });
  });

  describe('getAccountBalance', () => {
    it('should fetch account balances', async () => {
      const mockResponse = {
        data: {
          balances: [
            { asset: 'USDT', free: '1000.00', locked: '0.00' },
            { asset: 'ETH', free: '5.50', locked: '0.00' },
            { asset: 'BTC', free: '0.00', locked: '0.00' }
          ]
        }
      };

      mockHttpService.get.mockReturnValue(of(mockResponse));

      const balances = await service.getAccountBalance();

      expect(balances.size).toBe(2); // Only non-zero balances
      expect(balances.get('USDT')).toBe(1000);
      expect(balances.get('ETH')).toBe(5.5);
      expect(balances.has('BTC')).toBe(false);
    });

    it('should return empty map if credentials not configured', async () => {
      mockConfigService.get.mockImplementation((key: string) => {
        if (key === 'BINANCE_API_KEY' || key === 'BINANCE_API_SECRET') {
          return '';
        }
        return 'https://api.binance.com';
      });

      const balances = await service.getAccountBalance();

      expect(balances.size).toBe(0);
    });
  });

  describe('calculateSlippage', () => {
    it('should calculate slippage for a trade', async () => {
      const mockBookTicker = {
        data: {
          symbol: 'ETHUSDT',
          bidPrice: '2995.00',
          askPrice: '3005.00'
        }
      };

      mockHttpService.get.mockReturnValue(of(mockBookTicker));

      const slippage = await service.calculateSlippage('ETHUSDT', 'BUY', 10);

      expect(slippage.expectedPrice).toBe(3005); // Ask price for buy
      expect(slippage.worstPrice).toBeCloseTo(3035.05, 2); // 1% slippage
      expect(slippage.slippageBps).toBe(100); // 1% = 100 bps
    });

    it('should calculate slippage for sell orders', async () => {
      const mockBookTicker = {
        data: {
          symbol: 'ETHUSDT',
          bidPrice: '2995.00',
          askPrice: '3005.00'
        }
      };

      mockHttpService.get.mockReturnValue(of(mockBookTicker));

      const slippage = await service.calculateSlippage('ETHUSDT', 'SELL', 10);

      expect(slippage.expectedPrice).toBe(2995); // Bid price for sell
      expect(slippage.worstPrice).toBeCloseTo(2965.05, 2); // 1% slippage
      expect(slippage.slippageBps).toBe(100);
    });
  });

  describe('getBulkPrices', () => {
    it('should fetch prices for multiple symbols', async () => {
      const mockResponse = {
        data: [
          { symbol: 'ETHUSDT', price: '3000.00' },
          { symbol: 'BTCUSDT', price: '45000.00' },
          { symbol: 'BNBUSDT', price: '350.00' }
        ]
      };

      mockHttpService.get.mockReturnValue(of(mockResponse));

      const prices = await service.getBulkPrices(['ETHUSDT', 'BTCUSDT', 'BNBUSDT']);

      expect(prices.size).toBe(3);
      expect(prices.get('ETHUSDT')).toBe(3000);
      expect(prices.get('BTCUSDT')).toBe(45000);
      expect(prices.get('BNBUSDT')).toBe(350);
    });

    it('should fallback to individual fetches on error', async () => {
      mockHttpService.get.mockImplementation((url: string, options?: any) => {
        // Fail bulk request
        if (!options?.params?.symbol) {
          return throwError(() => new Error('Bulk request failed'));
        }

        // Succeed individual requests
        const symbol = options.params.symbol;
        const prices: any = {
          'ETHUSDT': '3000.00',
          'BTCUSDT': '45000.00'
        };

        return of({
          data: {
            symbol,
            price: prices[symbol] || '1.00'
          }
        });
      });

      const prices = await service.getBulkPrices(['ETHUSDT', 'BTCUSDT']);

      expect(prices.size).toBe(2);
      expect(prices.get('ETHUSDT')).toBe(3000);
      expect(prices.get('BTCUSDT')).toBe(45000);
    });
  });
});
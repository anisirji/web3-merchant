// Test setup file
import { PrismaClient } from '@prisma/client';

// Mock Prisma client for tests
jest.mock('@prisma/client', () => {
  return {
    PrismaClient: jest.fn().mockImplementation(() => {
      return {
        $connect: jest.fn(),
        $disconnect: jest.fn(),
        aP2Session: {
          create: jest.fn(),
          findUnique: jest.fn(),
          findMany: jest.fn(),
          update: jest.fn(),
          delete: jest.fn(),
          deleteMany: jest.fn(),
        },
        quote: {
          create: jest.fn(),
          findUnique: jest.fn(),
          findMany: jest.fn(),
        },
        cart: {
          create: jest.fn(),
          findUnique: jest.fn(),
          findMany: jest.fn(),
          update: jest.fn(),
        },
        order: {
          create: jest.fn(),
          findUnique: jest.fn(),
          findMany: jest.fn(),
          update: jest.fn(),
          count: jest.fn(),
        },
        settlement: {
          create: jest.fn(),
          findUnique: jest.fn(),
          findMany: jest.fn(),
          update: jest.fn(),
          count: jest.fn(),
        },
        mandate: {
          create: jest.fn(),
          findUnique: jest.fn(),
          update: jest.fn(),
        },
        aP2Event: {
          create: jest.fn(),
        },
        apiKey: {
          create: jest.fn(),
          findUnique: jest.fn(),
          deleteMany: jest.fn(),
        },
        priceFeed: {
          create: jest.fn(),
          findMany: jest.fn(),
        },
      };
    }),
  };
});

// Set test environment variables
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = 'postgresql://test:test@localhost:5432/test';
process.env.JWT_SECRET = 'test-secret';
process.env.BINANCE_API_KEY = 'test-api-key';
process.env.BINANCE_API_SECRET = 'test-api-secret';

// Increase timeout for integration tests
jest.setTimeout(30000);

// Suppress console logs during tests
global.console = {
  ...console,
  log: jest.fn(),
  debug: jest.fn(),
  info: jest.fn(),
  warn: jest.fn(),
  error: jest.fn(),
};
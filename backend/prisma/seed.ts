import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const tokens = [
  {
    id: 'token-001',
    sku: 'BNB-NATIVE',
    name: 'Binance Coin',
    slug: 'binance-coin',
    brand: 'Native',
    price: 620.50,
    currency: 'USD',
    images: [
      'https://cryptologos.cc/logos/bnb-bnb-logo.png'
    ],
    description: 'Native token of BNB Chain. Used for gas fees, staking, and governance. BNB is the backbone of the entire BNB ecosystem, powering thousands of DeFi applications and providing utility across the Binance ecosystem.',
    shortDescription: 'BNB Chain native token for gas and governance',
    stock: 1000,
    categories: ['Native', 'Layer1', 'Gas'],
    specs: {
      network: 'BNB Chain',
      contractAddress: '0x0000000000000000000000000000000000000000',
      decimals: '18',
      tokenType: 'Native',
      marketCap: '$95B',
      circulatingSupply: '153M BNB',
      maxSupply: '200M BNB'
    },
    rating: 4.8,
    reviewCount: 1523,
    tags: ['popular', 'native', 'gas-token'],
    weight: 0
  },
  {
    id: 'token-002',
    sku: 'USDT-BEP20',
    name: 'Tether USD',
    slug: 'tether-usd',
    brand: 'Stablecoin',
    price: 1.00,
    currency: 'USD',
    images: [
      'https://cryptologos.cc/logos/tether-usdt-logo.png'
    ],
    description: 'Tether USD (USDT) is the world\'s largest stablecoin, pegged 1:1 to the US Dollar. Widely used for trading, payments, and value storage in the crypto ecosystem.',
    shortDescription: 'Dollar-pegged stablecoin for trading and payments',
    stock: 1000,
    categories: ['Stablecoin', 'BEP20', 'Trading'],
    specs: {
      network: 'BNB Chain',
      contractAddress: '0x55d398326f99059fF775485246999027B3197955',
      decimals: '18',
      tokenType: 'BEP20',
      marketCap: '$140B',
      circulatingSupply: '140B USDT',
      peg: 'USD'
    },
    rating: 4.7,
    reviewCount: 2841,
    tags: ['stablecoin', 'popular', 'trading'],
    weight: 0
  },
  {
    id: 'token-003',
    sku: 'BUSD-BEP20',
    name: 'Binance USD',
    slug: 'binance-usd',
    brand: 'Stablecoin',
    price: 1.00,
    currency: 'USD',
    images: [
      'https://cryptologos.cc/logos/binance-usd-busd-logo.png'
    ],
    description: 'Binance USD (BUSD) is a regulated stablecoin issued by Paxos and approved by the New York State Department of Financial Services. Pegged 1:1 to USD with monthly attestations.',
    shortDescription: 'Regulated USD stablecoin by Binance and Paxos',
    stock: 1000,
    categories: ['Stablecoin', 'BEP20', 'Regulated'],
    specs: {
      network: 'BNB Chain',
      contractAddress: '0xe9e7CEA3DedcA5984780Bafc599bD69ADd087D56',
      decimals: '18',
      tokenType: 'BEP20',
      marketCap: '$16B',
      circulatingSupply: '16B BUSD',
      peg: 'USD',
      issuer: 'Paxos'
    },
    rating: 4.6,
    reviewCount: 1247,
    tags: ['stablecoin', 'regulated', 'trusted'],
    weight: 0
  },
  {
    id: 'token-004',
    sku: 'CAKE-BEP20',
    name: 'PancakeSwap Token',
    slug: 'pancakeswap',
    brand: 'DeFi',
    price: 2.15,
    currency: 'USD',
    images: [
      'https://cryptologos.cc/logos/pancakeswap-cake-logo.png'
    ],
    description: 'CAKE is the native token of PancakeSwap, the leading decentralized exchange (DEX) on BNB Chain. Used for staking, farming, governance, and earning rewards on the platform.',
    shortDescription: 'PancakeSwap DEX governance and reward token',
    stock: 1000,
    categories: ['DeFi', 'DEX', 'BEP20'],
    specs: {
      network: 'BNB Chain',
      contractAddress: '0x0E09FaBB73Bd3Ade0a17ECC321fD13a19e81cE82',
      decimals: '18',
      tokenType: 'BEP20',
      marketCap: '$850M',
      circulatingSupply: '395M CAKE',
      maxSupply: 'Unlimited (deflationary)'
    },
    rating: 4.5,
    reviewCount: 892,
    tags: ['defi', 'dex', 'yield-farming'],
    weight: 0
  },
  {
    id: 'token-005',
    sku: 'XVS-BEP20',
    name: 'Venus Token',
    slug: 'venus',
    brand: 'DeFi',
    price: 7.85,
    currency: 'USD',
    images: [
      'https://cryptologos.cc/logos/venus-xvs-logo.png'
    ],
    description: 'XVS is the governance token of Venus Protocol, a decentralized lending and borrowing platform on BNB Chain. Token holders can vote on protocol changes and earn rewards.',
    shortDescription: 'Venus Protocol lending platform governance token',
    stock: 1000,
    categories: ['DeFi', 'Lending', 'BEP20'],
    specs: {
      network: 'BNB Chain',
      contractAddress: '0xcF6BB5389c92Bdda8a3747Ddb454cB7a64626C63',
      decimals: '18',
      tokenType: 'BEP20',
      marketCap: '$235M',
      circulatingSupply: '30M XVS',
      maxSupply: '30M XVS'
    },
    rating: 4.4,
    reviewCount: 456,
    tags: ['defi', 'lending', 'governance'],
    weight: 0
  }
];

async function main() {
  console.log('Starting seed...');

  // Clear existing tokens
  await prisma.token.deleteMany({});
  console.log('Cleared existing tokens');

  // Seed tokens
  for (const token of tokens) {
    await prisma.token.create({
      data: token,
    });
    console.log(`Created token: ${token.name} (${token.sku})`);
  }

  console.log('Seeding completed!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

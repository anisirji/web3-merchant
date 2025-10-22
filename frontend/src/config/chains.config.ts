// Multi-chain configuration for frontend
export enum SupportedChain {
  ETHEREUM = 'ethereum',
  BSC = 'bsc',
  POLYGON = 'polygon',
  AVALANCHE = 'avalanche',
  SOLANA = 'solana'
}

export interface ChainConfig {
  chainId: number | string;
  name: string;
  symbol: string;
  rpcUrl: string;
  explorerUrl: string;
  nativeCurrency: {
    name: string;
    symbol: string;
    decimals: number;
  };
  isEVM: boolean;
  confirmations: number;
  gasLimit?: string;
  supportedTokens: string[];
}

export const CHAIN_CONFIGS: Record<SupportedChain, ChainConfig> = {
  [SupportedChain.ETHEREUM]: {
    chainId: 1,
    name: 'Ethereum Mainnet',
    symbol: 'ETH',
    rpcUrl: process.env.REACT_APP_RPC_URL_ETHEREUM || 'https://eth-mainnet.g.alchemy.com/v2/YOUR_KEY',
    explorerUrl: 'https://etherscan.io',
    nativeCurrency: {
      name: 'Ether',
      symbol: 'ETH',
      decimals: 18
    },
    isEVM: true,
    confirmations: 12,
    gasLimit: '100000',
    supportedTokens: ['USDC', 'USDT', 'DAI', 'WETH']
  },
  [SupportedChain.BSC]: {
    chainId: 56,
    name: 'BNB Smart Chain',
    symbol: 'BNB',
    rpcUrl: process.env.REACT_APP_RPC_URL_BSC || 'https://bsc-dataseed.binance.org',
    explorerUrl: 'https://bscscan.com',
    nativeCurrency: {
      name: 'BNB',
      symbol: 'BNB',
      decimals: 18
    },
    isEVM: true,
    confirmations: 15,
    gasLimit: '100000',
    supportedTokens: ['USDC', 'USDT', 'BUSD', 'WBNB']
  },
  [SupportedChain.POLYGON]: {
    chainId: 137,
    name: 'Polygon',
    symbol: 'MATIC',
    rpcUrl: process.env.REACT_APP_RPC_URL_POLYGON || 'https://polygon-rpc.com',
    explorerUrl: 'https://polygonscan.com',
    nativeCurrency: {
      name: 'MATIC',
      symbol: 'MATIC',
      decimals: 18
    },
    isEVM: true,
    confirmations: 128,
    gasLimit: '100000',
    supportedTokens: ['USDC', 'USDT', 'DAI', 'WMATIC']
  },
  [SupportedChain.AVALANCHE]: {
    chainId: 43114,
    name: 'Avalanche C-Chain',
    symbol: 'AVAX',
    rpcUrl: process.env.REACT_APP_RPC_URL_AVALANCHE || 'https://api.avax.network/ext/bc/C/rpc',
    explorerUrl: 'https://snowtrace.io',
    nativeCurrency: {
      name: 'AVAX',
      symbol: 'AVAX',
      decimals: 18
    },
    isEVM: true,
    confirmations: 1,
    gasLimit: '100000',
    supportedTokens: ['USDC', 'USDT', 'DAI', 'WAVAX']
  },
  [SupportedChain.SOLANA]: {
    chainId: 'mainnet-beta',
    name: 'Solana',
    symbol: 'SOL',
    rpcUrl: process.env.REACT_APP_RPC_URL_SOLANA || 'https://api.mainnet-beta.solana.com',
    explorerUrl: 'https://explorer.solana.com',
    nativeCurrency: {
      name: 'SOL',
      symbol: 'SOL',
      decimals: 9
    },
    isEVM: false,
    confirmations: 31,
    supportedTokens: ['USDC', 'USDT', 'USDC-SPL']
  }
};
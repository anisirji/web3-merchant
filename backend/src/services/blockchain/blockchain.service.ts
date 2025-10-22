import { Injectable, Logger } from '@nestjs/common';
import { ethers } from 'ethers';
import { Connection, PublicKey } from '@solana/web3.js';
import { SupportedChain, CHAIN_CONFIGS } from '../../config/chains.config';

interface TransactionStatus {
  confirmed: boolean;
  confirmations: number;
  blockNumber?: number;
  status: 'pending' | 'confirmed' | 'failed';
  gasUsed?: string;
  effectiveGasPrice?: string;
}

@Injectable()
export class BlockchainService {
  private readonly logger = new Logger(BlockchainService.name);
  private providers: Map<SupportedChain, ethers.Provider | Connection> = new Map();

  constructor() {
    this.initializeProviders();
  }

  /**
   * Initialize blockchain providers for each chain
   */
  private initializeProviders() {
    for (const [chain, config] of Object.entries(CHAIN_CONFIGS)) {
      try {
        if (config.isEVM) {
          // Initialize EVM provider
          const provider = new ethers.JsonRpcProvider(config.rpcUrl);
          this.providers.set(chain as SupportedChain, provider);
        } else if (chain === SupportedChain.SOLANA) {
          // Initialize Solana connection
          const connection = new Connection(config.rpcUrl, 'confirmed');
          this.providers.set(chain as SupportedChain, connection);
        }

        this.logger.log(`Initialized provider for ${chain}`);
      } catch (error) {
        this.logger.error(`Failed to initialize provider for ${chain}:`, error);
      }
    }
  }

  /**
   * Get transaction confirmations
   */
  async getTransactionConfirmations(
    chain: SupportedChain,
    txHash: string
  ): Promise<number> {
    const provider = this.providers.get(chain);

    if (!provider) {
      throw new Error(`No provider available for ${chain}`);
    }

    try {
      if (CHAIN_CONFIGS[chain].isEVM) {
        // EVM chain
        const evmProvider = provider as ethers.Provider;
        const receipt = await evmProvider.getTransactionReceipt(txHash);

        if (!receipt) {
          return 0;
        }

        const currentBlock = await evmProvider.getBlockNumber();
        return currentBlock - receipt.blockNumber + 1;
      } else if (chain === SupportedChain.SOLANA) {
        // Solana
        const connection = provider as Connection;
        const signature = await connection.getSignatureStatus(txHash);

        if (!signature.value?.confirmationStatus) {
          return 0;
        }

        // Solana confirmation levels: processed < confirmed < finalized
        const confirmationMap: Record<string, number> = {
          'processed': 1,
          'confirmed': 15,
          'finalized': 31
        };

        return confirmationMap[signature.value.confirmationStatus] || 0;
      }

      return 0;
    } catch (error) {
      this.logger.error(`Failed to get confirmations for ${txHash} on ${chain}:`, error);
      return 0;
    }
  }

  /**
   * Get transaction status
   */
  async getTransactionStatus(
    chain: SupportedChain,
    txHash: string
  ): Promise<TransactionStatus> {
    const provider = this.providers.get(chain);

    if (!provider) {
      throw new Error(`No provider available for ${chain}`);
    }

    try {
      if (CHAIN_CONFIGS[chain].isEVM) {
        const evmProvider = provider as ethers.Provider;
        const receipt = await evmProvider.getTransactionReceipt(txHash);

        if (!receipt) {
          return {
            confirmed: false,
            confirmations: 0,
            status: 'pending'
          };
        }

        const currentBlock = await evmProvider.getBlockNumber();
        const confirmations = currentBlock - receipt.blockNumber + 1;

        return {
          confirmed: confirmations >= CHAIN_CONFIGS[chain].confirmations,
          confirmations,
          blockNumber: receipt.blockNumber,
          status: receipt.status === 1 ? 'confirmed' : 'failed',
          gasUsed: receipt.gasUsed.toString(),
          effectiveGasPrice: receipt.gasPrice?.toString()
        };
      } else if (chain === SupportedChain.SOLANA) {
        const connection = provider as Connection;
        const signature = await connection.getSignatureStatus(txHash);

        if (!signature.value) {
          return {
            confirmed: false,
            confirmations: 0,
            status: 'pending'
          };
        }

        return {
          confirmed: signature.value.confirmationStatus === 'finalized',
          confirmations: signature.value.confirmations || 0,
          status: signature.value.err ? 'failed' : 'confirmed'
        };
      }

      throw new Error(`Unsupported chain: ${chain}`);
    } catch (error) {
      this.logger.error(`Failed to get transaction status for ${txHash} on ${chain}:`, error);
      throw error;
    }
  }

  /**
   * Get wallet balance
   */
  async getBalance(
    chain: SupportedChain,
    address: string,
    tokenAddress?: string
  ): Promise<string> {
    const provider = this.providers.get(chain);

    if (!provider) {
      throw new Error(`No provider available for ${chain}`);
    }

    try {
      if (CHAIN_CONFIGS[chain].isEVM) {
        const evmProvider = provider as ethers.Provider;

        if (!tokenAddress) {
          // Native token balance
          const balance = await evmProvider.getBalance(address);
          return ethers.formatEther(balance);
        } else {
          // ERC20 token balance
          const erc20Abi = [
            'function balanceOf(address owner) view returns (uint256)'
          ];
          const contract = new ethers.Contract(tokenAddress, erc20Abi, evmProvider);
          const balance = await contract.balanceOf(address);
          return ethers.formatUnits(balance, 18); // Assuming 18 decimals
        }
      } else if (chain === SupportedChain.SOLANA) {
        const connection = provider as Connection;
        const publicKey = new PublicKey(address);

        if (!tokenAddress) {
          // SOL balance
          const balance = await connection.getBalance(publicKey);
          return (balance / 1e9).toString(); // Convert lamports to SOL
        } else {
          // SPL token balance
          // Would need @solana/spl-token for full implementation
          return '0';
        }
      }

      throw new Error(`Unsupported chain: ${chain}`);
    } catch (error) {
      this.logger.error(`Failed to get balance for ${address} on ${chain}:`, error);
      throw error;
    }
  }

  /**
   * Estimate gas for transaction
   */
  async estimateGas(
    chain: SupportedChain,
    from: string,
    to: string,
    value: string,
    data?: string
  ): Promise<{ gasLimit: string; gasPrice: string; totalCost: string }> {
    if (!CHAIN_CONFIGS[chain].isEVM) {
      // Solana has fixed fees
      return {
        gasLimit: '5000',
        gasPrice: '0.000005',
        totalCost: '0.000025'
      };
    }

    const provider = this.providers.get(chain) as ethers.Provider;

    if (!provider) {
      throw new Error(`No provider available for ${chain}`);
    }

    try {
      const tx = {
        from,
        to,
        value: ethers.parseEther(value),
        data: data || '0x'
      };

      const [gasLimit, feeData] = await Promise.all([
        provider.estimateGas(tx),
        provider.getFeeData()
      ]);

      const gasPrice = feeData.gasPrice || ethers.parseUnits('20', 'gwei');
      const totalCost = gasLimit * gasPrice;

      return {
        gasLimit: gasLimit.toString(),
        gasPrice: ethers.formatUnits(gasPrice, 'gwei'),
        totalCost: ethers.formatEther(totalCost)
      };
    } catch (error) {
      this.logger.error(`Failed to estimate gas on ${chain}:`, error);

      // Return default values
      return {
        gasLimit: '100000',
        gasPrice: '20',
        totalCost: '0.002'
      };
    }
  }

  /**
   * Send transaction (for testing/emergency use only)
   */
  async sendTransaction(
    chain: SupportedChain,
    to: string,
    value: string,
    privateKey: string
  ): Promise<string> {
    if (!CHAIN_CONFIGS[chain].isEVM) {
      throw new Error(`Transaction sending not implemented for ${chain}`);
    }

    const provider = this.providers.get(chain) as ethers.Provider;

    if (!provider) {
      throw new Error(`No provider available for ${chain}`);
    }

    try {
      const wallet = new ethers.Wallet(privateKey, provider);

      const tx = await wallet.sendTransaction({
        to,
        value: ethers.parseEther(value)
      });

      this.logger.log(`Transaction sent on ${chain}: ${tx.hash}`);
      return tx.hash;
    } catch (error) {
      this.logger.error(`Failed to send transaction on ${chain}:`, error);
      throw error;
    }
  }

  /**
   * Monitor transactions for an address
   */
  async monitorAddress(
    chain: SupportedChain,
    address: string,
    callback: (tx: any) => void
  ): Promise<void> {
    const provider = this.providers.get(chain);

    if (!provider) {
      throw new Error(`No provider available for ${chain}`);
    }

    if (CHAIN_CONFIGS[chain].isEVM) {
      const evmProvider = provider as ethers.Provider;

      // Listen for incoming transactions
      evmProvider.on('pending', async (txHash) => {
        try {
          const tx = await evmProvider.getTransaction(txHash);
          if (tx && (tx.to === address || tx.from === address)) {
            callback(tx);
          }
        } catch (error) {
          // Transaction might not be available yet
        }
      });
    } else if (chain === SupportedChain.SOLANA) {
      const connection = provider as Connection;
      const publicKey = new PublicKey(address);

      // Subscribe to account changes
      connection.onAccountChange(publicKey, (accountInfo) => {
        callback({ address, accountInfo });
      });
    }
  }

  /**
   * Get current block number
   */
  async getCurrentBlock(chain: SupportedChain): Promise<number> {
    const provider = this.providers.get(chain);

    if (!provider) {
      throw new Error(`No provider available for ${chain}`);
    }

    try {
      if (CHAIN_CONFIGS[chain].isEVM) {
        const evmProvider = provider as ethers.Provider;
        return await evmProvider.getBlockNumber();
      } else if (chain === SupportedChain.SOLANA) {
        const connection = provider as Connection;
        return await connection.getSlot();
      }

      return 0;
    } catch (error) {
      this.logger.error(`Failed to get current block for ${chain}:`, error);
      return 0;
    }
  }

  /**
   * Check if address is valid
   */
  isValidAddress(chain: SupportedChain, address: string): boolean {
    try {
      if (CHAIN_CONFIGS[chain].isEVM) {
        return ethers.isAddress(address);
      } else if (chain === SupportedChain.SOLANA) {
        new PublicKey(address);
        return true;
      }

      return false;
    } catch {
      return false;
    }
  }

  /**
   * Get network status
   */
  async getNetworkStatus(chain: SupportedChain): Promise<{
    connected: boolean;
    blockNumber: number;
    gasPrice?: string;
    networkCongestion?: 'low' | 'medium' | 'high';
  }> {
    try {
      const provider = this.providers.get(chain);

      if (!provider) {
        return { connected: false, blockNumber: 0 };
      }

      const blockNumber = await this.getCurrentBlock(chain);

      if (CHAIN_CONFIGS[chain].isEVM) {
        const evmProvider = provider as ethers.Provider;
        const feeData = await evmProvider.getFeeData();
        const gasPrice = feeData.gasPrice || BigInt(0);

        // Determine congestion based on gas price
        let congestion: 'low' | 'medium' | 'high' = 'low';
        const gasPriceGwei = Number(ethers.formatUnits(gasPrice, 'gwei'));

        if (gasPriceGwei > 100) congestion = 'high';
        else if (gasPriceGwei > 50) congestion = 'medium';

        return {
          connected: true,
          blockNumber,
          gasPrice: gasPriceGwei.toString(),
          networkCongestion: congestion
        };
      }

      return { connected: true, blockNumber };
    } catch (error) {
      this.logger.error(`Failed to get network status for ${chain}:`, error);
      return { connected: false, blockNumber: 0 };
    }
  }
}
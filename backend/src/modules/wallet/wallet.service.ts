import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { ethers } from "ethers";

export interface Balance {
  symbol: string;
  balance: string;
  decimals: number;
}

@Injectable()
export class WalletService {
  private provider: ethers.JsonRpcProvider;

  constructor(private readonly configService: ConfigService) {
    const rpcUrl = this.configService.get<string>(
      "POLYGON_RPC_URL",
      "https://polygon-rpc.com"
    );
    this.provider = new ethers.JsonRpcProvider(rpcUrl);
  }

  async getBalances(walletAddress: string): Promise<Balance[]> {
    // For MVP, return mock balances
    // In production, this would query actual blockchain balances

    const mockBalances: Balance[] = [
      {
        symbol: "MATIC",
        balance: "100.5",
        decimals: 18,
      },
      {
        symbol: "ETH",
        balance: "2.345",
        decimals: 18,
      },
      {
        symbol: "USDC",
        balance: "5000.00",
        decimals: 6,
      },
      {
        symbol: "USDT",
        balance: "3000.00",
        decimals: 6,
      },
    ];

    // In production:
    // 1. Get native balance (MATIC)
    // 2. Query ERC20 token contracts for balances
    // 3. Format with proper decimals

    return mockBalances;
  }

  async validateWalletAddress(address: string): Promise<boolean> {
    try {
      ethers.getAddress(address);
      return true;
    } catch {
      return false;
    }
  }

  async getNonce(walletAddress: string): Promise<number> {
    try {
      const nonce = await this.provider.getTransactionCount(walletAddress);
      return nonce;
    } catch {
      // Return mock nonce for development
      return Math.floor(Math.random() * 1000);
    }
  }
}

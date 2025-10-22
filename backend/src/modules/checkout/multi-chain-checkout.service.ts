import { Injectable, Logger, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { EnhancedPricingService } from '../../services/pricing/enhanced-pricing.service';
import { SupportedChain, CHAIN_CONFIGS, TOKEN_ADDRESSES } from '../../config/chains.config';
import { ethers } from 'ethers';
import * as crypto from 'crypto';

interface CheckoutRequest {
  chain: SupportedChain;
  tokenIn: string;
  tokenOut: string;
  amount: number;
  walletAddress: string;
  slippageTolerance?: number;
}

interface PaymentMandate {
  id: string;
  sessionId: string;
  chain: SupportedChain;
  tokenIn: string;
  tokenOut: string;
  amountIn: number;
  amountOut: number;
  walletAddress: string;
  targetMarket?: string;
  expectedSlippage: number;
  exchangeFees: {
    trading: number;
    network: number;
    total: number;
  };
  withdrawalInstructions?: {
    chain: string;
    address: string;
    memo?: string;
  };
  validUntil: Date;
  hash: string;
  status: 'pending' | 'signed' | 'expired';
}

@Injectable()
export class MultiChainCheckoutService {
  private readonly logger = new Logger(MultiChainCheckoutService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: EnhancedPricingService,
  ) {}

  /**
   * Create a checkout session
   */
  async createCheckout(request: CheckoutRequest): Promise<PaymentMandate> {
    // Validate chain support
    if (!CHAIN_CONFIGS[request.chain]) {
      throw new BadRequestException(`Unsupported chain: ${request.chain}`);
    }

    // Validate wallet address format
    this.validateWalletAddress(request.chain, request.walletAddress);

    // Get price quote
    const quote = await this.pricingService.getQuote(
      request.chain,
      request.tokenIn,
      request.tokenOut,
      request.amount
    );

    // Create AP2 session
    const session = await this.prisma.aP2Session.create({
      data: {
        walletAddress: request.walletAddress,
        latestStatus: 'CHECKOUT_INITIATED',
        metadata: {
          chain: request.chain,
          tokenIn: request.tokenIn,
          tokenOut: request.tokenOut,
          amount: request.amount
        }
      }
    });

    // Calculate fees
    const fees = await this.calculateFees(request.chain, request.amount, quote);

    // Determine target Binance market
    const targetMarket = this.getBinanceMarket(request.tokenIn, request.tokenOut);

    // Create payment mandate
    const mandate: PaymentMandate = {
      id: crypto.randomUUID(),
      sessionId: session.id,
      chain: request.chain,
      tokenIn: request.tokenIn,
      tokenOut: request.tokenOut,
      amountIn: request.amount,
      amountOut: quote.amountOut,
      walletAddress: request.walletAddress,
      targetMarket,
      expectedSlippage: quote.slippageBps / 100,
      exchangeFees: fees,
      withdrawalInstructions: this.getWithdrawalInstructions(request.chain),
      validUntil: quote.validUntil,
      hash: '',
      status: 'pending'
    };

    // Generate mandate hash
    mandate.hash = this.generateMandateHash(mandate);

    // Store mandate in database
    await this.prisma.mandate.create({
      data: {
        sessionId: session.id,
        type: 'PAYMENT',
        payloadJSON: mandate as any,
        hash: mandate.hash,
        status: 'PENDING',
        expiresAt: mandate.validUntil
      }
    });

    // Log event
    await this.logEvent(session.id, 'CHECKOUT_CREATED', mandate);

    return mandate;
  }

  /**
   * Prepare payment for signing
   */
  async preparePayment(sessionId: string): Promise<{
    mandate: PaymentMandate;
    signatureRequest: any;
    networkConfig: any;
  }> {
    // Get session and mandate
    const session = await this.prisma.aP2Session.findUnique({
      where: { id: sessionId },
      include: { mandates: true }
    });

    if (!session) {
      throw new BadRequestException('Session not found');
    }

    const mandateRecord = session.mandates.find(m => m.type === 'PAYMENT' && m.status === 'PENDING');
    if (!mandateRecord) {
      throw new BadRequestException('No pending payment mandate found');
    }

    const mandate = mandateRecord.payloadJSON as unknown as PaymentMandate;
    const chainConfig = CHAIN_CONFIGS[mandate.chain];

    // Prepare signature request based on chain type
    let signatureRequest: any;

    if (chainConfig.isEVM) {
      // EVM chains use EIP-712 structured signing
      signatureRequest = this.prepareEIP712Signature(mandate, chainConfig);
    } else if (mandate.chain === SupportedChain.SOLANA) {
      // Solana uses different signing mechanism
      signatureRequest = this.prepareSolanaSignature(mandate);
    }

    // Update session status
    await this.prisma.aP2Session.update({
      where: { id: sessionId },
      data: { latestStatus: 'AWAITING_SIGNATURE' }
    });

    return {
      mandate,
      signatureRequest,
      networkConfig: {
        chainId: chainConfig.chainId,
        name: chainConfig.name,
        rpcUrl: chainConfig.rpcUrl,
        explorerUrl: chainConfig.explorerUrl
      }
    };
  }

  /**
   * Confirm payment with signature
   */
  async confirmPayment(
    sessionId: string,
    signature: string
  ): Promise<{ success: boolean; orderId?: string }> {
    const session = await this.prisma.aP2Session.findUnique({
      where: { id: sessionId },
      include: { mandates: true, carts: true }
    });

    if (!session) {
      throw new BadRequestException('Session not found');
    }

    const mandateRecord = session.mandates.find(m => m.type === 'PAYMENT' && m.status === 'PENDING');
    if (!mandateRecord) {
      throw new BadRequestException('No pending payment mandate found');
    }

    // Verify signature
    const mandate = mandateRecord.payloadJSON as unknown as PaymentMandate;
    const isValid = await this.verifySignature(mandate, signature);

    if (!isValid) {
      throw new BadRequestException('Invalid signature');
    }

    // Update mandate status
    await this.prisma.mandate.update({
      where: { id: mandateRecord.id },
      data: {
        signature,
        status: 'APPROVED'
      }
    });

    // Create order
    const order = await this.prisma.order.create({
      data: {
        sessionId: session.id,
        cartId: session.carts[0]?.id || crypto.randomUUID(),
        walletAddress: mandate.walletAddress,
        status: 'PENDING'
      }
    });

    // Update session status
    await this.prisma.aP2Session.update({
      where: { id: sessionId },
      data: { latestStatus: 'PAYMENT_CONFIRMED' }
    });

    // Log event
    await this.logEvent(sessionId, 'PAYMENT_CONFIRMED', {
      orderId: order.id,
      signature
    });

    return {
      success: true,
      orderId: order.id
    };
  }

  /**
   * Validate wallet address format
   */
  private validateWalletAddress(chain: SupportedChain, address: string): void {
    const config = CHAIN_CONFIGS[chain];

    if (config.isEVM) {
      // Validate EVM address
      if (!ethers.isAddress(address)) {
        throw new BadRequestException(`Invalid ${chain} wallet address`);
      }
    } else if (chain === SupportedChain.SOLANA) {
      // Validate Solana address (base58, 32-44 chars)
      const solanaRegex = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
      if (!solanaRegex.test(address)) {
        throw new BadRequestException('Invalid Solana wallet address');
      }
    }
  }

  /**
   * Calculate fees for transaction
   */
  private async calculateFees(
    chain: SupportedChain,
    amount: number,
    quote: any
  ): Promise<any> {
    const config = CHAIN_CONFIGS[chain];
    let networkFee = 0;

    if (config.isEVM) {
      // Estimate gas price (simplified)
      networkFee = 0.001 * amount; // 0.1% estimated
    } else if (chain === SupportedChain.SOLANA) {
      networkFee = 0.00025; // Fixed SOL fee
    }

    return {
      trading: quote.exchangeFee,
      network: networkFee,
      total: quote.exchangeFee + networkFee
    };
  }

  /**
   * Get Binance market for trading pair
   */
  private getBinanceMarket(tokenIn: string, tokenOut: string): string | undefined {
    const markets: Record<string, string> = {
      'ETH-USDT': 'ETHUSDT',
      'BNB-USDT': 'BNBUSDT',
      'MATIC-USDT': 'MATICUSDT',
      'AVAX-USDT': 'AVAXUSDT',
      'SOL-USDT': 'SOLUSDT'
    };

    return markets[`${tokenIn}-${tokenOut}`];
  }

  /**
   * Get withdrawal instructions for chain
   */
  private getWithdrawalInstructions(chain: SupportedChain): any {
    const walletKey = `WITHDRAWAL_WALLET_${chain.toUpperCase()}`;
    const address = process.env[walletKey];

    if (!address) {
      return undefined;
    }

    return {
      chain: chain,
      address,
      memo: chain === SupportedChain.SOLANA ? 'MERCHANT_SETTLEMENT' : undefined
    };
  }

  /**
   * Generate hash for mandate
   */
  private generateMandateHash(mandate: PaymentMandate): string {
    const payload = JSON.stringify({
      chain: mandate.chain,
      tokenIn: mandate.tokenIn,
      tokenOut: mandate.tokenOut,
      amountIn: mandate.amountIn,
      walletAddress: mandate.walletAddress,
      validUntil: mandate.validUntil.toISOString()
    });

    return crypto
      .createHash('sha256')
      .update(payload)
      .digest('hex');
  }

  /**
   * Prepare EIP-712 signature for EVM chains
   */
  private prepareEIP712Signature(mandate: PaymentMandate, chainConfig: any): any {
    const domain = {
      name: 'Crypto Merchant',
      version: '1',
      chainId: chainConfig.chainId,
      verifyingContract: '0x0000000000000000000000000000000000000000'
    };

    const types = {
      Payment: [
        { name: 'from', type: 'address' },
        { name: 'tokenIn', type: 'address' },
        { name: 'tokenOut', type: 'address' },
        { name: 'amountIn', type: 'uint256' },
        { name: 'amountOut', type: 'uint256' },
        { name: 'deadline', type: 'uint256' }
      ]
    };

    const tokenAddresses = TOKEN_ADDRESSES[mandate.chain as SupportedChain];

    const value = {
      from: mandate.walletAddress,
      tokenIn: tokenAddresses[mandate.tokenIn] || '0x0000000000000000000000000000000000000000',
      tokenOut: tokenAddresses[mandate.tokenOut] || '0x0000000000000000000000000000000000000000',
      amountIn: ethers.parseUnits(mandate.amountIn.toString(), 18),
      amountOut: ethers.parseUnits(mandate.amountOut.toString(), 18),
      deadline: Math.floor(mandate.validUntil.getTime() / 1000)
    };

    return {
      domain,
      types,
      value
    };
  }

  /**
   * Prepare Solana signature
   */
  private prepareSolanaSignature(mandate: PaymentMandate): any {
    return {
      message: `Approve payment of ${mandate.amountIn} ${mandate.tokenIn} for ${mandate.amountOut} ${mandate.tokenOut}`,
      publicKey: mandate.walletAddress
    };
  }

  /**
   * Verify signature
   */
  private async verifySignature(mandate: PaymentMandate, signature: string): Promise<boolean> {
    // Simplified verification - in production, implement proper verification
    return signature && signature.length > 0;
  }

  /**
   * Log AP2 event
   */
  private async logEvent(sessionId: string, kind: string, data: any): Promise<void> {
    await this.prisma.aP2Event.create({
      data: {
        sessionId,
        kind,
        dataJSON: data
      }
    });
  }

  /**
   * Get checkout status
   */
  async getCheckoutStatus(sessionId: string): Promise<any> {
    const session = await this.prisma.aP2Session.findUnique({
      where: { id: sessionId },
      include: {
        mandates: true,
        orders: true,
        events: {
          orderBy: { at: 'desc' },
          take: 10
        }
      }
    });

    if (!session) {
      throw new BadRequestException('Session not found');
    }

    return {
      sessionId: session.id,
      status: session.latestStatus,
      walletAddress: session.walletAddress,
      mandates: session.mandates,
      orders: session.orders,
      recentEvents: session.events
    };
  }
}
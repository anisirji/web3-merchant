import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { PrismaService } from '../../modules/prisma/prisma.service';
import { BinanceService } from '../binance/binance.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { SupportedChain, CHAIN_CONFIGS } from '../../config/chains.config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { ConfigService } from '@nestjs/config';

enum SettlementStatus {
  PENDING = 'PENDING',
  MONITORING = 'MONITORING',
  EXECUTING_TRADE = 'EXECUTING_TRADE',
  TRADE_COMPLETED = 'TRADE_COMPLETED',
  WITHDRAWING = 'WITHDRAWING',
  COMPLETED = 'COMPLETED',
  FAILED = 'FAILED',
  RETRY = 'RETRY'
}

interface SettlementJob {
  orderId: string;
  chain: SupportedChain;
  txHash?: string;
  exchangeOrderId?: string;
  withdrawalId?: string;
  status: SettlementStatus;
  retryCount: number;
  lastError?: string;
}

@Injectable()
export class SettlementEngine implements OnModuleInit {
  private readonly logger = new Logger(SettlementEngine.name);
  private activeJobs: Map<string, SettlementJob> = new Map();
  private readonly MAX_RETRIES = 3;
  private readonly RETRY_DELAY_MS = 5000;
  private readonly SETTLEMENT_THRESHOLD: number;
  private readonly AUTO_WITHDRAWAL_ENABLED: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly binanceService: BinanceService,
    private readonly blockchainService: BlockchainService,
    private readonly configService: ConfigService,
  ) {
    this.SETTLEMENT_THRESHOLD = this.configService.get<number>('SETTLEMENT_THRESHOLD_USDC', 1000);
    this.AUTO_WITHDRAWAL_ENABLED = this.configService.get<boolean>('AUTO_WITHDRAWAL_ENABLED', false);
  }

  async onModuleInit() {
    this.logger.log('Settlement engine initialized');
    await this.resumePendingSettlements();
  }

  /**
   * Resume pending settlements on startup
   */
  private async resumePendingSettlements() {
    const pendingSettlements = await this.prisma.settlement.findMany({
      where: {
        status: {
          in: ['PENDING', 'MONITORING', 'EXECUTING_TRADE', 'RETRY']
        }
      }
    });

    for (const settlement of pendingSettlements) {
      const job: SettlementJob = {
        orderId: settlement.orderId,
        chain: settlement.chain as SupportedChain,
        txHash: settlement.txHash || undefined,
        exchangeOrderId: settlement.exchangeOrderId || undefined,
        status: settlement.status as SettlementStatus,
        retryCount: 0
      };

      this.activeJobs.set(settlement.orderId, job);
      this.logger.log(`Resumed settlement for order ${settlement.orderId}`);
    }
  }

  /**
   * Start settlement process for an order
   */
  async startSettlement(orderId: string): Promise<void> {
    try {
      // Get order details
      const order = await this.prisma.order.findUnique({
        where: { id: orderId },
        include: {
          cart: {
            include: {
              quote: true
            }
          },
          session: true
        }
      });

      if (!order) {
        throw new Error(`Order ${orderId} not found`);
      }

      // Extract chain from session metadata
      const metadata = order.session.metadata as any;
      const chain = metadata.chain as SupportedChain;

      // Create settlement record
      const settlement = await this.prisma.settlement.create({
        data: {
          orderId,
          chain,
          status: SettlementStatus.PENDING,
          amountIn: order.cart?.quote?.amountIn || 0,
          amountOut: order.cart?.quote?.amountOut || 0,
          fees: {
            trading: order.cart?.quote?.exchangeFee || 0,
            network: 0,
            total: 0
          }
        }
      });

      // Create job
      const job: SettlementJob = {
        orderId,
        chain,
        status: SettlementStatus.PENDING,
        retryCount: 0
      };

      this.activeJobs.set(orderId, job);

      // Start monitoring
      await this.monitorTransaction(job);

    } catch (error) {
      this.logger.error(`Failed to start settlement for ${orderId}:`, error);
      await this.handleSettlementError(orderId, error as Error);
    }
  }

  /**
   * Monitor on-chain transaction
   */
  private async monitorTransaction(job: SettlementJob): Promise<void> {
    try {
      job.status = SettlementStatus.MONITORING;
      await this.updateSettlementStatus(job);

      // Get transaction status
      const order = await this.prisma.order.findUnique({
        where: { id: job.orderId }
      });

      if (!order?.txHash) {
        // Wait for transaction hash
        setTimeout(() => this.monitorTransaction(job), 5000);
        return;
      }

      job.txHash = order.txHash;

      // Monitor based on chain type
      const chainConfig = CHAIN_CONFIGS[job.chain];
      const confirmations = await this.blockchainService.getTransactionConfirmations(
        job.chain,
        job.txHash
      );

      if (confirmations >= chainConfig.confirmations) {
        // Transaction confirmed, proceed to trade
        await this.executeTrade(job);
      } else {
        // Continue monitoring
        setTimeout(() => this.monitorTransaction(job), 5000);
      }

    } catch (error) {
      this.logger.error(`Transaction monitoring failed for ${job.orderId}:`, error);
      await this.handleJobError(job, error as Error);
    }
  }

  /**
   * Execute trade on Binance
   */
  private async executeTrade(job: SettlementJob): Promise<void> {
    try {
      job.status = SettlementStatus.EXECUTING_TRADE;
      await this.updateSettlementStatus(job);

      // Get order details
      const order = await this.prisma.order.findUnique({
        where: { id: job.orderId },
        include: {
          cart: {
            include: {
              quote: true
            }
          }
        }
      });

      if (!order?.cart?.quote) {
        throw new Error('Quote not found for order');
      }

      const quote = order.cart.quote;

      // Determine trading pair
      const symbol = `${quote.tokenIn}${quote.tokenOut}`.toUpperCase();

      // Execute market order
      const binanceOrder = await this.binanceService.createMarketOrder(
        symbol,
        'SELL', // Selling incoming token
        quote.amountIn
      );

      job.exchangeOrderId = binanceOrder.orderId.toString();

      // Update settlement with exchange order ID
      await this.prisma.settlement.update({
        where: { orderId: job.orderId },
        data: {
          exchangeOrderId: job.exchangeOrderId,
          status: SettlementStatus.TRADE_COMPLETED
        }
      });

      job.status = SettlementStatus.TRADE_COMPLETED;

      // Check if auto-withdrawal is enabled
      if (this.AUTO_WITHDRAWAL_ENABLED) {
        await this.processWithdrawal(job);
      } else {
        await this.completeSettlement(job);
      }

    } catch (error) {
      this.logger.error(`Trade execution failed for ${job.orderId}:`, error);
      await this.handleJobError(job, error as Error);
    }
  }

  /**
   * Process withdrawal to merchant wallet
   */
  private async processWithdrawal(job: SettlementJob): Promise<void> {
    try {
      job.status = SettlementStatus.WITHDRAWING;
      await this.updateSettlementStatus(job);

      // Get settlement details
      const settlement = await this.prisma.settlement.findUnique({
        where: { orderId: job.orderId }
      });

      if (!settlement) {
        throw new Error('Settlement not found');
      }

      // Check if amount meets threshold
      if (settlement.amountOut < this.SETTLEMENT_THRESHOLD) {
        this.logger.log(`Amount ${settlement.amountOut} below threshold ${this.SETTLEMENT_THRESHOLD}, skipping withdrawal`);
        await this.completeSettlement(job);
        return;
      }

      // Get withdrawal address
      const withdrawalAddress = this.getWithdrawalAddress(job.chain);
      if (!withdrawalAddress) {
        throw new Error(`No withdrawal address configured for ${job.chain}`);
      }

      // Initiate withdrawal
      const withdrawal = await this.binanceService.withdraw(
        'USDC', // Assuming settlement in USDC
        this.getNetworkName(job.chain),
        withdrawalAddress,
        settlement.amountOut
      );

      job.withdrawalId = withdrawal.id;

      // Update settlement
      await this.prisma.settlement.update({
        where: { orderId: job.orderId },
        data: {
          withdrawalId: job.withdrawalId,
          status: SettlementStatus.WITHDRAWING
        }
      });

      // Monitor withdrawal status
      await this.monitorWithdrawal(job);

    } catch (error) {
      this.logger.error(`Withdrawal failed for ${job.orderId}:`, error);
      await this.handleJobError(job, error as Error);
    }
  }

  /**
   * Monitor withdrawal status
   */
  private async monitorWithdrawal(job: SettlementJob): Promise<void> {
    // In production, implement withdrawal status checking via Binance API
    // For now, simulate completion after delay
    setTimeout(async () => {
      await this.completeSettlement(job);
    }, 30000); // 30 seconds
  }

  /**
   * Complete settlement
   */
  private async completeSettlement(job: SettlementJob): Promise<void> {
    try {
      job.status = SettlementStatus.COMPLETED;

      // Update settlement
      await this.prisma.settlement.update({
        where: { orderId: job.orderId },
        data: {
          status: SettlementStatus.COMPLETED,
          updatedAt: new Date()
        }
      });

      // Update order status
      await this.prisma.order.update({
        where: { id: job.orderId },
        data: {
          status: 'CONFIRMED',
          settledAt: new Date()
        }
      });

      // Log completion event
      await this.logSettlementEvent(job.orderId, 'SETTLEMENT_COMPLETED', {
        chain: job.chain,
        txHash: job.txHash,
        exchangeOrderId: job.exchangeOrderId,
        withdrawalId: job.withdrawalId
      });

      // Remove from active jobs
      this.activeJobs.delete(job.orderId);

      this.logger.log(`Settlement completed for order ${job.orderId}`);

    } catch (error) {
      this.logger.error(`Failed to complete settlement for ${job.orderId}:`, error);
      await this.handleJobError(job, error as Error);
    }
  }

  /**
   * Handle settlement errors
   */
  private async handleSettlementError(orderId: string, error: Error): Promise<void> {
    await this.prisma.settlement.update({
      where: { orderId },
      data: {
        status: SettlementStatus.FAILED,
        errorReason: error.message
      }
    });

    await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: 'FAILED',
        errorReason: error.message
      }
    });
  }

  /**
   * Handle job errors with retry logic
   */
  private async handleJobError(job: SettlementJob, error: Error): Promise<void> {
    job.lastError = error.message;
    job.retryCount++;

    if (job.retryCount <= this.MAX_RETRIES) {
      job.status = SettlementStatus.RETRY;
      await this.updateSettlementStatus(job);

      // Retry with exponential backoff
      const delay = this.RETRY_DELAY_MS * Math.pow(2, job.retryCount - 1);
      setTimeout(() => this.retrySettlement(job), delay);

      this.logger.log(`Retrying settlement for ${job.orderId} (attempt ${job.retryCount}/${this.MAX_RETRIES})`);
    } else {
      // Max retries exceeded
      job.status = SettlementStatus.FAILED;
      await this.updateSettlementStatus(job);
      await this.handleSettlementError(job.orderId, error);

      this.activeJobs.delete(job.orderId);
      this.logger.error(`Settlement failed after ${this.MAX_RETRIES} retries for ${job.orderId}`);
    }
  }

  /**
   * Retry settlement based on current status
   */
  private async retrySettlement(job: SettlementJob): Promise<void> {
    switch (job.status) {
      case SettlementStatus.MONITORING:
        await this.monitorTransaction(job);
        break;
      case SettlementStatus.EXECUTING_TRADE:
        await this.executeTrade(job);
        break;
      case SettlementStatus.WITHDRAWING:
        await this.processWithdrawal(job);
        break;
      default:
        await this.startSettlement(job.orderId);
    }
  }

  /**
   * Update settlement status in database
   */
  private async updateSettlementStatus(job: SettlementJob): Promise<void> {
    await this.prisma.settlement.update({
      where: { orderId: job.orderId },
      data: {
        status: job.status,
        errorReason: job.lastError
      }
    });
  }

  /**
   * Get withdrawal address for chain
   */
  private getWithdrawalAddress(chain: SupportedChain): string | null {
    const key = `WITHDRAWAL_WALLET_${chain.toUpperCase()}`;
    return process.env[key] || null;
  }

  /**
   * Get network name for Binance withdrawal
   */
  private getNetworkName(chain: SupportedChain): string {
    const networkMap: Record<SupportedChain, string> = {
      [SupportedChain.ETHEREUM]: 'ETH',
      [SupportedChain.BSC]: 'BSC',
      [SupportedChain.POLYGON]: 'MATIC',
      [SupportedChain.AVALANCHE]: 'AVAXC',
      [SupportedChain.SOLANA]: 'SOL'
    };

    return networkMap[chain];
  }

  /**
   * Log settlement event
   */
  private async logSettlementEvent(orderId: string, event: string, data: any): Promise<void> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: { sessionId: true }
    });

    if (order?.sessionId) {
      await this.prisma.aP2Event.create({
        data: {
          sessionId: order.sessionId,
          kind: event,
          dataJSON: data
        }
      });
    }
  }

  /**
   * Get settlement status for an order
   */
  async getSettlementStatus(orderId: string): Promise<any> {
    const settlement = await this.prisma.settlement.findUnique({
      where: { orderId }
    });

    const job = this.activeJobs.get(orderId);

    return {
      settlement,
      job: job ? {
        status: job.status,
        retryCount: job.retryCount,
        lastError: job.lastError
      } : null
    };
  }

  /**
   * Process settlements periodically
   */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async processSettlementQueue() {
    // Check for stuck settlements
    const stuckSettlements = await this.prisma.settlement.findMany({
      where: {
        status: {
          in: ['PENDING', 'MONITORING', 'EXECUTING_TRADE']
        },
        updatedAt: {
          lt: new Date(Date.now() - 5 * 60 * 1000) // 5 minutes old
        }
      }
    });

    for (const settlement of stuckSettlements) {
      if (!this.activeJobs.has(settlement.orderId)) {
        this.logger.warn(`Found stuck settlement ${settlement.orderId}, restarting...`);
        await this.startSettlement(settlement.orderId);
      }
    }
  }

  /**
   * Check and process withdrawal batch
   */
  @Cron(CronExpression.EVERY_5_MINUTES)
  async processWithdrawalBatch() {
    if (!this.AUTO_WITHDRAWAL_ENABLED) {
      return;
    }

    // Get completed trades awaiting withdrawal
    const pendingWithdrawals = await this.prisma.settlement.findMany({
      where: {
        status: SettlementStatus.TRADE_COMPLETED,
        withdrawalId: null
      }
    });

    // Group by chain and check thresholds
    const withdrawalsByChain = new Map<SupportedChain, number>();

    for (const settlement of pendingWithdrawals) {
      const chain = settlement.chain as SupportedChain;
      const current = withdrawalsByChain.get(chain) || 0;
      withdrawalsByChain.set(chain, current + settlement.amountOut);
    }

    // Process withdrawals that meet threshold
    for (const [chain, totalAmount] of withdrawalsByChain.entries()) {
      if (totalAmount >= this.SETTLEMENT_THRESHOLD) {
        this.logger.log(`Processing batch withdrawal for ${chain}: ${totalAmount} USDC`);
        // Implement batch withdrawal logic here
      }
    }
  }
}
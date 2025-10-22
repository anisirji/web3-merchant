import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../modules/prisma/prisma.service';
import { BlockchainService } from '../blockchain/blockchain.service';
import { BinanceService } from '../binance/binance.service';
import { SupportedChain } from '../../config/chains.config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConfigService } from '@nestjs/config';

export interface SystemMetrics {
  timestamp: Date;
  activeOrders: number;
  pendingSettlements: number;
  completedSettlements24h: number;
  failedSettlements24h: number;
  totalVolume24h: number;
  averageSettlementTime: number;
  chainHealth: Record<string, ChainHealth>;
  exchangeHealth: ExchangeHealth;
  alerts: Alert[];
}

interface ChainHealth {
  chain: string;
  connected: boolean;
  blockNumber: number;
  gasPrice?: string;
  congestion?: 'low' | 'medium' | 'high';
  lastChecked: Date;
  responseTime: number;
}

interface ExchangeHealth {
  binance: {
    connected: boolean;
    tradingEnabled: boolean;
    withdrawalEnabled: boolean;
    balance: Record<string, number>;
    lastChecked: Date;
  };
}

interface Alert {
  id: string;
  severity: 'info' | 'warning' | 'error' | 'critical';
  type: string;
  message: string;
  timestamp: Date;
  resolved: boolean;
}

@Injectable()
export class MonitoringService {
  private readonly logger = new Logger(MonitoringService.name);
  private metrics: SystemMetrics;
  private alerts: Map<string, Alert> = new Map();
  private performanceMetrics: Map<string, number[]> = new Map();

  constructor(
    private readonly prisma: PrismaService,
    private readonly blockchainService: BlockchainService,
    private readonly binanceService: BinanceService,
    private readonly eventEmitter: EventEmitter2,
    private readonly configService: ConfigService,
  ) {
    this.initializeMetrics();
  }

  /**
   * Initialize system metrics
   */
  private initializeMetrics() {
    this.metrics = {
      timestamp: new Date(),
      activeOrders: 0,
      pendingSettlements: 0,
      completedSettlements24h: 0,
      failedSettlements24h: 0,
      totalVolume24h: 0,
      averageSettlementTime: 0,
      chainHealth: {},
      exchangeHealth: {
        binance: {
          connected: false,
          tradingEnabled: false,
          withdrawalEnabled: false,
          balance: {},
          lastChecked: new Date()
        }
      },
      alerts: []
    };
  }

  /**
   * Collect system metrics
   */
  @Cron(CronExpression.EVERY_30_SECONDS)
  async collectMetrics() {
    try {
      const start = Date.now();

      // Collect order metrics
      await this.collectOrderMetrics();

      // Collect settlement metrics
      await this.collectSettlementMetrics();

      // Check chain health
      await this.checkChainHealth();

      // Check exchange health
      await this.checkExchangeHealth();

      // Process alerts
      this.processAlerts();

      // Update timestamp
      this.metrics.timestamp = new Date();

      // Record performance
      const duration = Date.now() - start;
      this.recordPerformance('metrics_collection', duration);

      // Emit metrics event
      this.eventEmitter.emit('metrics.updated', this.metrics);

      this.logger.debug(`Metrics collected in ${duration}ms`);
    } catch (error) {
      this.logger.error('Failed to collect metrics:', error);
      this.createAlert('critical', 'METRICS_COLLECTION_FAILED', error.message);
    }
  }

  /**
   * Collect order metrics
   */
  private async collectOrderMetrics() {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Active orders
    const activeOrders = await this.prisma.order.count({
      where: {
        status: {
          in: ['PENDING', 'CONFIRMING']
        }
      }
    });

    // 24h volume
    const completedOrders = await this.prisma.order.findMany({
      where: {
        status: 'CONFIRMED',
        settledAt: {
          gte: yesterday
        }
      },
      include: {
        cart: {
          include: {
            quote: true
          }
        }
      }
    });

    const totalVolume = completedOrders.reduce((sum, order) => {
      return sum + (order.cart?.quote?.amountIn || 0);
    }, 0);

    this.metrics.activeOrders = activeOrders;
    this.metrics.totalVolume24h = totalVolume;
  }

  /**
   * Collect settlement metrics
   */
  private async collectSettlementMetrics() {
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    // Pending settlements
    const pendingSettlements = await this.prisma.settlement.count({
      where: {
        status: {
          in: ['PENDING', 'MONITORING', 'EXECUTING_TRADE', 'WITHDRAWING']
        }
      }
    });

    // Completed settlements (24h)
    const completedSettlements = await this.prisma.settlement.count({
      where: {
        status: 'COMPLETED',
        updatedAt: {
          gte: yesterday
        }
      }
    });

    // Failed settlements (24h)
    const failedSettlements = await this.prisma.settlement.count({
      where: {
        status: 'FAILED',
        updatedAt: {
          gte: yesterday
        }
      }
    });

    // Average settlement time
    const recentSettlements = await this.prisma.settlement.findMany({
      where: {
        status: 'COMPLETED',
        updatedAt: {
          gte: yesterday
        }
      },
      select: {
        createdAt: true,
        updatedAt: true
      }
    });

    const avgTime = recentSettlements.reduce((sum, s) => {
      const duration = s.updatedAt.getTime() - s.createdAt.getTime();
      return sum + duration;
    }, 0) / (recentSettlements.length || 1);

    this.metrics.pendingSettlements = pendingSettlements;
    this.metrics.completedSettlements24h = completedSettlements;
    this.metrics.failedSettlements24h = failedSettlements;
    this.metrics.averageSettlementTime = avgTime / 1000; // Convert to seconds

    // Create alerts for anomalies
    if (pendingSettlements > 10) {
      this.createAlert('warning', 'HIGH_PENDING_SETTLEMENTS',
        `${pendingSettlements} settlements pending`);
    }

    if (failedSettlements > 5) {
      this.createAlert('error', 'HIGH_FAILURE_RATE',
        `${failedSettlements} settlements failed in last 24h`);
    }
  }

  /**
   * Check blockchain health
   */
  private async checkChainHealth() {
    const chains = Object.values(SupportedChain);

    for (const chain of chains) {
      const start = Date.now();

      try {
        const status = await this.blockchainService.getNetworkStatus(chain);
        const responseTime = Date.now() - start;

        this.metrics.chainHealth[chain] = {
          chain,
          connected: status.connected,
          blockNumber: status.blockNumber,
          gasPrice: status.gasPrice,
          congestion: status.networkCongestion,
          lastChecked: new Date(),
          responseTime
        };

        // Alert on high gas or congestion
        if (status.networkCongestion === 'high') {
          this.createAlert('warning', `${chain}_HIGH_CONGESTION`,
            `High network congestion on ${chain}`);
        }

        // Alert on slow response
        if (responseTime > 5000) {
          this.createAlert('warning', `${chain}_SLOW_RESPONSE`,
            `Slow RPC response from ${chain}: ${responseTime}ms`);
        }

        // Alert on disconnection
        if (!status.connected) {
          this.createAlert('error', `${chain}_DISCONNECTED`,
            `Failed to connect to ${chain} network`);
        }

      } catch (error) {
        this.logger.error(`Failed to check ${chain} health:`, error);

        this.metrics.chainHealth[chain] = {
          chain,
          connected: false,
          blockNumber: 0,
          lastChecked: new Date(),
          responseTime: Date.now() - start
        };

        this.createAlert('error', `${chain}_HEALTH_CHECK_FAILED`,
          `Health check failed for ${chain}: ${error.message}`);
      }
    }
  }

  /**
   * Check exchange health
   */
  private async checkExchangeHealth() {
    try {
      // Check Binance connectivity
      const balance = await this.binanceService.getAccountBalance();

      this.metrics.exchangeHealth.binance = {
        connected: balance.size > 0,
        tradingEnabled: true, // Would check actual trading permissions
        withdrawalEnabled: this.configService.get('AUTO_WITHDRAWAL_ENABLED', false),
        balance: Object.fromEntries(balance),
        lastChecked: new Date()
      };

      // Alert on low balances
      const usdcBalance = balance.get('USDC') || 0;
      if (usdcBalance < 100) {
        this.createAlert('warning', 'LOW_USDC_BALANCE',
          `Low USDC balance on Binance: ${usdcBalance}`);
      }

    } catch (error) {
      this.logger.error('Failed to check Binance health:', error);

      this.metrics.exchangeHealth.binance = {
        connected: false,
        tradingEnabled: false,
        withdrawalEnabled: false,
        balance: {},
        lastChecked: new Date()
      };

      this.createAlert('critical', 'BINANCE_DISCONNECTED',
        'Failed to connect to Binance API');
    }
  }

  /**
   * Create or update alert
   */
  private createAlert(
    severity: 'info' | 'warning' | 'error' | 'critical',
    type: string,
    message: string
  ) {
    const alertId = `${type}_${Date.now()}`;

    const alert: Alert = {
      id: alertId,
      severity,
      type,
      message,
      timestamp: new Date(),
      resolved: false
    };

    this.alerts.set(alertId, alert);

    // Emit alert event
    this.eventEmitter.emit('alert.created', alert);

    // Send notifications for critical alerts
    if (severity === 'critical') {
      this.sendCriticalAlertNotification(alert);
    }

    // Log alert
    const logMethod = severity === 'error' || severity === 'critical' ? 'error' : 'warn';
    this.logger[logMethod](`[${severity.toUpperCase()}] ${type}: ${message}`);
  }

  /**
   * Process and clean up alerts
   */
  private processAlerts() {
    const activeAlerts = Array.from(this.alerts.values())
      .filter(alert => !alert.resolved)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime())
      .slice(0, 50); // Keep last 50 active alerts

    this.metrics.alerts = activeAlerts;

    // Clean up old resolved alerts
    const cutoff = Date.now() - 60 * 60 * 1000; // 1 hour
    for (const [id, alert] of this.alerts.entries()) {
      if (alert.resolved && alert.timestamp.getTime() < cutoff) {
        this.alerts.delete(id);
      }
    }
  }

  /**
   * Send critical alert notification
   */
  private async sendCriticalAlertNotification(alert: Alert) {
    // Implement notification logic (Telegram, Slack, email, etc.)
    this.logger.error(`CRITICAL ALERT: ${alert.message}`);

    // Store in database for audit
    await this.prisma.aP2Event.create({
      data: {
        sessionId: 'SYSTEM',
        kind: 'CRITICAL_ALERT',
        dataJSON: alert as any
      }
    });
  }

  /**
   * Record performance metrics
   */
  private recordPerformance(operation: string, duration: number) {
    if (!this.performanceMetrics.has(operation)) {
      this.performanceMetrics.set(operation, []);
    }

    const metrics = this.performanceMetrics.get(operation)!;
    metrics.push(duration);

    // Keep last 100 measurements
    if (metrics.length > 100) {
      metrics.shift();
    }
  }

  /**
   * Get current system metrics
   */
  getMetrics(): SystemMetrics {
    return this.metrics;
  }

  /**
   * Get performance statistics
   */
  getPerformanceStats(operation: string): {
    avg: number;
    min: number;
    max: number;
    p95: number;
  } | null {
    const metrics = this.performanceMetrics.get(operation);

    if (!metrics || metrics.length === 0) {
      return null;
    }

    const sorted = [...metrics].sort((a, b) => a - b);
    const avg = metrics.reduce((a, b) => a + b, 0) / metrics.length;
    const p95Index = Math.floor(metrics.length * 0.95);

    return {
      avg,
      min: sorted[0],
      max: sorted[sorted.length - 1],
      p95: sorted[p95Index]
    };
  }

  /**
   * Resolve alert
   */
  resolveAlert(alertId: string) {
    const alert = this.alerts.get(alertId);
    if (alert) {
      alert.resolved = true;
      this.eventEmitter.emit('alert.resolved', alert);
    }
  }

  /**
   * Get system health status
   */
  getHealthStatus(): {
    status: 'healthy' | 'degraded' | 'unhealthy';
    issues: string[];
  } {
    const issues: string[] = [];

    // Check chain connectivity
    for (const [chain, health] of Object.entries(this.metrics.chainHealth)) {
      if (!health.connected) {
        issues.push(`${chain} disconnected`);
      }
    }

    // Check exchange connectivity
    if (!this.metrics.exchangeHealth.binance.connected) {
      issues.push('Binance API disconnected');
    }

    // Check failure rate
    const failureRate = this.metrics.failedSettlements24h /
      (this.metrics.completedSettlements24h + this.metrics.failedSettlements24h || 1);

    if (failureRate > 0.1) {
      issues.push(`High failure rate: ${(failureRate * 100).toFixed(1)}%`);
    }

    // Check pending settlements
    if (this.metrics.pendingSettlements > 20) {
      issues.push(`${this.metrics.pendingSettlements} settlements pending`);
    }

    // Determine overall status
    let status: 'healthy' | 'degraded' | 'unhealthy' = 'healthy';

    if (issues.length > 0 && issues.length <= 2) {
      status = 'degraded';
    } else if (issues.length > 2) {
      status = 'unhealthy';
    }

    return { status, issues };
  }

  /**
   * Export metrics for external monitoring
   */
  async exportMetrics(): Promise<string> {
    // Prometheus format export
    const lines: string[] = [
      '# HELP crypto_merchant_active_orders Number of active orders',
      '# TYPE crypto_merchant_active_orders gauge',
      `crypto_merchant_active_orders ${this.metrics.activeOrders}`,
      '',
      '# HELP crypto_merchant_pending_settlements Number of pending settlements',
      '# TYPE crypto_merchant_pending_settlements gauge',
      `crypto_merchant_pending_settlements ${this.metrics.pendingSettlements}`,
      '',
      '# HELP crypto_merchant_volume_24h Total volume in last 24 hours',
      '# TYPE crypto_merchant_volume_24h gauge',
      `crypto_merchant_volume_24h ${this.metrics.totalVolume24h}`,
      '',
      '# HELP crypto_merchant_settlement_time_avg Average settlement time in seconds',
      '# TYPE crypto_merchant_settlement_time_avg gauge',
      `crypto_merchant_settlement_time_avg ${this.metrics.averageSettlementTime}`,
    ];

    // Add chain metrics
    for (const [chain, health] of Object.entries(this.metrics.chainHealth)) {
      lines.push(
        `# HELP crypto_merchant_chain_connected Chain connection status`,
        `# TYPE crypto_merchant_chain_connected gauge`,
        `crypto_merchant_chain_connected{chain="${chain}"} ${health.connected ? 1 : 0}`,
        ''
      );

      if (health.responseTime) {
        lines.push(
          `# HELP crypto_merchant_chain_response_time Chain RPC response time`,
          `# TYPE crypto_merchant_chain_response_time gauge`,
          `crypto_merchant_chain_response_time{chain="${chain}"} ${health.responseTime}`,
          ''
        );
      }
    }

    return lines.join('\n');
  }
}
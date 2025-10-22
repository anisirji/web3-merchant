import { Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { MonitoringService } from '../../services/monitoring/monitoring.service';
import { ApiKeyGuard } from '../../common/guards/api-key.guard';

@ApiTags('Monitoring')
@Controller('monitoring')
export class MonitoringController {
  constructor(
    private readonly monitoringService: MonitoringService
  ) {}

  @Get('health')
  @ApiOperation({ summary: 'Get system health status' })
  @ApiResponse({ status: 200, description: 'Health status retrieved' })
  getHealth() {
    return this.monitoringService.getHealthStatus();
  }

  @Get('metrics')
  @UseGuards(ApiKeyGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get system metrics' })
  @ApiResponse({ status: 200, description: 'Metrics retrieved' })
  getMetrics() {
    return this.monitoringService.getMetrics();
  }

  @Get('metrics/export')
  @ApiOperation({ summary: 'Export metrics in Prometheus format' })
  @ApiResponse({ status: 200, description: 'Metrics exported' })
  async exportMetrics() {
    const metrics = await this.monitoringService.exportMetrics();
    return {
      contentType: 'text/plain',
      data: metrics
    };
  }

  @Get('performance/:operation')
  @UseGuards(ApiKeyGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Get performance statistics for an operation' })
  @ApiResponse({ status: 200, description: 'Performance stats retrieved' })
  getPerformanceStats(@Param('operation') operation: string) {
    return this.monitoringService.getPerformanceStats(operation);
  }

  @Post('alerts/:alertId/resolve')
  @UseGuards(ApiKeyGuard)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Resolve an alert' })
  @ApiResponse({ status: 200, description: 'Alert resolved' })
  resolveAlert(@Param('alertId') alertId: string) {
    this.monitoringService.resolveAlert(alertId);
    return { success: true, message: `Alert ${alertId} resolved` };
  }
}
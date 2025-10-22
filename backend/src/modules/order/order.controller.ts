import { Controller, UseGuards, Get, Param } from '@nestjs/common';
import { ApiTags, ApiSecurity, ApiOperation, ApiResponse, ApiParam } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';import { OrderService } from './order.service';

@ApiTags('orders')
@ApiSecurity('api-key')
@UseGuards(AuthGuard('api-key'))@Controller('api/orders')
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  @Get(':orderId')
  @ApiOperation({
    summary: 'Get order details',
    description: 'Returns order status and settlement information'
  })
  @ApiParam({ name: 'orderId', description: 'Order ID' })
  @ApiResponse({
    status: 200,
    description: 'Order details',
    schema: {
      type: 'object',
      properties: {
        id: { type: 'string' },
        sessionId: { type: 'string' },
        cartId: { type: 'string' },
        walletAddress: { type: 'string' },
        status: { type: 'string' },
        txHash: { type: 'string', nullable: true },
        fills: { type: 'object', nullable: true },
        settledAt: { type: 'string', nullable: true },
        createdAt: { type: 'string' },
        updatedAt: { type: 'string' }
      }
    }
  })
  @ApiResponse({ status: 404, description: 'Order not found' })
  async getOrder(@Param('orderId') orderId: string) {
    const order = await this.orderService.getOrderById(orderId);

    return {
      id: order.id,
      sessionId: order.sessionId,
      cartId: order.cartId,
      walletAddress: order.walletAddress,
      status: order.status,
      txHash: order.txHash,
      fills: order.fills,
      settledAt: order.settledAt?.toISOString(),
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }
}
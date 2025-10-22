import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class OrdersService {
  constructor(private prisma: PrismaService) {}

  async getOrder(orderId: string) {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
    });

    if (!order) {
      return null;
    }

    return {
      orderId: order.id,
      status: order.status,
      items: order.items,
      total: order.total,
      currency: order.currency,
      walletAddress: order.walletAddress,
      transactionHash: order.transactionHash,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    };
  }
}

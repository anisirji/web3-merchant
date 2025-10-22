import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Order } from '@prisma/client';

@Injectable()
export class OrderService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrderById(orderId: string): Promise<Order> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        cart: {
          include: {
            quote: true,
          },
        },
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async getOrdersByWallet(walletAddress: string): Promise<Order[]> {
    return this.prisma.order.findMany({
      where: { walletAddress },
      orderBy: { createdAt: 'desc' },
      include: {
        cart: {
          include: {
            quote: true,
          },
        },
      },
    });
  }

  async getOrdersBySession(sessionId: string): Promise<Order[]> {
    return this.prisma.order.findMany({
      where: { sessionId },
      orderBy: { createdAt: 'desc' },
      include: {
        cart: {
          include: {
            quote: true,
          },
        },
      },
    });
  }
}
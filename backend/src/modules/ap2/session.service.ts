import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AP2Session, AP2Event } from '@prisma/client';
import { SessionStatus, AP2SessionSnapshot } from '../../types/ap2.types';

@Injectable()
export class SessionService {
  private readonly merchantId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
  ) {
    this.merchantId = this.configService.get<string>('MERCHANT_ID', '');
  }

  async getOrCreateSession(sessionId: string): Promise<AP2Session> {
    let session = await this.prisma.aP2Session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      session = await this.prisma.aP2Session.create({
        data: {
          id: sessionId,
          merchantId: this.merchantId,
          latestStatus: SessionStatus.INITIALIZED,
          metadata: {},
        },
      });

      await this.addEvent(sessionId, 'SESSION_CREATED', {
        status: SessionStatus.INITIALIZED,
      });
    }

    return session;
  }

  async getSession(sessionId: string): Promise<AP2Session> {
    const session = await this.prisma.aP2Session.findUnique({
      where: { id: sessionId },
    });

    if (!session) {
      throw new NotFoundException(`Session ${sessionId} not found`);
    }

    return session;
  }

  async updateSessionStatus(
    sessionId: string,
    status: SessionStatus,
    metadata?: any,
  ): Promise<AP2Session> {
    const session = await this.prisma.aP2Session.update({
      where: { id: sessionId },
      data: {
        latestStatus: status,
        metadata: metadata ? metadata : undefined,
      },
    });

    await this.addEvent(sessionId, 'STATUS_CHANGED', { status, metadata });

    return session;
  }

  async addEvent(sessionId: string, kind: string, data: any): Promise<AP2Event> {
    return this.prisma.aP2Event.create({
      data: {
        sessionId,
        kind,
        dataJSON: data,
      },
    });
  }

  async getSessionSnapshot(sessionId: string): Promise<AP2SessionSnapshot> {
    const session = await this.prisma.aP2Session.findUnique({
      where: { id: sessionId },
      include: {
        mandates: true,
        events: {
          orderBy: { at: 'asc' },
        },
        orders: {
          take: 1,
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!session) {
      throw new NotFoundException(`Session ${sessionId} not found`);
    }

    // Organize mandates by type
    const intentMandate = session.mandates.find(m => m.type === 'INTENT');
    const cartMandate = session.mandates.find(m => m.type === 'CART');
    const paymentMandate = session.mandates.find(m => m.type === 'PAYMENT');

    // Build timeline from events
    const timeline = session.events.map(event => ({
      status: event.dataJSON['status'] || event.kind,
      timestamp: event.at.toISOString(),
      data: event.dataJSON,
    }));

    const snapshot: AP2SessionSnapshot = {
      sessionId: session.id,
      merchantId: session.merchantId || this.merchantId,
      mandates: {
        intent: intentMandate ? this.formatMandate(intentMandate, 'INTENT') : undefined,
        cart: cartMandate ? this.formatMandate(cartMandate, 'CART') : undefined,
        payment: paymentMandate ? this.formatMandate(paymentMandate, 'PAYMENT') : undefined,
      },
      status: session.latestStatus as SessionStatus,
      timeline,
      order: session.orders[0] ? {
        id: session.orders[0].id,
        status: session.orders[0].status as any,
        txHash: session.orders[0].txHash || undefined,
        settledAt: session.orders[0].settledAt?.toISOString(),
      } : undefined,
      createdAt: session.createdAt.toISOString(),
      updatedAt: session.updatedAt.toISOString(),
    };

    return snapshot;
  }

  private formatMandate(mandate: any, type: string): any {
    return {
      id: mandate.id,
      type,
      sessionId: mandate.sessionId,
      merchantId: this.merchantId,
      payload: mandate.payloadJSON,
      hash: mandate.hash,
      signature: mandate.signature,
      status: mandate.status,
      expiresAt: mandate.expiresAt.toISOString(),
      createdAt: mandate.createdAt.toISOString(),
    };
  }
}
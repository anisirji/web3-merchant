import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { MandateService } from "../ap2/mandate.service";
import { SessionService } from "../ap2/session.service";
import { CartService } from "../cart/cart.service";
import {
  PaymentMandate,
  OrderStatus,
  SessionStatus,
} from "../../types/ap2.types";
import { Order, Mandate } from "@prisma/client";

@Injectable()
export class PaymentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mandateService: MandateService,
    private readonly sessionService: SessionService,
    private readonly cartService: CartService
  ) {}

  async preparePaymentMandate(
    cartId: string,
    walletAddress: string
  ): Promise<{
    mandateId: string;
    hash: string;
    message: string;
    payload: any;
    expiresAt: string;
  }> {
    // Validate cart
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
      include: { quote: true },
    });

    if (!cart) {
      throw new NotFoundException("Cart not found");
    }

    if (cart.status !== "LOCKED") {
      throw new BadRequestException("Cart is not ready for payment");
    }

    // Create payment mandate (but don't approve yet)
    const paymentMandate = await this.mandateService.createPaymentMandate(
      cart.sessionId,
      cartId,
      walletAddress,
      cart as any
    );

    // Format message for signing
    const message = `Sign to approve payment:\nMandate ID: ${paymentMandate.id}\nAmount: ${paymentMandate.payload.totalAmount}\nSymbol: ${paymentMandate.payload.symbol}`;

    return {
      mandateId: paymentMandate.id,
      hash: paymentMandate.hash,
      message,
      payload: paymentMandate.payload,
      expiresAt: paymentMandate.expiresAt,
    };
  }

  async approvePayment(
    paymentId: string,
    signature: string
  ): Promise<PaymentMandate> {
    // Get payment mandate
    const mandate = await this.prisma.mandate.findUnique({
      where: { id: paymentId },
    });

    if (!mandate || mandate.type !== "PAYMENT") {
      throw new NotFoundException("Payment mandate not found");
    }

    if (mandate.status === "APPROVED") {
      throw new BadRequestException("Payment already approved");
    }

    // Get wallet address stored with mandate
    const walletAddress = (mandate.payloadJSON as any).walletAddress;
    if (!walletAddress) {
      throw new BadRequestException("Wallet address not found in mandate");
    }

    // Verify signature and approve payment
    const isValid = await this.mandateService.verifyAndApprovePayment(
      paymentId,
      signature,
      walletAddress
    );

    if (!isValid) {
      throw new BadRequestException("Invalid signature");
    }

    const cartId = (mandate.payloadJSON as any).cartId;

    // Create order if it doesn't exist
    const existingOrder = await this.prisma.order.findFirst({
      where: { cartId },
    });

    if (!existingOrder) {
      await this.prisma.order.create({
        data: {
          sessionId: mandate.sessionId,
          cartId,
          walletAddress,
          status: OrderStatus.PENDING,
        },
      });
    }

    // Update session status
    await this.sessionService.updateSessionStatus(
      mandate.sessionId,
      SessionStatus.PAYMENT_APPROVED
    );

    // Return the approved mandate as PaymentMandate
    const approvedMandate = await this.prisma.mandate.findUnique({
      where: { id: paymentId },
    });

    return this.mandateService.formatPaymentMandate(approvedMandate!);
  }

  // Keep the old createPayment for backward compatibility but mark as deprecated
  async createPayment(
    cartId: string,
    walletAddress: string,
    signature: string
  ): Promise<PaymentMandate> {
    // First prepare the mandate
    const prepared = await this.preparePaymentMandate(cartId, walletAddress);
    // Then approve it with signature
    return this.approvePayment(prepared.mandateId, signature);
  }

  async executePayment(paymentId: string): Promise<Order> {
    // Get payment mandate
    const mandate = await this.prisma.mandate.findUnique({
      where: { id: paymentId },
    });

    if (!mandate || mandate.type !== "PAYMENT") {
      throw new NotFoundException("Payment mandate not found");
    }

    if (mandate.status !== "APPROVED") {
      throw new BadRequestException("Payment not approved");
    }

    // Get associated order
    const cartId = (mandate.payloadJSON as any).cartId;
    const order = await this.prisma.order.findFirst({
      where: { cartId },
    });

    if (!order) {
      throw new NotFoundException("Order not found");
    }

    // Update order status to executing
    const updatedOrder = await this.prisma.order.update({
      where: { id: order.id },
      data: {
        status: OrderStatus.CONFIRMING,
      },
    });

    // Update session status
    await this.sessionService.updateSessionStatus(
      order.sessionId,
      SessionStatus.PAYMENT_EXECUTED
    );
    await this.sessionService.updateSessionStatus(
      order.sessionId,
      SessionStatus.SETTLEMENT_PENDING
    );

    return updatedOrder;
  }

  async getPaymentById(paymentId: string) {
    const mandate = await this.prisma.mandate.findUnique({
      where: { id: paymentId },
    });

    if (!mandate || mandate.type !== "PAYMENT") {
      throw new NotFoundException("Payment not found");
    }

    return mandate;
  }
}

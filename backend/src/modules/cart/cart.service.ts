import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { PricingService } from "../catalog/pricing.service";
import { SessionService } from "../ap2/session.service";
import { SessionStatus } from "../../types/ap2.types";
import { Quote, Cart } from "@prisma/client";
import { v4 as uuidv4 } from "uuid";

@Injectable()
export class CartService {
  private readonly quoteExpirySeconds: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly pricingService: PricingService,
    private readonly sessionService: SessionService,
    private readonly configService: ConfigService
  ) {
    this.quoteExpirySeconds = this.configService.get<number>(
      "QUOTE_EXPIRY_SECONDS",
      60
    );
  }

  async createQuote(
    sessionId: string,
    symbol: string,
    side: "BUY" | "SELL",
    amount: string
  ): Promise<Quote> {
    // Ensure session exists
    await this.sessionService.getOrCreateSession(sessionId);

    // Parse symbol pair (e.g., "ETH/USDC" -> base: ETH, quote: USDC)
    const [baseSymbol, quoteSymbol] = symbol.split("/");
    if (!baseSymbol || !quoteSymbol) {
      throw new BadRequestException(
        "Invalid symbol format. Use format: BASE/QUOTE (e.g., ETH/USDC)"
      );
    }

    // Get price quote
    const priceQuote = this.pricingService.calculateQuote(
      baseSymbol,
      quoteSymbol,
      amount,
      side
    );

    // Create quote with expiry
    const expiresAt = new Date(Date.now() + this.quoteExpirySeconds * 1000);

    const quote = await this.prisma.quote.create({
      data: {
        sessionId,
        chainId: "polygon", // Default chain
        tokenIn: side === "BUY" ? quoteSymbol : baseSymbol,
        tokenOut: side === "BUY" ? baseSymbol : quoteSymbol,
        amountIn: parseFloat(side === "BUY" ? priceQuote.totalAmount : amount),
        amountOut: parseFloat(side === "BUY" ? amount : priceQuote.totalAmount),
        price: parseFloat(priceQuote.price),
        slippageBps: Math.round(priceQuote.slippage * 10000),
        exchangeFee: 0, // Calculate if needed
        validUntil: expiresAt,
        source: "mock",
        feeBps: priceQuote.feeBps,
        slippage: priceQuote.slippage,
        expiresAt,
      },
    });

    // Update session status
    await this.sessionService.updateSessionStatus(
      sessionId,
      SessionStatus.QUOTE_CREATED
    );

    return quote;
  }

  async addToCart(
    sessionId: string,
    symbol: string,
    side: "BUY" | "SELL",
    amount: string
  ): Promise<{ quote: Quote; cart: Cart }> {
    // Create quote first
    const quote = await this.createQuote(sessionId, symbol, side, amount);

    // Check for existing draft cart and expire it
    const existingCarts = await this.prisma.cart.findMany({
      where: {
        sessionId,
        status: "DRAFT",
      },
    });

    if (existingCarts.length > 0) {
      await this.prisma.cart.updateMany({
        where: {
          sessionId,
          status: "DRAFT",
        },
        data: {
          status: "EXPIRED",
        },
      });
    }

    // Create new cart
    const cart = await this.prisma.cart.create({
      data: {
        sessionId,
        quoteId: quote.id,
        amount,
        side,
        symbol,
        status: "DRAFT",
      },
      include: {
        quote: true,
      },
    });

    // Update session status
    await this.sessionService.updateSessionStatus(
      sessionId,
      SessionStatus.CART_CREATED
    );

    return { quote, cart };
  }

  async getCurrentCart(sessionId: string): Promise<Cart | null> {
    const cart = await this.prisma.cart.findFirst({
      where: {
        sessionId,
        status: "DRAFT",
      },
      include: {
        quote: true,
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    if (cart && cart.quote) {
      // Check if quote is expired
      if (new Date(cart.quote.expiresAt) < new Date()) {
        await this.prisma.cart.update({
          where: { id: cart.id },
          data: { status: "EXPIRED" },
        });

        await this.sessionService.updateSessionStatus(
          sessionId,
          SessionStatus.QUOTE_EXPIRED
        );
        return null;
      }
    }

    return cart;
  }

  async validateCart(cartId: string): Promise<Cart> {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
      include: { quote: true },
    });

    if (!cart) {
      throw new NotFoundException("Cart not found");
    }

    if (cart.status !== "DRAFT") {
      throw new BadRequestException(`Cart is ${cart.status.toLowerCase()}`);
    }

    if (new Date(cart.quote.expiresAt) < new Date()) {
      await this.prisma.cart.update({
        where: { id: cartId },
        data: { status: "EXPIRED" },
      });
      throw new BadRequestException("Quote has expired");
    }

    return cart;
  }

  async lockCart(cartId: string): Promise<Cart> {
    const cart = await this.validateCart(cartId);

    return this.prisma.cart.update({
      where: { id: cartId },
      data: { status: "LOCKED" },
      include: { quote: true },
    });
  }
}

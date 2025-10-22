import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PrismaService } from "../prisma/prisma.service";
import { createHash } from "crypto";
import { v4 as uuidv4 } from "uuid";
import { ethers } from "ethers";
import {
  MandateType,
  MandateStatus,
  IntentMandate,
  CartMandate,
  PaymentMandate,
} from "../../types/ap2.types";
import {
  AP2IntentMandate,
  AP2CartMandate,
  AP2PaymentMandate,
  generateNaturalLanguageDescription,
} from "../../types/ap2-compliant.types";
import { Cart, Quote } from "@prisma/client";

@Injectable()
export class MandateService {
  private readonly merchantId: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService
  ) {
    this.merchantId = this.configService.get<string>("MERCHANT_ID", "");
  }

  private generateHash(data: any): string {
    const jsonString = JSON.stringify(data);
    return createHash("sha256").update(jsonString).digest("hex");
  }

  async createIntentMandate(
    sessionId: string,
    action: "BUY" | "SELL",
    symbol: string,
    estimatedAmount: string
  ): Promise<IntentMandate> {
    const mandateId = uuidv4();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes

    const payload = {
      action,
      symbol,
      estimatedAmount,
      network: "polygon",
    };

    const mandateData = {
      id: mandateId,
      type: MandateType.INTENT,
      sessionId,
      merchantId: this.merchantId,
      payload,
      expiresAt: expiresAt.toISOString(),
    };

    const hash = this.generateHash(mandateData);

    // Store in database
    await this.prisma.mandate.create({
      data: {
        id: mandateId,
        sessionId,
        type: MandateType.INTENT,
        payloadJSON: payload,
        hash,
        status: MandateStatus.APPROVED,
        expiresAt,
      },
    });

    return {
      ...mandateData,
      hash,
      createdAt: new Date().toISOString(),
      type: MandateType.INTENT,
    };
  }

  async createCartMandate(
    sessionId: string,
    cart: Cart & { quote: Quote }
  ): Promise<CartMandate> {
    const mandateId = uuidv4();
    const expiresAt = cart.quote.expiresAt;

    const priceNum = typeof cart.quote.price === 'string' ? parseFloat(cart.quote.price) : cart.quote.price;

    const payload = {
      quoteId: cart.quoteId,
      symbol: cart.symbol,
      side: cart.side as "BUY" | "SELL",
      amount: cart.amount,
      price: priceNum.toString(),
      feeBps: cart.quote.feeBps,
      slippage: cart.quote.slippage,
      network: "polygon",
    };

    const mandateData = {
      id: mandateId,
      type: MandateType.CART,
      sessionId,
      merchantId: this.merchantId,
      payload,
      expiresAt: expiresAt.toISOString(),
    };

    const hash = this.generateHash(mandateData);

    // Store in database
    await this.prisma.mandate.create({
      data: {
        id: mandateId,
        sessionId,
        type: MandateType.CART,
        payloadJSON: payload,
        hash,
        status: MandateStatus.APPROVED,
        expiresAt,
      },
    });

    return {
      ...mandateData,
      hash,
      createdAt: new Date().toISOString(),
      type: MandateType.CART,
    };
  }

  async createPaymentMandate(
    sessionId: string,
    cartId: string,
    walletAddress: string,
    cart: Cart & { quote: Quote }
  ): Promise<PaymentMandate> {
    const mandateId = uuidv4();
    const expiresAt = cart.quote.expiresAt;

    // Calculate total amount
    const amountNum = parseFloat(cart.amount);
    const priceNum = typeof cart.quote.price === 'string' ? parseFloat(cart.quote.price) : cart.quote.price;
    const feeMultiplier = 1 + cart.quote.feeBps / 10000;

    let totalAmount: string;
    if (cart.side === "BUY") {
      totalAmount = (amountNum * priceNum * feeMultiplier).toFixed(2);
    } else {
      totalAmount = ((amountNum * priceNum) / feeMultiplier).toFixed(2);
    }

    const payload = {
      cartId,
      amount: cart.amount,
      symbol: cart.symbol,
      price: priceNum.toString(),
      totalAmount,
      network: "polygon",
      walletAddress, // Store wallet address in payload
    };

    const mandateData = {
      id: mandateId,
      type: MandateType.PAYMENT,
      sessionId,
      merchantId: this.merchantId,
      cartId,
      walletAddress,
      payload,
      expiresAt: expiresAt.toISOString(),
    };

    const hash = this.generateHash(mandateData);

    // Store in database (initially pending, awaiting signature)
    await this.prisma.mandate.create({
      data: {
        id: mandateId,
        sessionId,
        type: MandateType.PAYMENT,
        payloadJSON: payload,
        hash,
        status: MandateStatus.PENDING,
        expiresAt,
      },
    });

    return {
      ...mandateData,
      signature: "", // Will be filled when payment is approved
      hash,
      status: MandateStatus.PENDING,
      createdAt: new Date().toISOString(),
      type: MandateType.PAYMENT,
    };
  }

  async verifyAndApprovePayment(
    paymentMandateId: string,
    signature: string,
    walletAddress: string
  ): Promise<boolean> {
    const mandate = await this.prisma.mandate.findUnique({
      where: { id: paymentMandateId },
    });

    if (!mandate) {
      throw new Error("Payment mandate not found");
    }

    // Verify signature
    try {
      const message = mandate.hash;
      const recoveredAddress = ethers.verifyMessage(message, signature);

      if (recoveredAddress.toLowerCase() !== walletAddress.toLowerCase()) {
        return false;
      }

      // Update mandate with signature and approve
      await this.prisma.mandate.update({
        where: { id: paymentMandateId },
        data: {
          signature,
          status: MandateStatus.APPROVED,
        },
      });

      return true;
    } catch (error) {
      console.error("Signature verification failed:", error);
      return false;
    }
  }

  async getMandatesBySession(sessionId: string) {
    return this.prisma.mandate.findMany({
      where: { sessionId },
      orderBy: { createdAt: "asc" },
    });
  }

  formatPaymentMandate(mandate: any): PaymentMandate {
    return {
      id: mandate.id,
      type: MandateType.PAYMENT,
      sessionId: mandate.sessionId,
      merchantId: this.merchantId,
      cartId: (mandate.payloadJSON as any).cartId,
      walletAddress: (mandate.payloadJSON as any).walletAddress,
      payload: mandate.payloadJSON,
      signature: mandate.signature || "",
      hash: mandate.hash,
      status: mandate.status as MandateStatus,
      expiresAt: mandate.expiresAt.toISOString(),
      createdAt: mandate.createdAt.toISOString(),
    };
  }

  // AP2-compliant mandate creators
  async createAP2IntentMandate(
    sessionId: string,
    action: "BUY" | "SELL",
    symbol: string,
    amount: string
  ): Promise<AP2IntentMandate> {
    const mandateId = uuidv4();
    const expiresAt = new Date(Date.now() + 5 * 60 * 1000);

    const [baseSymbol, quoteSymbol] = symbol.split("/");

    const intentData: AP2IntentMandate = {
      id: mandateId,
      type: "INTENT",
      sessionId,
      merchantId: this.merchantId,
      natural_language_description: generateNaturalLanguageDescription(
        "INTENT",
        {
          action,
          amount,
          symbol,
        }
      ),
      intent: {
        action: action === "BUY" ? "BUY" : "SELL",
        source_asset: action === "BUY" ? quoteSymbol : baseSymbol,
        target_asset: action === "BUY" ? baseSymbol : quoteSymbol,
        amount,
        max_slippage: 0.01, // 1%
      },
      hash: "",
      expiresAt: expiresAt.toISOString(),
      createdAt: new Date().toISOString(),
    };

    intentData.hash = this.generateHash(intentData);

    await this.prisma.mandate.create({
      data: {
        id: mandateId,
        sessionId,
        type: "INTENT",
        payloadJSON: intentData as any,
        hash: intentData.hash,
        status: "APPROVED",
        expiresAt,
      },
    });

    return intentData;
  }

  async createAP2CartMandate(
    sessionId: string,
    cart: Cart & { quote: Quote }
  ): Promise<AP2CartMandate> {
    const mandateId = uuidv4();

    const amountNum = parseFloat(cart.amount);
    const priceNum = typeof cart.quote.price === 'string' ? parseFloat(cart.quote.price) : cart.quote.price;
    const feeBps = cart.quote.feeBps;
    const feeAmount = ((amountNum * priceNum * feeBps) / 10000).toFixed(2);
    const totalAmount = (amountNum * priceNum * (1 + feeBps / 10000)).toFixed(
      2
    );

    const cartData: AP2CartMandate = {
      id: mandateId,
      type: "CART",
      sessionId,
      merchantId: this.merchantId,
      natural_language_description: generateNaturalLanguageDescription("CART", {
        side: cart.side,
        amount: cart.amount,
        symbol: cart.symbol,
        price: priceNum.toString(),
        feeBps,
      }),
      cart_contents: {
        items: [
          {
            id: cart.quoteId,
            product_id: cart.symbol,
            name: `${cart.side} ${cart.symbol}`,
            quantity: 1,
            unit_price: priceNum.toString(),
            total_price: (amountNum * priceNum).toFixed(2),
            metadata: {
              side: cart.side,
              amount: cart.amount,
            },
          },
        ],
        subtotal: (amountNum * priceNum).toFixed(2),
        fees: {
          service_fee: feeAmount,
          network_fee: "0.10",
          slippage_tolerance: (cart.quote.slippage * 100).toFixed(2) + "%",
        },
        total: totalAmount,
        currency: cart.symbol.split("/")[1],
      },
      quote_id: cart.quoteId,
      expires_at: cart.quote.expiresAt.toISOString(),
      hash: "",
      createdAt: new Date().toISOString(),
    };

    cartData.hash = this.generateHash(cartData);

    await this.prisma.mandate.create({
      data: {
        id: mandateId,
        sessionId,
        type: "CART",
        payloadJSON: cartData as any,
        hash: cartData.hash,
        status: "APPROVED",
        expiresAt: cart.quote.expiresAt,
      },
    });

    return cartData;
  }

  async createAP2PaymentMandate(
    sessionId: string,
    cartId: string,
    walletAddress: string,
    cart: Cart & { quote: Quote }
  ): Promise<AP2PaymentMandate> {
    const mandateId = uuidv4();

    const amountNum = parseFloat(cart.amount);
    const priceNum = typeof cart.quote.price === 'string' ? parseFloat(cart.quote.price) : cart.quote.price;
    const totalAmount = (
      amountNum *
      priceNum *
      (1 + cart.quote.feeBps / 10000)
    ).toFixed(2);

    const paymentData: AP2PaymentMandate = {
      id: mandateId,
      type: "PAYMENT",
      sessionId,
      merchantId: this.merchantId,
      natural_language_description: generateNaturalLanguageDescription(
        "PAYMENT",
        {
          totalAmount,
          side: cart.side,
          amount: cart.amount,
          symbol: cart.symbol,
        }
      ),
      payment_details: {
        cart_id: cartId,
        amount: totalAmount,
        currency: cart.symbol.split("/")[1],
        payment_method: {
          type: "WALLET",
          wallet_address: walletAddress,
          network: "polygon",
        },
        recipient_address: this.merchantId, // Merchant's settlement address
      },
      authorization: {
        signed_by: walletAddress,
      },
      hash: "",
      status: "PENDING",
      expiresAt: cart.quote.expiresAt.toISOString(),
      createdAt: new Date().toISOString(),
    };

    paymentData.hash = this.generateHash(paymentData);

    await this.prisma.mandate.create({
      data: {
        id: mandateId,
        sessionId,
        type: "PAYMENT",
        payloadJSON: paymentData as any,
        hash: paymentData.hash,
        status: "PENDING",
        expiresAt: cart.quote.expiresAt,
      },
    });

    return paymentData;
  }
}

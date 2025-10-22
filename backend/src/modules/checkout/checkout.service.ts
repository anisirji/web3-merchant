import { Injectable, BadRequestException } from "@nestjs/common";
import { CartService } from "../cart/cart.service";
import { MandateService } from "../ap2/mandate.service";
import { SessionService } from "../ap2/session.service";
import { SessionStatus } from "../../types/ap2.types";
import {
  AP2IntentMandate,
  AP2CartMandate,
} from "../../types/ap2-compliant.types";

@Injectable()
export class CheckoutService {
  constructor(
    private readonly cartService: CartService,
    private readonly mandateService: MandateService,
    private readonly sessionService: SessionService
  ) {}

  async initiateCheckout(sessionId: string): Promise<{
    intentMandate: AP2IntentMandate;
    cartMandate: AP2CartMandate;
  }> {
    // Get current cart
    const cart = await this.cartService.getCurrentCart(sessionId);

    if (!cart) {
      throw new BadRequestException("No active cart found for this session");
    }

    // Validate cart (checks expiry)
    await this.cartService.validateCart(cart.id);

    // Lock the cart
    const lockedCart = await this.cartService.lockCart(cart.id);

    // Create AP2-compliant Intent mandate
    const intentMandate = await this.mandateService.createAP2IntentMandate(
      sessionId,
      cart.side as "BUY" | "SELL",
      cart.symbol,
      cart.amount
    );

    // Create AP2-compliant Cart mandate
    const cartMandate = await this.mandateService.createAP2CartMandate(
      sessionId,
      lockedCart as any
    );

    // Update session status
    await this.sessionService.updateSessionStatus(
      sessionId,
      SessionStatus.CHECKOUT_INITIATED
    );

    return {
      intentMandate,
      cartMandate,
    };
  }
}

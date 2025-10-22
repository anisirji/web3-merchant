import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { ProductsService } from '../products/products.service';
import { ethers } from 'ethers';
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class CartService {
  constructor(
    private prisma: PrismaService,
    private productsService: ProductsService,
  ) {}

  async createOrUpdateCart(cartId: string | undefined, items: any[]) {
    const id = cartId || `cart_${uuidv4()}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + 30 * 60 * 1000); // 30 min

    // Build cart items with product details
    const cartItems = [];
    let subtotal = 0;

    for (const item of items) {
      const product = await this.productsService.getProductBySku(item.sku);
      if (!product) {
        throw new Error(`Product with SKU ${item.sku} not found`);
      }

      const itemTotal = product.price * item.quantity;
      cartItems.push({
        sku: product.sku,
        name: product.name,
        quantity: item.quantity,
        price: product.price,
        image: product.images[0],
        total: itemTotal,
      });
      subtotal += itemTotal;
    }

    const cartData = {
      cartId: id,
      items: cartItems,
      totals: {
        subtotal,
        itemCount: cartItems.length,
      },
      createdAt: now.toISOString(),
      expiresAt: expiresAt.toISOString(),
    };

    // Upsert cart
    await this.prisma.cart.upsert({
      where: { id },
      update: {
        items: cartItems,
        totals: { subtotal, itemCount: cartItems.length },
        expiresAt,
      },
      create: {
        id,
        items: cartItems,
        totals: { subtotal, itemCount: cartItems.length },
        expiresAt,
      },
    });

    return cartData;
  }

  async getCart(cartId: string) {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
    });

    if (!cart) {
      return null;
    }

    // Check if expired
    if (new Date() > cart.expiresAt) {
      return null;
    }

    return {
      cartId: cart.id,
      items: cart.items,
      totals: cart.totals,
    };
  }

  async updateCartItem(cartId: string, sku: string, quantity: number) {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
    });

    if (!cart) {
      throw new Error('Cart not found');
    }

    const items = cart.items as any[];
    const itemIndex = items.findIndex((item) => item.sku === sku);

    if (itemIndex === -1) {
      throw new Error('Item not found in cart');
    }

    if (quantity === 0) {
      // Remove item
      items.splice(itemIndex, 1);
    } else {
      // Update quantity
      const product = await this.productsService.getProductBySku(sku);
      items[itemIndex].quantity = quantity;
      items[itemIndex].total = product.price * quantity;
    }

    // Recalculate totals
    const subtotal = items.reduce((sum, item) => sum + item.total, 0);

    await this.prisma.cart.update({
      where: { id: cartId },
      data: {
        items,
        totals: { subtotal, itemCount: items.length },
      },
    });

    return {
      cartId,
      items,
      totals: { subtotal, itemCount: items.length },
    };
  }

  async deleteCart(cartId: string) {
    await this.prisma.cart.delete({
      where: { id: cartId },
    });
  }

  async createMandate(
    cartId: string,
    walletAddress: string,
    network: string,
  ) {
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
    });

    if (!cart) {
      throw new Error('Cart not found');
    }

    const totals = cart.totals as any;
    const items = cart.items as any[];

    // Calculate total with 1% service fee
    const serviceFee = totals.subtotal * 0.01;
    const networkFee = 0.5;
    const total = totals.subtotal + serviceFee + networkFee;

    // Convert items to mandate format (qty not quantity)
    const mandateItems = items.map((item) => ({
      sku: item.sku,
      qty: item.quantity,
    }));

    // Create EIP-712 typed data
    const chainId = network === 'BNB' ? 56 : 11155111; // BNB or Sepolia
    const merchantAddress = process.env.MERCHANT_CONTRACT_ADDRESS || '0x0000000000000000000000000000000000000000';
    const now = Math.floor(Date.now() / 1000);
    const expiresAt = now + 900; // 15 minutes

    const typedData = {
      domain: {
        name: 'Web3 Token Merchant',
        version: '1',
        chainId,
        verifyingContract: merchantAddress,
      },
      types: {
        PurchaseMandate: [
          { name: 'cartId', type: 'string' },
          { name: 'merchantId', type: 'string' },
          { name: 'amount', type: 'uint256' },
          { name: 'currency', type: 'string' },
          { name: 'items', type: 'string' },
          { name: 'timestamp', type: 'uint256' },
          { name: 'expiresAt', type: 'uint256' },
        ],
      },
      primaryType: 'PurchaseMandate',
      message: {
        cartId,
        merchantId: process.env.MERCHANT_ID || 'web3-merchant',
        amount: ethers.parseUnits(total.toFixed(2), 18).toString(),
        currency: 'USD',
        items: JSON.stringify(mandateItems),
        timestamp: now,
        expiresAt,
      },
    };

    // Generate cart hash (first 64 chars of hex-encoded message)
    const messageStr = JSON.stringify(typedData.message);
    const cartHash = ethers
      .hexlify(ethers.toUtf8Bytes(messageStr))
      .slice(0, 66);

    // Save mandate
    const mandate = await this.prisma.mandate.create({
      data: {
        cartId,
        cartHash,
        walletAddress,
        network,
        amount: total.toFixed(2),
        items: mandateItems,
        typedData,
        expiresAt: new Date(expiresAt * 1000),
      },
    });

    return {
      cartHash,
      amount: total.toFixed(2),
      merchantAddress,
      items: mandateItems,
      typedData,
      expiresAt: new Date(expiresAt * 1000).toISOString(),
    };
  }

  async verifyPayment(cartId: string, signature: string, mandateHash: string) {
    if (!signature || !mandateHash) {
      throw new Error('Signature and mandateHash are required');
    }

    const mandate = await this.prisma.mandate.findUnique({
      where: { cartHash: mandateHash },
    });

    if (!mandate) {
      throw new Error('Mandate not found');
    }

    if (mandate.cartId !== cartId) {
      throw new Error('Cart ID mismatch');
    }

    // AP2 system (Termix) has already verified the signature
    // We just trust it and create the order

    // Store signature in mandate
    await this.prisma.mandate.update({
      where: { id: mandate.id },
      data: {
        signature,
        status: 'SIGNED',
      },
    });

    // Get cart for order creation
    const cart = await this.prisma.cart.findUnique({
      where: { id: cartId },
    });

    // Create order
    const orderId = `order_${Math.floor(Date.now() / 1000)}_${cartId.split('_')[1]}`;
    const order = await this.prisma.order.create({
      data: {
        id: orderId,
        cartId,
        mandateId: mandate.id,
        walletAddress: mandate.walletAddress,
        items: cart.items,
        total: parseFloat(mandate.amount),
        status: 'CONFIRMED', // Immediately confirm since AP2 verified
      },
    });

    return order;
  }
}

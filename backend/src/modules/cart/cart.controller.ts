import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  HttpStatus,
  HttpCode,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse } from '@nestjs/swagger';
import { CartService } from './cart.service';

@ApiTags('cart')
@Controller('api/v1/cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Create or update cart' })
  @ApiResponse({ status: 201, description: 'Cart created/updated successfully' })
  async createOrUpdateCart(@Body() body: any) {
    const { cartId, items } = body;

    try {
      const cart = await this.cartService.createOrUpdateCart(cartId, items);
      return {
        success: true,
        data: cart,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'CART_ERROR',
          message: error.message,
        },
      };
    }
  }

  @Get(':cartId')
  @ApiOperation({ summary: 'Get cart by ID' })
  @ApiResponse({ status: 200, description: 'Cart details' })
  @ApiResponse({ status: 404, description: 'Cart not found' })
  async getCart(@Param('cartId') cartId: string) {
    const cart = await this.cartService.getCart(cartId);

    if (!cart) {
      return {
        success: false,
        error: {
          code: 'CART_NOT_FOUND',
          message: 'Cart not found or expired',
        },
      };
    }

    return {
      success: true,
      data: cart,
    };
  }

  @Put(':cartId/items/:sku')
  @ApiOperation({ summary: 'Update cart item quantity' })
  @ApiResponse({ status: 200, description: 'Cart updated successfully' })
  async updateCartItem(
    @Param('cartId') cartId: string,
    @Param('sku') sku: string,
    @Body() body: { quantity: number },
  ) {
    try {
      const cart = await this.cartService.updateCartItem(
        cartId,
        sku,
        body.quantity,
      );
      return {
        success: true,
        data: cart,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'UPDATE_ERROR',
          message: error.message,
        },
      };
    }
  }

  @Delete(':cartId')
  @ApiOperation({ summary: 'Delete cart' })
  @ApiResponse({ status: 200, description: 'Cart deleted successfully' })
  async deleteCart(@Param('cartId') cartId: string) {
    try {
      await this.cartService.deleteCart(cartId);
      return {
        success: true,
        data: {
          message: 'Cart deleted successfully',
        },
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'DELETE_ERROR',
          message: error.message,
        },
      };
    }
  }

  @Post(':cartId/create-mandate')
  @ApiOperation({ summary: 'Create purchase mandate (EIP-712)' })
  @ApiResponse({ status: 200, description: 'Mandate created successfully' })
  async createMandate(
    @Param('cartId') cartId: string,
    @Body() body: { walletAddress: string; network: string },
  ) {
    try {
      const mandate = await this.cartService.createMandate(
        cartId,
        body.walletAddress,
        body.network,
      );
      return {
        success: true,
        data: mandate,
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'MANDATE_ERROR',
          message: error.message,
        },
      };
    }
  }

  @Post(':cartId/verify-payment')
  @ApiOperation({ summary: 'Verify payment signature and create order' })
  @ApiResponse({ status: 200, description: 'Payment verified successfully' })
  async verifyPayment(
    @Param('cartId') cartId: string,
    @Body() body: { signature: string; mandateHash: string },
  ) {
    try {
      const order = await this.cartService.verifyPayment(
        cartId,
        body.signature,
        body.mandateHash,
      );
      return {
        success: true,
        data: {
          success: true,
          orderId: order.id,
          transactionHash: order.transactionHash,
          message: 'Payment verified and order created successfully',
        },
      };
    } catch (error) {
      return {
        success: false,
        error: {
          code: 'VERIFICATION_ERROR',
          message: error.message,
        },
      };
    }
  }
}

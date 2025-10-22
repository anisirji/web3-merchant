import { Controller, Get, Post, Body, Query, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiQuery, ApiBody, ApiSecurity } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';
import { CartService } from './cart.service';
import { IsString, IsIn, IsNumberString, IsUUID } from 'class-validator';

class AddToCartDto {
  @IsUUID()
  sessionId: string;

  @IsString()
  symbol: string;

  @IsIn(['BUY', 'SELL'])
  side: 'BUY' | 'SELL';

  @IsNumberString()
  amount: string;
}

@ApiTags('cart')
@ApiSecurity('api-key')
@UseGuards(AuthGuard('api-key'))
@Controller('api/cart')
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  @ApiOperation({
    summary: 'Get current cart',
    description: 'Returns the current draft cart for a session'
  })
  @ApiQuery({ name: 'sessionId', required: true, type: String })
  @ApiResponse({
    status: 200,
    description: 'Current cart or null if none exists',
    schema: {
      type: 'object',
      nullable: true,
      properties: {
        id: { type: 'string' },
        sessionId: { type: 'string' },
        quoteId: { type: 'string' },
        symbol: { type: 'string' },
        side: { type: 'string', enum: ['BUY', 'SELL'] },
        amount: { type: 'string' },
        price: { type: 'string' },
        fees: { type: 'number' },
        expiry: { type: 'string' },
        status: { type: 'string' }
      }
    }
  })
  async getCart(@Query('sessionId') sessionId: string) {
    const cart = await this.cartService.getCurrentCart(sessionId);

    if (!cart) {
      return null;
    }

    return {
      id: cart.id,
      sessionId: cart.sessionId,
      quoteId: cart.quoteId,
      symbol: cart.symbol,
      side: cart.side,
      amount: cart.amount,
      price: (cart as any).quote?.price,
      feeBps: (cart as any).quote?.feeBps,
      expiry: (cart as any).quote?.expiresAt,
      status: cart.status,
    };
  }

  @Post('add')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Add to cart',
    description: 'Creates a quote and adds it to the cart'
  })
  @ApiBody({ type: AddToCartDto })
  @ApiResponse({
    status: 200,
    description: 'Quote and cart created successfully',
    schema: {
      type: 'object',
      properties: {
        quoteId: { type: 'string' },
        cartId: { type: 'string' },
        symbol: { type: 'string' },
        side: { type: 'string' },
        amount: { type: 'string' },
        price: { type: 'string' },
        totalAmount: { type: 'string' },
        feeBps: { type: 'number' },
        slippage: { type: 'number' },
        expiry: { type: 'string' }
      }
    }
  })
  @ApiResponse({ status: 400, description: 'Invalid request' })
  async addToCart(@Body() dto: AddToCartDto) {
    const { quote, cart } = await this.cartService.addToCart(
      dto.sessionId,
      dto.symbol,
      dto.side,
      dto.amount,
    );

    // Calculate total amount including fees
    const amountNum = parseFloat(dto.amount);
    const priceNum = typeof quote.price === 'string' ? parseFloat(quote.price) : quote.price;
    const feeMultiplier = 1 + quote.feeBps / 10000;

    let totalAmount: string;
    if (dto.side === 'BUY') {
      totalAmount = (amountNum * priceNum * feeMultiplier).toFixed(2);
    } else {
      totalAmount = (amountNum * priceNum / feeMultiplier).toFixed(2);
    }

    return {
      quoteId: quote.id,
      cartId: cart.id,
      symbol: dto.symbol,
      side: dto.side,
      amount: dto.amount,
      price: quote.price,
      totalAmount,
      feeBps: quote.feeBps,
      slippage: quote.slippage,
      expiry: quote.expiresAt,
    };
  }
}
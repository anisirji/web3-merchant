import { Controller, UseGuards, Post, Body, HttpCode, HttpStatus } from '@nestjs/common';
import { ApiTags, ApiSecurity, ApiOperation, ApiResponse, ApiBody } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';import { CheckoutService } from './checkout.service';
import { IsUUID } from 'class-validator';

class InitiateCheckoutDto {
  @IsUUID()
  sessionId: string;
}

@ApiTags('checkout')
@ApiSecurity('api-key')
@UseGuards(AuthGuard('api-key'))@Controller('api/checkout')
export class CheckoutController {
  constructor(private readonly checkoutService: CheckoutService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Initiate checkout',
    description: 'Creates Intent and Cart mandates for the current cart'
  })
  @ApiBody({ type: InitiateCheckoutDto })
  @ApiResponse({
    status: 200,
    description: 'Checkout initiated with mandates',
    schema: {
      type: 'object',
      properties: {
        intentMandate: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            type: { type: 'string', enum: ['INTENT'] },
            sessionId: { type: 'string' },
            merchantId: { type: 'string' },
            payload: {
              type: 'object',
              properties: {
                action: { type: 'string', enum: ['BUY', 'SELL'] },
                symbol: { type: 'string' },
                estimatedAmount: { type: 'string' },
                network: { type: 'string' }
              }
            },
            hash: { type: 'string' },
            expiresAt: { type: 'string' },
            createdAt: { type: 'string' }
          }
        },
        cartMandate: {
          type: 'object',
          properties: {
            id: { type: 'string' },
            type: { type: 'string', enum: ['CART'] },
            sessionId: { type: 'string' },
            merchantId: { type: 'string' },
            payload: {
              type: 'object',
              properties: {
                quoteId: { type: 'string' },
                symbol: { type: 'string' },
                side: { type: 'string', enum: ['BUY', 'SELL'] },
                amount: { type: 'string' },
                price: { type: 'string' },
                feeBps: { type: 'number' },
                slippage: { type: 'number' },
                network: { type: 'string' }
              }
            },
            hash: { type: 'string' },
            expiresAt: { type: 'string' },
            createdAt: { type: 'string' }
          }
        }
      }
    }
  })
  @ApiResponse({ status: 400, description: 'No active cart or quote expired' })
  async initiateCheckout(@Body() dto: InitiateCheckoutDto) {
    return this.checkoutService.initiateCheckout(dto.sessionId);
  }
}
import { Controller, Post, Body, Param, HttpCode, HttpStatus, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiParam, ApiSecurity } from '@nestjs/swagger';
import { PaymentService } from './payment.service';
import { SettlementService } from './settlement.service';
import { IsUUID, IsString, IsEthereumAddress, IsOptional } from 'class-validator';
import { AuthGuard } from '@nestjs/passport';

class PreparePaymentDto {
  @IsUUID()
  cartId: string;

  @IsEthereumAddress()
  walletAddress: string;
}

class ApprovePaymentDto {
  @IsString()
  signature: string;
}

@ApiTags('payments')
@ApiSecurity('api-key')
@UseGuards(AuthGuard('api-key'))
@Controller('api/payments')
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly settlementService: SettlementService,
  ) {}

  @Post('prepare')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Prepare payment mandate',
    description: 'Creates a payment mandate and returns the hash to sign'
  })
  @ApiBody({ type: PreparePaymentDto })
  @ApiResponse({
    status: 200,
    description: 'Payment mandate prepared for signing',
    schema: {
      type: 'object',
      properties: {
        mandateId: { type: 'string' },
        hash: { type: 'string' },
        message: { type: 'string' },
        payload: { type: 'object' },
        expiresAt: { type: 'string' }
      }
    }
  })
  async preparePayment(@Body() dto: PreparePaymentDto) {
    const prepared = await this.paymentService.preparePaymentMandate(
      dto.cartId,
      dto.walletAddress,
    );

    return prepared;
  }

  @Post(':paymentId/approve')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Approve payment with signature',
    description: 'Submit signature to approve a prepared payment mandate'
  })
  @ApiParam({ name: 'paymentId', description: 'Payment mandate ID' })
  @ApiBody({ type: ApprovePaymentDto })
  @ApiResponse({
    status: 200,
    description: 'Payment mandate approved',
    schema: {
      type: 'object',
      properties: {
        paymentMandate: { type: 'object' }
      }
    }
  })
  @ApiResponse({ status: 400, description: 'Invalid signature' })
  async approvePayment(
    @Param('paymentId') paymentId: string,
    @Body() dto: ApprovePaymentDto,
  ) {
    const paymentMandate = await this.paymentService.approvePayment(
      paymentId,
      dto.signature,
    );

    return { paymentMandate };
  }

  @Post(':paymentId/execute')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Execute payment',
    description: 'Starts settlement process for approved payment'
  })
  @ApiParam({ name: 'paymentId', description: 'Payment mandate ID' })
  @ApiResponse({
    status: 200,
    description: 'Settlement initiated',
    schema: {
      type: 'object',
      properties: {
        status: { type: 'string', enum: ['PENDING', 'CONFIRMING', 'CONFIRMED', 'FAILED'] },
        txHash: { type: 'string', nullable: true }
      }
    }
  })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  @ApiResponse({ status: 400, description: 'Payment not approved' })
  async executePayment(@Param('paymentId') paymentId: string) {
    const order = await this.paymentService.executePayment(paymentId);

    // Start settlement in background
    this.settlementService.settleOrder(order).catch(error => {
      console.error('Settlement failed:', error);
    });

    return {
      status: order.status,
      txHash: order.txHash,
    };
  }
}
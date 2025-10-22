import { Module } from '@nestjs/common';
import { PaymentController } from './payment.controller';
import { PaymentService } from './payment.service';
import { SettlementService } from './settlement.service';
import { CartModule } from '../cart/cart.module';
import { AP2Module } from '../ap2/ap2.module';

@Module({
  imports: [CartModule, AP2Module],
  controllers: [PaymentController],
  providers: [PaymentService, SettlementService],
  exports: [PaymentService, SettlementService],
})
export class PaymentModule {}
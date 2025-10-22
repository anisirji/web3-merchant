import { Module, forwardRef } from '@nestjs/common';
import { AP2Controller } from './ap2.controller';
import { SessionService } from './session.service';
import { MandateService } from './mandate.service';

@Module({
  controllers: [AP2Controller],
  providers: [SessionService, MandateService],
  exports: [SessionService, MandateService],
})
export class AP2Module {}
import { Module } from '@nestjs/common';
import { MonitoringController } from './monitoring.controller';
import { MonitoringService } from '../../services/monitoring/monitoring.service';
import { PrismaService } from '../prisma/prisma.service';
import { BlockchainService } from '../../services/blockchain/blockchain.service';
import { BinanceService } from '../../services/binance/binance.service';
import { HttpModule } from '@nestjs/axios';
import { ConfigModule } from '@nestjs/config';
import { EventEmitterModule } from '@nestjs/event-emitter';

@Module({
  imports: [
    HttpModule,
    ConfigModule,
    EventEmitterModule.forRoot()
  ],
  controllers: [MonitoringController],
  providers: [
    MonitoringService,
    PrismaService,
    BlockchainService,
    BinanceService
  ],
  exports: [MonitoringService]
})
export class MonitoringModule {}
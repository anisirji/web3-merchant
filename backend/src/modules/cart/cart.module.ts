import { Module } from '@nestjs/common';
import { CartController } from './cart.controller';
import { CartService } from './cart.service';
import { CatalogModule } from '../catalog/catalog.module';
import { AP2Module } from '../ap2/ap2.module';

@Module({
  imports: [CatalogModule, AP2Module],
  controllers: [CartController],
  providers: [CartService],
  exports: [CartService],
})
export class CartModule {}
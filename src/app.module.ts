import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { ProductsModule } from './products/products.module';
import { KitsModule } from './kits/kits.module';
import { QuotesModule } from './quotes/quotes.module';

@Module({
  imports: [PrismaModule, AuthModule, ProductsModule, KitsModule, QuotesModule],
})
export class AppModule {}

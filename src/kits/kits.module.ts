import { Module } from '@nestjs/common';
import { PrismaModule } from 'src/prisma/prisma.module';
import { KitsController } from './kits.controller';
import { KitsService } from './kits.service';

@Module({
  imports: [PrismaModule],
  controllers: [KitsController],
  providers: [KitsService],
  exports: [KitsService],
})
export class KitsModule {}

import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateKitDto } from './dto/create-kit.dto';
import { UpdateKitDto } from './dto/update-kit.dto';

const kitInclude = {
  items: {
    include: { product: true },
    orderBy: { id: 'asc' as const },
  },
};

@Injectable()
export class KitsService {
  constructor(private readonly prisma: PrismaService) {}

  private withPrice<T extends { items: { quantity: number; product: { price: number } }[] }>(
    kit: T,
  ) {
    const price = kit.items.reduce(
      (total, item) => total + item.product.price * item.quantity,
      0,
    );
    return { ...kit, price };
  }

  async findAll() {
    const kits = await this.prisma.kit.findMany({
      include: kitInclude,
      orderBy: { name: 'asc' },
    });
    return kits.map((kit) => this.withPrice(kit));
  }

  async findOne(id: number) {
    const kit = await this.prisma.kit.findUnique({
      where: { id },
      include: kitInclude,
    });
    if (!kit) {
      throw new NotFoundException('Kit não encontrado');
    }
    return this.withPrice(kit);
  }

  async create(data: CreateKitDto) {
    const kit = await this.prisma.kit.create({
      data: {
        name: data.name,
        status: data.status ?? 'Ativo',
        items: {
          create: data.items.map((item) => ({
            productId: item.productId,
            quantity: item.quantity,
          })),
        },
      },
      include: kitInclude,
    });
    return this.withPrice(kit);
  }

  async update(id: number, data: UpdateKitDto) {
    await this.findOne(id);

    const kit = await this.prisma.$transaction(async (tx) => {
      if (data.items) {
        await tx.kitItem.deleteMany({ where: { kitId: id } });
      }

      return tx.kit.update({
        where: { id },
        data: {
          name: data.name,
          status: data.status,
          ...(data.items
            ? {
                items: {
                  create: data.items.map((item) => ({
                    productId: item.productId,
                    quantity: item.quantity,
                  })),
                },
              }
            : {}),
        },
        include: kitInclude,
      });
    });

    return this.withPrice(kit);
  }

  async remove(id: number) {
    await this.findOne(id);
    return this.prisma.kit.delete({ where: { id } });
  }
}

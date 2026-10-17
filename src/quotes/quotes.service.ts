import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from 'src/prisma/prisma.service';
import { CreateQuoteDto, QuoteItemInputDto } from './dto/create-quote.dto';
import { UpdateQuoteDto } from './dto/update-quote.dto';

const quoteInclude = {
  items: {
    include: {
      product: true,
      kit: {
        include: {
          items: { include: { product: true } },
        },
      },
    },
    orderBy: { id: 'asc' as const },
  },
};

type Tx = Prisma.TransactionClient;

@Injectable()
export class QuotesService {
  constructor(private readonly prisma: PrismaService) {}

  private withTotal<
    T extends { items: { quantity: number; unitPrice: number }[] },
  >(quote: T) {
    const total = quote.items.reduce(
      (sum, item) => sum + item.unitPrice * item.quantity,
      0,
    );
    return { ...quote, total };
  }

  async findAll() {
    const quotes = await this.prisma.quote.findMany({
      include: quoteInclude,
      orderBy: { created_at: 'desc' },
    });
    return quotes.map((quote) => this.withTotal(quote));
  }

  async findOne(id: number) {
    const quote = await this.prisma.quote.findUnique({
      where: { id },
      include: quoteInclude,
    });
    if (!quote) {
      throw new NotFoundException('Orçamento não encontrado');
    }
    return this.withTotal(quote);
  }

  async create(data: CreateQuoteDto) {
    const status = data.status ?? 'Pendente';
    const resolvedItems = await this.resolveItems(data.items);

    const quote = await this.prisma.$transaction(async (tx) => {
      if (status === 'Aprovado') {
        await this.applyStock(tx, data.items, -1);
      }

      return tx.quote.create({
        data: {
          clientName: data.clientName,
          status,
          items: { create: resolvedItems },
        },
        include: quoteInclude,
      });
    });

    return this.withTotal(quote);
  }

  async update(id: number, data: UpdateQuoteDto) {
    const current = await this.prisma.quote.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!current) {
      throw new NotFoundException('Orçamento não encontrado');
    }

    const nextStatus = data.status ?? current.status;
    const nextItems = data.items ?? current.items.map((item) => ({
      productId: item.productId ?? undefined,
      kitId: item.kitId ?? undefined,
      quantity: item.quantity,
    }));

    const resolvedItems = data.items ? await this.resolveItems(data.items) : null;

    const quote = await this.prisma.$transaction(async (tx) => {
      if (current.status === 'Aprovado') {
        await this.applyStock(
          tx,
          current.items.map((item) => ({
            productId: item.productId ?? undefined,
            kitId: item.kitId ?? undefined,
            quantity: item.quantity,
          })),
          1,
        );
      }

      if (data.items) {
        await tx.quoteItem.deleteMany({ where: { quoteId: id } });
      }

      const updated = await tx.quote.update({
        where: { id },
        data: {
          clientName: data.clientName,
          status: nextStatus,
          ...(resolvedItems ? { items: { create: resolvedItems } } : {}),
        },
        include: quoteInclude,
      });

      if (nextStatus === 'Aprovado') {
        await this.applyStock(tx, nextItems, -1);
      }

      return updated;
    });

    return this.withTotal(quote);
  }

  async remove(id: number) {
    const current = await this.prisma.quote.findUnique({
      where: { id },
      include: { items: true },
    });
    if (!current) {
      throw new NotFoundException('Orçamento não encontrado');
    }

    await this.prisma.$transaction(async (tx) => {
      if (current.status === 'Aprovado') {
        await this.applyStock(
          tx,
          current.items.map((item) => ({
            productId: item.productId ?? undefined,
            kitId: item.kitId ?? undefined,
            quantity: item.quantity,
          })),
          1,
        );
      }

      await tx.quote.delete({ where: { id } });
    });

    return { id };
  }

  private async resolveItems(items: QuoteItemInputDto[]) {
    if (!items.length) {
      throw new BadRequestException('Adicione pelo menos um item ao orçamento');
    }

    return Promise.all(
      items.map(async (item) => {
        if (item.kitId) {
          const kit = await this.prisma.kit.findUnique({
            where: { id: item.kitId },
            include: { items: { include: { product: true } } },
          });
          if (!kit) {
            throw new NotFoundException(`Kit ${item.kitId} não encontrado`);
          }
          const unitPrice = kit.items.reduce(
            (sum, kitItem) => sum + kitItem.product.price * kitItem.quantity,
            0,
          );
          return {
            kitId: kit.id,
            description: kit.name,
            quantity: item.quantity,
            unitPrice,
          };
        }

        if (item.productId) {
          const product = await this.prisma.product.findUnique({
            where: { id: item.productId },
          });
          if (!product) {
            throw new NotFoundException(`Produto ${item.productId} não encontrado`);
          }
          return {
            productId: product.id,
            description: product.name,
            quantity: item.quantity,
            unitPrice: product.price,
          };
        }

        throw new BadRequestException('Cada item precisa de um produto ou kit');
      }),
    );
  }

  private async applyStock(tx: Tx, items: QuoteItemInputDto[], direction: 1 | -1) {
    const deltas = new Map<number, number>();

    for (const item of items) {
      if (item.productId) {
        deltas.set(
          item.productId,
          (deltas.get(item.productId) ?? 0) + item.quantity * direction,
        );
      }

      if (item.kitId) {
        const kit = await tx.kit.findUnique({
          where: { id: item.kitId },
          include: { items: true },
        });
        if (!kit) {
          throw new NotFoundException(`Kit ${item.kitId} não encontrado`);
        }
        for (const kitItem of kit.items) {
          deltas.set(
            kitItem.productId,
            (deltas.get(kitItem.productId) ?? 0) +
              kitItem.quantity * item.quantity * direction,
          );
        }
      }
    }

    for (const [productId, delta] of deltas) {
      const product = await tx.product.findUnique({ where: { id: productId } });
      if (!product) {
        throw new NotFoundException(`Produto ${productId} não encontrado`);
      }
      const nextStock = product.stock + delta;
      if (nextStock < 0) {
        throw new BadRequestException(
          `Estoque insuficiente para "${product.name}"`,
        );
      }
      await tx.product.update({
        where: { id: productId },
        data: { stock: nextStock },
      });
    }
  }
}

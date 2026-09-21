import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  await prisma.user.upsert({
    where: { email: 'admin@anadecor.com' },
    update: {},
    create: {
      full_name: 'Admin',
      email: 'admin@anadecor.com',
      password: 'admin123',
      role: 'ADMIN',
    },
  });

  const productCount = await prisma.product.count();
  if (productCount > 0) {
    return;
  }

  const products = await Promise.all(
    [
      { name: 'Toalha de mesa', category: 'Tecidos', stock: 40, price: 89 },
      { name: 'Arranjo floral', category: 'Flores', stock: 25, price: 149 },
      { name: 'Vaso decorativo', category: 'Decoração', stock: 18, price: 79 },
      { name: 'Iluminação LED', category: 'Iluminação', stock: 12, price: 199 },
      { name: 'Centro de mesa', category: 'Decoração', stock: 30, price: 59 },
      { name: 'Painel de festa', category: 'Estrutura', stock: 8, price: 349 },
      { name: 'Balões decorativos', category: 'Decoração', stock: 22, price: 45 },
      { name: 'Cortina de tecido', category: 'Tecidos', stock: 15, price: 129 },
    ].map((product) => prisma.product.create({ data: product })),
  );

  const byName = Object.fromEntries(products.map((product) => [product.name, product]));

  const kitBasico = await prisma.kit.create({
    data: {
      name: 'Kit Básico',
      status: 'Ativo',
      items: {
        create: [
          { productId: byName['Toalha de mesa'].id, quantity: 1 },
          { productId: byName['Centro de mesa'].id, quantity: 2 },
          { productId: byName['Arranjo floral'].id, quantity: 1 },
        ],
      },
    },
  });

  const kitPremium = await prisma.kit.create({
    data: {
      name: 'Kit Premium',
      status: 'Ativo',
      items: {
        create: [
          { productId: byName['Toalha de mesa'].id, quantity: 2 },
          { productId: byName['Arranjo floral'].id, quantity: 2 },
          { productId: byName['Painel de festa'].id, quantity: 1 },
          { productId: byName['Iluminação LED'].id, quantity: 1 },
        ],
      },
    },
  });

  await prisma.kit.create({
    data: {
      name: 'Kit Empresarial',
      status: 'Inativo',
      items: {
        create: [
          { productId: byName['Painel de festa'].id, quantity: 2 },
          { productId: byName['Iluminação LED'].id, quantity: 3 },
          { productId: byName['Cortina de tecido'].id, quantity: 2 },
          { productId: byName['Vaso decorativo'].id, quantity: 4 },
        ],
      },
    },
  });

  await prisma.quote.create({
    data: {
      clientName: 'João Silva',
      status: 'Pendente',
      items: {
        create: [
          {
            kitId: kitBasico.id,
            description: 'Kit Básico',
            quantity: 1,
            unitPrice: 89 + 59 * 2 + 149,
          },
        ],
      },
    },
  });

  await prisma.quote.create({
    data: {
      clientName: 'Maria Santos',
      status: 'Em Análise',
      items: {
        create: [
          {
            kitId: kitPremium.id,
            description: 'Kit Premium',
            quantity: 1,
            unitPrice: 89 * 2 + 149 * 2 + 349 + 199,
          },
        ],
      },
    },
  });

  await prisma.quote.create({
    data: {
      clientName: 'Pedro Costa',
      status: 'Pendente',
      items: {
        create: [
          {
            productId: byName['Painel de festa'].id,
            description: 'Painel de festa',
            quantity: 1,
            unitPrice: 349,
          },
          {
            productId: byName['Iluminação LED'].id,
            description: 'Iluminação LED',
            quantity: 2,
            unitPrice: 199,
          },
        ],
      },
    },
  });
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });

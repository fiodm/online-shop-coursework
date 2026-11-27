
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
    // Категорії
    const electronics = await prisma.category.upsert({
        where: { name: "Електроніка" },
        update: {},
        create: { name: "Електроніка" },
    });

    const accessories = await prisma.category.upsert({
        where: { name: "Аксесуари" },
        update: {},
        create: { name: "Аксесуари" },
    });

    // Покупці
    const customer = await prisma.customer.upsert({
        where: { email: "test@example.com" },
        update: {},
        create: {
            name: "Іван Петренко",
            email: "test@example.com",
        },
    });

    // Товари
    const products = [
        {
            name: "Ноутбук Lenovo",
            price: "25999.00",
            stock: 10,
            categoryId: electronics.id,
        },
        {
            name: "Смартфон Samsung",
            price: "18999.00",
            stock: 15,
            categoryId: electronics.id,
        },
        {
            name: "Навушники JBL",
            price: "2499.00",
            stock: 25,
            categoryId: accessories.id,
        },
    ];

    for (const product of products) {
        const existing = await prisma.product.findFirst({
            where: {
                name: product.name,
                categoryId: product.categoryId,
            },
        });

        if (!existing) {
            await prisma.product.create({
                data: product,
            });
        }
    }

    console.log("Тестові дані успішно додані!");
    console.log("Категорії: 2");
    console.log("Покупці: 1");
    console.log("Товари: 3");
}

main()
    .catch((error) => {
        console.error(error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

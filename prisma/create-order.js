const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();
async function main() {
    console.log("1. Підключаюся до бази...");

    await prisma.$connect();
    console.log("2. Підключення успішне!");

    const customer = await prisma.customer.findUnique({
        where: { email: "test@example.com" },
    });
    console.log("3. Покупця перевірено");

    if (!customer) {
        throw new Error("Покупця не знайдено!");
    }

    const laptop = await prisma.product.findFirst({
        where: { name: "Ноутбук Lenovo" },
    });

    const headphones = await prisma.product.findFirst({
        where: { name: "Навушники JBL" },
    });
    console.log("4. Товари перевірено");

    if (!laptop || !headphones) {
        throw new Error("Не знайдено потрібні товари!");
    }

    let order = await prisma.order.findFirst({
        where: { customerId: customer.id },
    });

    if (!order) {
        order = await prisma.order.create({
            data: {
                customerId: customer.id,
                status: "PROCESSING",
                orderItems: {
                    create: [
                        {
                            productId: laptop.id,
                            quantity: 1,
                            unitPrice: "25999.00",
                        },
                        {
                            productId: headphones.id,
                            quantity: 1,
                            unitPrice: "2499.00",
                        },
                    ],
                },
                payment: {
                    create: {
                        paidAt: new Date(),
                        amount: "28498.00",
                        status: "PAID",
                    },
                },
            },
        });
    }

    console.log("5. Замовлення перевірено");

    await prisma.review.upsert({
        where: {
            customerId_productId: {
                customerId: customer.id,
                productId: laptop.id,
            },
        },
        update: {},
        create: {
            customerId: customer.id,
            productId: laptop.id,
            rating: 5,
            comment: "Чудовий ноутбук, усе працює!",
        },
    });

    console.log("6. Замовлення та відгук успішно створені!");
}
main()
    .catch((error) => {
        console.error(error);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
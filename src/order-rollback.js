
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
    const customer = await prisma.customer.findUnique({
        where: { email: "test@example.com" },
    });

    const product = await prisma.product.findFirst({
        where: { name: "Ноутбук Lenovo" },
    });

    if (!customer || !product) {
        throw new Error("Не знайдено тестового покупця або товар.");
    }

    const initialStock = product.stock;

    const initialOrders = await prisma.order.count({
        where: { customerId: customer.id },
    });

    console.log("Початковий залишок:", initialStock);
    console.log("Початкова кількість замовлень:", initialOrders);

    try {
        await prisma.$transaction(async (tx) => {
            await tx.product.update({
                where: { id: product.id },
                data: {
                    stock: { decrement: 1 },
                },
            });

            await tx.order.create({
                data: {
                    customerId: customer.id,
                    status: "PENDING",
                    orderItems: {
                        create: {
                            productId: product.id,
                            quantity: 1,
                            unitPrice: product.price,
                        },
                    },
                },
            });

            throw new Error("ROLLBACK_TEST");
        });

    } catch (error) {
        if (error.message !== "ROLLBACK_TEST") {
            throw error;
        }

        console.log("\nПомилку створено навмисно.");
        console.log("Транзакцію скасовано.");
    }

    const productAfter = await prisma.product.findUnique({
        where: { id: product.id },
    });

    const ordersAfter = await prisma.order.count({
        where: { customerId: customer.id },
    });

    console.log("\nРезультат перевірки:");
    console.log("Залишок після транзакції:", productAfter.stock);
    console.log("Кількість замовлень після:", ordersAfter);

    if (
        productAfter.stock !== initialStock ||
        ordersAfter !== initialOrders
    ) {
        throw new Error("ROLLBACK не пройшов перевірку!");
    }

    console.log("\nROLLBACK працює правильно!");
}

main()
    .catch((error) => {
        console.error("Помилка:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

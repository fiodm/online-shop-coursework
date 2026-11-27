
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
    const result = await prisma.$transaction(async (tx) => {

        const customer = await tx.customer.findUnique({
            where: { email: "test@example.com" },
        });

        if (!customer) {
            throw new Error("Покупця не знайдено!");
        }

        const product = await tx.product.findFirst({
            where: { name: "Ноутбук Lenovo" },
        });

        if (!product || product.stock < 1) {
            throw new Error("Товару немає в наявності!");
        }

        await tx.product.update({
            where: { id: product.id },
            data: {
                stock: { decrement: 1 },
            },
        });

        const order = await tx.order.create({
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
            include: {
                orderItems: true,
            },
        });

        return order;
    });

    console.log("Транзакція успішна!");
    console.log("Номер замовлення:", result.id);
    console.log("Кількість товарів:", result.orderItems.length);
}

main()
    .catch((error) => {
        console.error("Помилка транзакції:", error);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

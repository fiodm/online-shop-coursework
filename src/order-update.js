
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
    const result = await prisma.$transaction(async (tx) => {

        const orders = await tx.$queryRaw`
            SELECT id, status
            FROM "Order"
            WHERE status = 'PENDING'
            ORDER BY id ASC
            LIMIT 1
            FOR UPDATE
        `;

        if (orders.length === 0) {
            console.log("Немає замовлень для оновлення.");
            return null;
        }

        const order = orders[0];

        console.log("Знайдено замовлення:", order.id);
        console.log("Поточний статус:", order.status);

        if (order.status !== "PENDING") {
            throw new Error("Неможливо оновити статус цього замовлення!");
        }

        const updated = await tx.order.updateMany({
            where: {
                id: order.id,
                status: "PENDING",
            },
            data: {
                status: "PROCESSING",
            },
        });

        if (updated.count !== 1) {
            throw new Error("Замовлення вже було змінено!");
        }

        return await tx.order.findUnique({
            where: { id: order.id },
            include: {
                customer: true,
                orderItems: true,
            },
        });
    });

    if (result) {
        console.log("Статус замовлення успішно оновлено!");
        console.log("Номер замовлення:", result.id);
        console.log("Новий статус:", result.status);
        console.log("Покупець:", result.customer.name);
        console.log("Кількість позицій:", result.orderItems.length);
    }
}

main()
    .catch((error) => {
        console.error("Помилка оновлення:", error.message);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

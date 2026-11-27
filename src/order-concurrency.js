
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function updateOrder(orderId, workerName) {
    return prisma.$transaction(async (tx) => {
        const orders = await tx.$queryRaw`
            SELECT id, status
            FROM "Order"
            WHERE id = ${orderId}
              AND status = 'PENDING'
            FOR UPDATE
        `;

        if (orders.length === 0) {
            console.log(`${workerName}: замовлення вже обробляється.`);
            return false;
        }

        console.log(`${workerName}: отримано блокування.`);

        await tx.$queryRaw`SELECT 1 FROM pg_sleep(2)`;

        const updated = await tx.order.updateMany({
            where: {
                id: orderId,
                status: "PENDING",
            },
            data: {
                status: "PROCESSING",
            },
        });

        console.log(
            `${workerName}: ${updated.count === 1 ? "статус оновлено." : "оновлення не виконано."}`
        );

        return updated.count === 1;
    });
}

async function main() {
    const customer = await prisma.customer.findUnique({
        where: { email: "test@example.com" },
    });

    if (!customer) {
        throw new Error("Тестового покупця не знайдено.");
    }

    const order = await prisma.order.create({
        data: {
            customerId: customer.id,
            status: "PENDING",
        },
    });

    console.log("Створено тестове замовлення:", order.id);
    console.log("Запускаємо дві транзакції одночасно...\n");

    const results = await Promise.all([
        updateOrder(order.id, "Операція 1"),
        updateOrder(order.id, "Операція 2"),
    ]);

    const finalOrder = await prisma.order.findUnique({
        where: { id: order.id },
    });

    console.log("\nРезультат тесту:");
    console.log("Успішних оновлень:", results.filter(Boolean).length);
    console.log("Фінальний статус:", finalOrder.status);

    if (results.filter(Boolean).length !== 1 ||
        finalOrder.status !== "PROCESSING") {
        throw new Error("Перевірка конкурентного доступу не пройдена.");
    }

    console.log("Перевірка конкурентного доступу успішна!");
}

main()
    .catch((error) => {
        console.error("Помилка:", error.message);
        process.exitCode = 1;
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

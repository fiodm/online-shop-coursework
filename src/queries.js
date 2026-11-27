
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function getProductSales() {
    console.log("\n4. Аналітика продажів за товарами:");

    const sales = await prisma.$queryRaw`
        SELECT
            p.id,
            p.name,
            COALESCE(SUM(oi.quantity), 0)::INTEGER AS total_sold,
COALESCE(SUM(oi.quantity * oi."unitPrice"), 0)::DECIMAL(12, 2) AS revenue
        FROM "Product" p
        LEFT JOIN "OrderItem" oi ON p.id = oi."productId"
        GROUP BY p.id, p.name
        ORDER BY revenue DESC NULLS LAST;
    `;

    console.table(
        sales.map((item) => ({
            id: item.id,
            name: item.name,
            totalSold: item.total_sold,
            revenue: item.revenue.toString(),
        }))
    );
}

async function main() {
    console.log("\n1. Усі товари:");

    const products = await prisma.product.findMany({
        include: {
            category: true,
        },
    });

    console.table(
        products.map((product) => ({
            id: product.id,
            name: product.name,
            price: product.price.toString(),
            category: product.category.name,
            stock: product.stock,
        }))
    );

    console.log("\n2. Замовлення покупця:");

    const orders = await prisma.order.findMany({
        where: {
            customer: {
                email: "test@example.com",
            },
        },
        include: {
            customer: true,
            orderItems: {
                include: {
                    product: true,
                },
            },
        },
    });

    console.log(JSON.stringify(orders, null, 2));

    console.log("\n3. Суми замовлень:");

    const orderTotals = await prisma.order.findMany({
        include: {
            orderItems: true,
        },
    });

    const totals = orderTotals.map((order) => ({
        orderId: order.id,
        total: order.orderItems
            .reduce(
                (sum, item) =>
                    sum + Number(item.unitPrice) * item.quantity,
                0
            )
            .toFixed(2),
    }));

    console.table(totals);

    await getProductSales();
}

main()
    .catch((error) => {
        console.error("Помилка:", error);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

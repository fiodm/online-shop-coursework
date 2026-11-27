
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function getProductSales() {
    console.log("\n4. Аналітика продажів за товарами:");

    const sales = await prisma.$queryRaw`
        SELECT
            p.id,
            p.name,
            COALESCE(SUM(oi.quantity), 0)::INTEGER AS total_sold,
            COALESCE(
                SUM(oi.quantity * oi."unitPrice"),
                0
            )::DECIMAL(12, 2) AS revenue
        FROM "Product" p
        LEFT JOIN "OrderItem" oi
            ON p.id = oi."productId"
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

async function getCategoryAnalytics() {
    console.log("\n5. Аналітика продажів за категоріями:");

    const analytics = await prisma.$queryRaw`
        WITH category_sales AS (
            SELECT
                c.id AS category_id,
                c.name AS category_name,
                COUNT(DISTINCT p.id)::INTEGER AS products_sold,
                COUNT(DISTINCT o.id)::INTEGER AS orders_count,
                SUM(oi.quantity)::INTEGER AS units_sold,
                SUM(oi.quantity * oi."unitPrice")::DECIMAL(12, 2) AS revenue
            FROM "Category" c
            JOIN "Product" p
                ON p."categoryId" = c.id
            JOIN "OrderItem" oi
                ON oi."productId" = p.id
            JOIN "Order" o
                ON o.id = oi."orderId"
            GROUP BY c.id, c.name
            HAVING SUM(oi.quantity) > 0
        )
        SELECT
            category_id,
            category_name,
            products_sold,
            orders_count,
            units_sold,
            revenue
        FROM category_sales
        WHERE revenue > 0
        ORDER BY revenue DESC;
    `;

    console.table(
        analytics.map((item) => ({
            category: item.category_name,
            products: item.products_sold,
            orders: item.orders_count,
            unitsSold: item.units_sold,
            revenue: item.revenue.toString(),
        }))
    );
}

async function getProductsPage() {
    console.log("\n6. Вибірка товарів за ціною:");

    const minPrice = 2000;
    const maxPrice = 30000;
    const page = 1;
    const pageSize = 2;
    const offset = (page - 1) * pageSize;

    const products = await prisma.$queryRaw`
        SELECT
            p.id,
            p.name,
            p.price,
            c.name AS category
        FROM "Product" p
        JOIN "Category" c
            ON c.id = p."categoryId"
        WHERE p.price BETWEEN ${minPrice} AND ${maxPrice}
        ORDER BY p.price DESC
        LIMIT ${pageSize}
        OFFSET ${offset};
    `;

    console.table(
        products.map((product) => ({
            id: product.id,
            name: product.name,
            price: product.price.toString(),
            category: product.category,
        }))
    );
}

async function getCustomerOrdersPage() {
    console.log("\n7. Вибірка замовлень покупця:");

    const email = "test@example.com";
    const status = "PROCESSING";
    const page = 1;
    const pageSize = 2;
    const offset = (page - 1) * pageSize;

    const orders = await prisma.$queryRaw`
        SELECT
            o.id,
            o."createdAt",
            o.status,
            c.name AS customer
        FROM "Order" o
        JOIN "Customer" c
            ON c.id = o."customerId"
        WHERE c.email = ${email}
          AND o.status = ${status}::"OrderStatus"
        ORDER BY o."createdAt" DESC
        LIMIT ${pageSize}
        OFFSET ${offset};
    `;

    console.table(
        orders.map((order) => ({
            id: order.id,
            date: order.createdAt.toLocaleString("uk-UA"),
            status: order.status,
            customer: order.customer,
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
    await getCategoryAnalytics();
    await getProductsPage();
    await getCustomerOrdersPage();
}

main()
    .catch((error) => {
        console.error("Помилка:", error);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
test("Аналітика продажів за товарами повертає коректні значення", async () => {
    const sales = await prisma.$queryRaw`
        SELECT
            p.id,
            p.name,
            COALESCE(SUM(oi.quantity), 0)::INTEGER AS total_sold,
            COALESCE(
                SUM(oi.quantity * oi."unitPrice"),
                0
            )::DECIMAL(12, 2) AS revenue
        FROM "Product" p
        LEFT JOIN "OrderItem" oi
            ON p.id = oi."productId"
        GROUP BY p.id, p.name
        ORDER BY revenue DESC NULLS LAST;
    `;

    assert.ok(sales.length >= 3);

    for (const item of sales) {
        assert.ok(item.total_sold >= 0);
        assert.ok(Number(item.revenue) >= 0);
    }
});

test("Аналітика продажів за категоріями повертає коректні значення", async () => {
    const analytics = await prisma.$queryRaw`
        SELECT
            c.id AS category_id,
            c.name AS category_name,
            COUNT(DISTINCT p.id)::INTEGER AS products_sold,
            COUNT(DISTINCT o.id)::INTEGER AS orders_count,
            SUM(oi.quantity)::INTEGER AS units_sold,
            SUM(oi.quantity * oi."unitPrice")::DECIMAL(12, 2) AS revenue
        FROM "Category" c
        JOIN "Product" p
            ON p."categoryId" = c.id
        JOIN "OrderItem" oi
            ON oi."productId" = p.id
        JOIN "Order" o
            ON o.id = oi."orderId"
        GROUP BY c.id, c.name
        HAVING SUM(oi.quantity) > 0
        ORDER BY revenue DESC;
    `;

    assert.ok(analytics.length > 0);

    for (const item of analytics) {
        assert.ok(item.products_sold > 0);
        assert.ok(item.orders_count > 0);
        assert.ok(item.units_sold > 0);
        assert.ok(Number(item.revenue) > 0);
    }
});
test("CRUD: можна створити, прочитати, оновити та видалити товар", async () => {
    const category = await prisma.category.findFirst();

    assert.ok(category, "У базі має бути хоча б одна категорія");

    const productName = `Тестовий товар ${Date.now()}`;

    try {
        // CREATE
        const created = await prisma.product.create({
            data: {
                name: productName,
                price: "123.45",
                stock: 10,
                categoryId: category.id,
            },
        });

        assert.ok(created.id);

        // READ
        const found = await prisma.product.findUnique({
            where: { id: created.id },
        });

        assert.equal(found.name, productName);

        // UPDATE
        const updated = await prisma.product.update({
            where: { id: created.id },
            data: {
                price: "150.00",
                stock: 5,
            },
        });

        assert.equal(Number(updated.price), 150);
        assert.equal(updated.stock, 5);

        // DELETE
        await prisma.product.delete({
            where: { id: created.id },
        });

        const deleted = await prisma.product.findUnique({
            where: { id: created.id },
        });

        assert.equal(deleted, null);
    } finally {
        // Прибираємо тестовий товар, якщо він залишився
        await prisma.product.deleteMany({
            where: { name: productName },
        });
    }
});

test("База даних забороняє від'ємну ціну товару", async () => {
    const category = await prisma.category.findFirst();

    assert.ok(category);

    await assert.rejects(
        prisma.product.create({
            data: {
                name: `Некоректний товар ${Date.now()}`,
                price: "-100.00",
                stock: 5,
                categoryId: category.id,
            },
        })
    );
});

test("ROLLBACK скасовує зміни під час помилки транзакції", async () => {
    const category = await prisma.category.findFirst();

    assert.ok(category);

    const productName = `Rollback товар ${Date.now()}`;

    await assert.rejects(
        prisma.$transaction(async (tx) => {
            await tx.product.create({
                data: {
                    name: productName,
                    price: "100.00",
                    stock: 10,
                    categoryId: category.id,
                },
            });

            throw new Error("Тестова помилка для ROLLBACK");
        })
    );

    const product = await prisma.product.findFirst({
        where: { name: productName },
    });

    assert.equal(product, null);
});

test("Аналітичний SQL-запит повертає продажі товарів", async () => {
    const sales = await prisma.$queryRaw`
        SELECT
            p.id,
            p.name,
            COALESCE(SUM(oi.quantity), 0)::INTEGER AS total_sold,
            COALESCE(
                SUM(oi.quantity * oi."unitPrice"),
                0
            )::DECIMAL(12, 2) AS revenue
        FROM "Product" p
        LEFT JOIN "OrderItem" oi
            ON p.id = oi."productId"
        GROUP BY p.id, p.name
        ORDER BY revenue DESC NULLS LAST;
    `;

    assert.ok(sales.length > 0);

    for (const item of sales) {
        assert.ok(item.id);
        assert.ok(item.name);
        assert.ok(item.total_sold >= 0);
        assert.ok(Number(item.revenue) >= 0);
    }
});
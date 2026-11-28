
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

before(async () => {
    await prisma.$connect();
});

after(async () => {
    await prisma.$disconnect();
});

test("У базі даних є товари", async () => {
    const products = await prisma.product.findMany();

    assert.ok(products.length >= 3);
});

test("Можна знайти ноутбук Lenovo", async () => {
    const product = await prisma.product.findFirst({
        where: {
            name: "Ноутбук Lenovo",
        },
    });

    assert.ok(product);
    assert.equal(product.name, "Ноутбук Lenovo");
});

test("Покупець існує в базі даних", async () => {
    const customer = await prisma.customer.findUnique({
        where: {
            email: "test@example.com",
        },
    });

    assert.ok(customer);
    assert.equal(customer.name, "Іван Петренко");
});

test("У покупця є замовлення", async () => {
    const orders = await prisma.order.findMany({
        where: {
            customer: {
                email: "test@example.com",
            },
        },
    });

    assert.ok(orders.length >= 1);
});

test("У базі даних є категорії товарів", async () => {
    const categories = await prisma.category.findMany();

    assert.ok(categories.length >= 2);
});

test("Ціни та залишки товарів не можуть бути від'ємними", async () => {
    const products = await prisma.product.findMany();

    assert.ok(products.length > 0);

    for (const product of products) {
        assert.ok(Number(product.price) >= 0);
        assert.ok(product.stock >= 0);
    }
});

test("Кожен товар має існуючу категорію", async () => {
    const products = await prisma.product.findMany({
        include: {
            category: true,
        },
    });

    assert.ok(products.length > 0);

    for (const product of products) {
        assert.ok(product.category);
        assert.ok(product.category.name);
    }
});

test("Позиції замовлень мають правильні зв'язки", async () => {
    const items = await prisma.orderItem.findMany({
        include: {
            order: true,
            product: true,
        },
    });

    assert.ok(items.length > 0);

    for (const item of items) {
        assert.ok(item.order);
        assert.ok(item.product);
        assert.ok(item.quantity > 0);
        assert.ok(Number(item.unitPrice) >= 0);
    }
});
test("CRUD: створення, читання, оновлення та видалення товару", async () => {
    const category = await prisma.category.findFirst();
    assert.ok(category);

    const productName = `Тестовий товар ${Date.now()}`;

    try {
        const created = await prisma.product.create({
            data: {
                name: productName,
                price: "123.45",
                stock: 10,
                categoryId: category.id,
            },
        });

        const found = await prisma.product.findUnique({
            where: { id: created.id },
        });
        assert.equal(found.name, productName);

        const updated = await prisma.product.update({
            where: { id: created.id },
            data: { price: "150.00", stock: 5 },
        });
        assert.equal(Number(updated.price), 150);
        assert.equal(updated.stock, 5);

        await prisma.product.delete({
            where: { id: created.id },
        });

        const deleted = await prisma.product.findUnique({
            where: { id: created.id },
        });
        assert.equal(deleted, null);
    } finally {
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
test("Аналітичний SQL-запит повертає продажі за категоріями", async () => {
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

    assert.ok(analytics.length > 0);

    for (const item of analytics) {
        assert.ok(item.category_id);
        assert.ok(item.category_name);
        assert.ok(item.products_sold > 0);
        assert.ok(item.orders_count > 0);
        assert.ok(item.units_sold > 0);
        assert.ok(Number(item.revenue) > 0);
    }

    for (let i = 1; i < analytics.length; i++) {
        assert.ok(
            Number(analytics[i - 1].revenue) >= Number(analytics[i].revenue)
        );
    }
});

test("Фільтрація товарів за ціною та пагінація працюють правильно", async () => {
    const minPrice = 2000;
    const maxPrice = 30000;
    const pageSize = 2;
    const page = 1;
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

    assert.ok(products.length > 0, "Має бути хоча б один товар у заданому ціновому діапазоні");
    assert.ok(products.length <= pageSize);

    for (const product of products) {
        assert.ok(Number(product.price) >= minPrice);
        assert.ok(Number(product.price) <= maxPrice);
        assert.ok(product.name);
        assert.ok(product.category);
    }

    for (let i = 1; i < products.length; i++) {
        assert.ok(
            Number(products[i - 1].price) >= Number(products[i].price)
        );
    }
});

test("Фільтрація замовлень покупця за статусом і пагінація працюють правильно", async () => {
    const email = "test@example.com";
    const status = "PROCESSING";
    const pageSize = 2;
    const page = 1;
    const offset = (page - 1) * pageSize;

    const orders = await prisma.$queryRaw`
        SELECT
            o.id,
            o."createdAt",
            o.status,
            c.email AS customer_email
        FROM "Order" o
        JOIN "Customer" c
            ON c.id = o."customerId"
        WHERE c.email = ${email}
          AND o.status = ${status}::"OrderStatus"
        ORDER BY o."createdAt" DESC
        LIMIT ${pageSize}
        OFFSET ${offset};
    `;

    assert.ok(orders.length > 0, "Має бути хоча б одне замовлення зі статусом PROCESSING");
    assert.ok(orders.length <= pageSize);

    for (const order of orders) {
        assert.equal(order.customer_email, email);
        assert.equal(order.status, status);
        assert.ok(order.createdAt instanceof Date);
    }

    for (let i = 1; i < orders.length; i++) {
        assert.ok(
            orders[i - 1].createdAt >= orders[i].createdAt
        );
    }
});

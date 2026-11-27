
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
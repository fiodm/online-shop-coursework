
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

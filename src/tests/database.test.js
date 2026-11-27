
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


const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function createProduct(name, price, stock, categoryId) {
    return await prisma.product.create({
        data: {
            name,
            price,
            stock,
            categoryId,
        },
    });
}
async function getAllProducts() {
    return await prisma.product.findMany({
        include: {
            category: true,
        },
    });
}

async function updateProduct(id, newPrice, newStock) {
    return await prisma.product.update({
        where: { id },
        data: {
            price: newPrice,
            stock: newStock,
        },
    });
}
async function deleteProduct(id) {
    return await prisma.product.delete({
        where: { id },
    });
}

async function main() {
    // Знаходимо категорію
    const category = await prisma.category.findFirst({
        where: { name: "Аксесуари" },
    });

    if (!category) {
        throw new Error("Категорію не знайдено!");
    }
    let product = await prisma.product.findFirst({
        where: { name: "Миша Logitech" },
    });

    if (!product) {
        product = await createProduct(
            "Миша Logitech",
            "1299.00",
            20,
            category.id
        );
        console.log("CREATE: товар створено");
    } else {
        console.log("Товар уже існує");
    }

    console.log("READ: список товарів");
    const products = await getAllProducts();
    console.table(
        products.map((p) => ({
            id: p.id,
            name: p.name,
            price: p.price.toString(),
            stock: p.stock,
            category: p.category.name,
        }))
    );

    const updated = await updateProduct(
        product.id,
        "1399.00",
        18
    );

    console.log("UPDATE: товар оновлено", updated.name);

    console.log("CRUD перевірено успішно!");
    await deleteProduct(product.id);

    console.log("DELETE: товар видалено");
}

main()
    .catch((error) => {
        console.error("Помилка:", error);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

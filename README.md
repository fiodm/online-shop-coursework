
# Online Shop Coursework

## Опис проєкту

Навчальний проєкт інтернет-магазину, розроблений із використанням Node.js, Prisma ORM та PostgreSQL.

Проєкт дозволяє зберігати інформацію про покупців, категорії, товари, замовлення, позиції замовлень, платежі та відгуки.

## Технології

- JavaScript (Node.js)
- PostgreSQL 16
- Prisma ORM 6
- Docker та Docker Compose
- Node.js Test Runner

## Структура проєкту

- `prisma/` — схема бази даних, міграції та початкові дані.
- `src/` — CRUD-операції, транзакції та SQL-запити.
- `src/tests/` — автоматичні тести.
- `docker-compose.yml` — конфігурація PostgreSQL.

## Запуск проєкту

1. Встановити залежності:

```bash
npm install
```

2. Створити `.env`:

```env
DATABASE_URL="postgresql://shop_user:shop_password@localhost:5433/online_shop?schema=public"
```

3. Запустити PostgreSQL:

```bash
docker compose up -d
```

4. Застосувати міграції:

```bash
npx prisma migrate dev
```

5. Заповнити базу даних:

```bash
npm run seed
```

## Функціональність

- CRUD-операції з товарами.
- Робота з покупцями та замовленнями.
- Транзакційне створення замовлень.
- Отримання даних про товари та замовлення.
- Обчислення сум замовлень.
- Аналітика продажів.
- Автоматичне тестування.

## Тестування

Запуск тестів:

```bash
npm test
```

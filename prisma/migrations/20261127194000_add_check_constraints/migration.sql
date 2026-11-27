
ALTER TABLE "Product"
ADD CONSTRAINT "Product_price_check"
CHECK ("price" >= 0);

ALTER TABLE "Product"
ADD CONSTRAINT "Product_stock_check"
CHECK ("stock" >= 0);

ALTER TABLE "OrderItem"
ADD CONSTRAINT "OrderItem_quantity_check"
CHECK ("quantity" > 0);

ALTER TABLE "OrderItem"
ADD CONSTRAINT "OrderItem_unitPrice_check"
CHECK ("unitPrice" >= 0);

ALTER TABLE "Payment"
ADD CONSTRAINT "Payment_amount_check"
CHECK ("amount" >= 0);

ALTER TABLE "Review"
ADD CONSTRAINT "Review_rating_check"
CHECK ("rating" BETWEEN 1 AND 5);

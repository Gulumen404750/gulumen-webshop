-- ProductLike / ProductDismiss: termék törléskor kedvencek automatikus törlése
ALTER TABLE "ProductLike" DROP CONSTRAINT IF EXISTS "ProductLike_productId_fkey";
ALTER TABLE "ProductDismiss" DROP CONSTRAINT IF EXISTS "ProductDismiss_productId_fkey";

DELETE FROM "ProductLike" pl
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p."id" = pl."productId");

DELETE FROM "ProductDismiss" pd
WHERE NOT EXISTS (SELECT 1 FROM "Product" p WHERE p."id" = pd."productId");

ALTER TABLE "ProductLike"
  ADD CONSTRAINT "ProductLike_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ProductDismiss"
  ADD CONSTRAINT "ProductDismiss_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;
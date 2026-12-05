-- CoinGate kriptó fizetés + treasury főkönyv + árfolyam-napló (éles futtatás külön jóváhagyással)

CREATE TABLE "CryptoPayment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "provider" TEXT NOT NULL DEFAULT 'coingate',
    "providerOrderId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "priceAmountHuf" INTEGER NOT NULL,
    "priceCurrency" TEXT NOT NULL DEFAULT 'HUF',
    "payCurrency" TEXT NOT NULL,
    "payAmount" DECIMAL(38,18),
    "receiveCurrency" TEXT NOT NULL DEFAULT 'DO_NOT_CONVERT',
    "paymentUrl" TEXT,
    "callbackTokenHash" TEXT NOT NULL,
    "txHash" TEXT,
    "rawPayload" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CryptoPayment_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CryptoPayment_providerOrderId_key" ON "CryptoPayment"("providerOrderId");
CREATE INDEX "CryptoPayment_orderId_idx" ON "CryptoPayment"("orderId");
CREATE INDEX "CryptoPayment_status_createdAt_idx" ON "CryptoPayment"("status", "createdAt");

ALTER TABLE "CryptoPayment" ADD CONSTRAINT "CryptoPayment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE TABLE "CryptoLedgerEntry" (
    "id" SERIAL NOT NULL,
    "orderId" TEXT NOT NULL,
    "salePriceHuf" INTEGER NOT NULL,
    "asset" TEXT NOT NULL,
    "cryptoAmount" DECIMAL(38,18) NOT NULL,
    "rateHufPerUnit" DECIMAL(38,8) NOT NULL,
    "rateSource" TEXT NOT NULL,
    "txHash" TEXT,
    "forwardStatus" TEXT NOT NULL DEFAULT 'nincs_tovabbitva',
    "forwardTxHash" TEXT,
    "ts" TIMESTAMP(3) NOT NULL,
    "note" TEXT,

    CONSTRAINT "CryptoLedgerEntry_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "CryptoLedgerEntry_txHash_key" ON "CryptoLedgerEntry"("txHash");
CREATE INDEX "CryptoLedgerEntry_orderId_idx" ON "CryptoLedgerEntry"("orderId");

CREATE TABLE "CryptoRateLog" (
    "id" TEXT NOT NULL,
    "asset" TEXT NOT NULL,
    "fiatCurrency" TEXT NOT NULL DEFAULT 'HUF',
    "rate" DECIMAL(38,8) NOT NULL,
    "source" TEXT NOT NULL,
    "orderId" TEXT,
    "capturedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CryptoRateLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "CryptoRateLog_asset_capturedAt_idx" ON "CryptoRateLog"("asset", "capturedAt");
CREATE INDEX "CryptoRateLog_orderId_idx" ON "CryptoRateLog"("orderId");
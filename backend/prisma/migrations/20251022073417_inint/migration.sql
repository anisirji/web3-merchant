/*
  Warnings:

  - You are about to drop the column `amount` on the `Quote` table. All the data in the column will be lost.
  - You are about to drop the column `expiresAt` on the `Quote` table. All the data in the column will be lost.
  - You are about to drop the column `feeBps` on the `Quote` table. All the data in the column will be lost.
  - You are about to drop the column `side` on the `Quote` table. All the data in the column will be lost.
  - You are about to drop the column `slippage` on the `Quote` table. All the data in the column will be lost.
  - You are about to drop the column `symbol` on the `Quote` table. All the data in the column will be lost.
  - Added the required column `amountIn` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Added the required column `amountOut` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Added the required column `chainId` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Added the required column `exchangeFee` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Added the required column `slippageBps` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Added the required column `source` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tokenIn` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Added the required column `tokenOut` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Added the required column `validUntil` to the `Quote` table without a default value. This is not possible if the table is not empty.
  - Changed the type of `price` on the `Quote` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- DropIndex
DROP INDEX "public"."Quote_expiresAt_idx";

-- AlterTable
ALTER TABLE "Quote" DROP COLUMN "amount",
DROP COLUMN "expiresAt",
DROP COLUMN "feeBps",
DROP COLUMN "side",
DROP COLUMN "slippage",
DROP COLUMN "symbol",
ADD COLUMN     "amountIn" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "amountOut" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "chainId" TEXT NOT NULL,
ADD COLUMN     "exchangeFee" DOUBLE PRECISION NOT NULL,
ADD COLUMN     "slippageBps" INTEGER NOT NULL,
ADD COLUMN     "source" TEXT NOT NULL,
ADD COLUMN     "tokenIn" TEXT NOT NULL,
ADD COLUMN     "tokenOut" TEXT NOT NULL,
ADD COLUMN     "validUntil" TIMESTAMP(3) NOT NULL,
DROP COLUMN "price",
ADD COLUMN     "price" DOUBLE PRECISION NOT NULL;

-- CreateTable
CREATE TABLE "PriceFeed" (
    "id" TEXT NOT NULL,
    "chain" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "priceUSD" DOUBLE PRECISION NOT NULL,
    "source" TEXT NOT NULL,
    "timestamp" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PriceFeed_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Settlement" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "chain" TEXT NOT NULL,
    "exchangeOrderId" TEXT,
    "status" TEXT NOT NULL,
    "txHash" TEXT,
    "withdrawalId" TEXT,
    "amountIn" DOUBLE PRECISION NOT NULL,
    "amountOut" DOUBLE PRECISION NOT NULL,
    "fees" JSONB,
    "errorReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Settlement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ChainNetwork" (
    "id" TEXT NOT NULL,
    "chainId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "symbol" TEXT NOT NULL,
    "rpcUrl" TEXT NOT NULL,
    "explorerUrl" TEXT NOT NULL,
    "isEVM" BOOLEAN NOT NULL,
    "confirmations" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "supportedTokens" JSONB NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ChainNetwork_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PriceFeed_chain_token_idx" ON "PriceFeed"("chain", "token");

-- CreateIndex
CREATE INDEX "PriceFeed_timestamp_idx" ON "PriceFeed"("timestamp");

-- CreateIndex
CREATE INDEX "Settlement_orderId_idx" ON "Settlement"("orderId");

-- CreateIndex
CREATE INDEX "Settlement_status_idx" ON "Settlement"("status");

-- CreateIndex
CREATE INDEX "Settlement_chain_idx" ON "Settlement"("chain");

-- CreateIndex
CREATE INDEX "Settlement_exchangeOrderId_idx" ON "Settlement"("exchangeOrderId");

-- CreateIndex
CREATE UNIQUE INDEX "ChainNetwork_chainId_key" ON "ChainNetwork"("chainId");

-- CreateIndex
CREATE INDEX "ChainNetwork_chainId_idx" ON "ChainNetwork"("chainId");

-- CreateIndex
CREATE INDEX "ChainNetwork_isActive_idx" ON "ChainNetwork"("isActive");

-- CreateIndex
CREATE INDEX "Quote_validUntil_idx" ON "Quote"("validUntil");

-- CreateIndex
CREATE INDEX "Quote_chainId_idx" ON "Quote"("chainId");

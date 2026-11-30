-- AlterTable
ALTER TABLE "LtiIdentity" ADD COLUMN     "platformApiKeyError" TEXT,
ADD COLUMN     "platformApiKeyExpiredAt" TIMESTAMP(3);

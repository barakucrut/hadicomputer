-- AlterTable
ALTER TABLE `sales_profiles` ADD COLUMN `aiModel` VARCHAR(100) NOT NULL DEFAULT 'gpt-6-luna';

-- CreateTable
CREATE TABLE `sales_ai_runs` (
    `id` VARCHAR(191) NOT NULL,
    `profileId` VARCHAR(191) NOT NULL,
    `leadId` VARCHAR(191) NULL,
    `clientKey` VARCHAR(100) NOT NULL,
    `mode` VARCHAR(10) NOT NULL,
    `scenarioId` VARCHAR(50) NULL,
    `model` VARCHAR(100) NOT NULL,
    `provider` VARCHAR(20) NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'RUNNING',
    `contextHash` VARCHAR(64) NOT NULL,
    `pricingSnapshot` JSON NOT NULL,
    `output` JSON NULL,
    `inputTokens` INTEGER NULL,
    `outputTokens` INTEGER NULL,
    `cachedTokens` INTEGER NULL,
    `reservedMicroUsd` INTEGER NOT NULL,
    `estimatedMicroUsd` INTEGER NULL,
    `durationMs` INTEGER NULL,
    `error` VARCHAR(255) NULL,
    `ratings` JSON NULL,
    `reviewNote` VARCHAR(1000) NULL,
    `reviewedBy` VARCHAR(150) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `sales_ai_runs_profileId_createdAt_idx`(`profileId`, `createdAt`),
    INDEX `sales_ai_runs_createdAt_status_idx`(`createdAt`, `status`),
    INDEX `sales_ai_runs_leadId_idx`(`leadId`),
    UNIQUE INDEX `sales_ai_runs_profileId_clientKey_key`(`profileId`, `clientKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sales_ai_runs` ADD CONSTRAINT `sales_ai_runs_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `sales_profiles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_ai_runs` ADD CONSTRAINT `sales_ai_runs_leadId_fkey` FOREIGN KEY (`leadId`) REFERENCES `sales_leads`(`id`) ON DELETE SET NULL ON UPDATE CASCADE;

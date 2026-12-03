-- CreateTable
CREATE TABLE `sales_profiles` (
    `id` VARCHAR(191) NOT NULL,
    `ownerKey` VARCHAR(191) NOT NULL,
    `displayName` VARCHAR(150) NOT NULL,
    `tone` VARCHAR(300) NOT NULL DEFAULT 'Santai dan sopan',
    `productGuide` TEXT NULL,
    `pricingGuide` TEXT NULL,
    `paused` BOOLEAN NOT NULL DEFAULT false,
    `testOnly` BOOLEAN NOT NULL DEFAULT true,
    `desiredOnline` BOOLEAN NOT NULL DEFAULT false,
    `commandVersion` INTEGER NOT NULL DEFAULT 0,
    `connection` VARCHAR(30) NOT NULL DEFAULT 'DISCONNECTED',
    `connectedPhone` VARCHAR(20) NULL,
    `qrData` MEDIUMTEXT NULL,
    `qrExpiresAt` DATETIME(3) NULL,
    `lastError` VARCHAR(255) NULL,
    `heartbeatAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `sales_profiles_ownerKey_key`(`ownerKey`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales_test_contacts` (
    `id` VARCHAR(191) NOT NULL,
    `profileId` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `scenario` TEXT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    UNIQUE INDEX `sales_test_contacts_profileId_phone_key`(`profileId`, `phone`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales_leads` (
    `id` VARCHAR(191) NOT NULL,
    `profileId` VARCHAR(191) NOT NULL,
    `name` VARCHAR(150) NOT NULL,
    `phone` VARCHAR(20) NOT NULL,
    `city` VARCHAR(100) NOT NULL,
    `source` VARCHAR(300) NOT NULL,
    `stage` VARCHAR(30) NOT NULL DEFAULT 'PROSPECT',
    `isTest` BOOLEAN NOT NULL DEFAULT true,
    `optedOut` BOOLEAN NOT NULL DEFAULT false,
    `mode` VARCHAR(20) NOT NULL DEFAULT 'MANUAL',
    `needs` TEXT NULL,
    `objection` TEXT NULL,
    `nextAction` VARCHAR(500) NULL,
    `followUpAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    UNIQUE INDEX `sales_leads_phone_key`(`phone`),
    INDEX `sales_leads_profileId_stage_updatedAt_idx`(`profileId`, `stage`, `updatedAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales_activities` (
    `id` VARCHAR(191) NOT NULL,
    `leadId` VARCHAR(191) NOT NULL,
    `actor` VARCHAR(150) NOT NULL,
    `kind` VARCHAR(30) NOT NULL,
    `text` TEXT NOT NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `sales_activities_leadId_createdAt_idx`(`leadId`, `createdAt`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales_messages` (
    `id` VARCHAR(191) NOT NULL,
    `profileId` VARCHAR(191) NOT NULL,
    `leadId` VARCHAR(191) NOT NULL,
    `direction` VARCHAR(10) NOT NULL,
    `text` TEXT NOT NULL,
    `status` VARCHAR(20) NOT NULL DEFAULT 'QUEUED',
    `clientKey` VARCHAR(100) NOT NULL,
    `waMessageId` VARCHAR(100) NULL,
    `retryPayload` MEDIUMTEXT NULL,
    `error` VARCHAR(255) NULL,
    `sentAt` DATETIME(3) NULL,
    `createdAt` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `updatedAt` DATETIME(3) NOT NULL,

    INDEX `sales_messages_status_createdAt_idx`(`status`, `createdAt`),
    INDEX `sales_messages_leadId_createdAt_idx`(`leadId`, `createdAt`),
    UNIQUE INDEX `sales_messages_profileId_clientKey_key`(`profileId`, `clientKey`),
    UNIQUE INDEX `sales_messages_profileId_waMessageId_key`(`profileId`, `waMessageId`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `sales_worker_leases` (
    `id` VARCHAR(30) NOT NULL,
    `token` VARCHAR(64) NOT NULL,
    `heartbeatAt` DATETIME(3) NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `sales_test_contacts` ADD CONSTRAINT `sales_test_contacts_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `sales_profiles`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_leads` ADD CONSTRAINT `sales_leads_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `sales_profiles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_activities` ADD CONSTRAINT `sales_activities_leadId_fkey` FOREIGN KEY (`leadId`) REFERENCES `sales_leads`(`id`) ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_messages` ADD CONSTRAINT `sales_messages_profileId_fkey` FOREIGN KEY (`profileId`) REFERENCES `sales_profiles`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `sales_messages` ADD CONSTRAINT `sales_messages_leadId_fkey` FOREIGN KEY (`leadId`) REFERENCES `sales_leads`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateIndex
CREATE UNIQUE INDEX `sales_profiles_connectedPhone_key` ON `sales_profiles`(`connectedPhone`);

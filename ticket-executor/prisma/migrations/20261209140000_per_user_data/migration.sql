-- DropIndex
DROP INDEX "ProviderCredential_provider_org_key";

-- DropIndex
DROP INDEX "PushSubscription_endpoint_key";

-- DropIndex
DROP INDEX "RootRepoProjectMap_provider_org_project_key";

-- DropIndex
DROP INDEX "SavedOption_kind_value_key";

-- DropIndex
DROP INDEX "SprintPlan_provider_org_project_sprint_identityEmail_key";

-- DropIndex
DROP INDEX "TicketPullRequest_provider_ticketId_key";

-- AlterTable
ALTER TABLE "AutomationEvent" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "ClaudeCredential" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "DagentRun" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "NotificationHistory" DROP CONSTRAINT "NotificationHistory_pkey",
ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '',
ADD CONSTRAINT "NotificationHistory_pkey" PRIMARY KEY ("userId", "scope", "key");

-- AlterTable
ALTER TABLE "NotificationRead" DROP CONSTRAINT "NotificationRead_pkey",
ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '',
ADD CONSTRAINT "NotificationRead_pkey" PRIMARY KEY ("userId", "key");

-- AlterTable
ALTER TABLE "ProviderCredential" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "PushDelivery" DROP CONSTRAINT "PushDelivery_pkey",
ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '',
ADD CONSTRAINT "PushDelivery_pkey" PRIMARY KEY ("userId", "key");

-- AlterTable
ALTER TABLE "PushSubscription" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "QaReplyDraft" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "ReportDraft" DROP CONSTRAINT "ReportDraft_pkey",
ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '',
ADD CONSTRAINT "ReportDraft_pkey" PRIMARY KEY ("userId", "key");

-- AlterTable
ALTER TABLE "RootRepoProjectMap" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "SavedOption" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "Setting" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '',
ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "SprintPlan" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- AlterTable
ALTER TABLE "TicketPullRequest" ADD COLUMN     "userId" TEXT NOT NULL DEFAULT '';

-- CreateIndex
CREATE INDEX "ProviderCredential_userId_idx" ON "ProviderCredential"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderCredential_userId_provider_org_key" ON "ProviderCredential"("userId", "provider", "org");

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_userId_endpoint_key" ON "PushSubscription"("userId", "endpoint");

-- CreateIndex
CREATE UNIQUE INDEX "RootRepoProjectMap_userId_provider_org_project_key" ON "RootRepoProjectMap"("userId", "provider", "org", "project");

-- CreateIndex
CREATE UNIQUE INDEX "SavedOption_userId_kind_value_key" ON "SavedOption"("userId", "kind", "value");

-- CreateIndex
CREATE UNIQUE INDEX "Setting_userId_key" ON "Setting"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "SprintPlan_userId_provider_org_project_sprint_identityEmail_key" ON "SprintPlan"("userId", "provider", "org", "project", "sprint", "identityEmail");

-- CreateIndex
CREATE UNIQUE INDEX "TicketPullRequest_userId_provider_ticketId_key" ON "TicketPullRequest"("userId", "provider", "ticketId");


-- Backfill: every row that existed before accounts belongs to the first admin.
-- With no admin yet the rows stay unowned ('') and are claimed when the admin
-- first signs in (`claimLegacyRows()` in lib/auth.ts).
DO $$
DECLARE admin_id TEXT;
BEGIN
  SELECT "id" INTO admin_id FROM "User" WHERE "role" = 'admin' ORDER BY "createdAt" LIMIT 1;
  IF admin_id IS NOT NULL THEN
    UPDATE "Setting" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "ProviderCredential" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "ClaudeCredential" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "SavedOption" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "RootRepoProjectMap" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "TicketPullRequest" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "SprintPlan" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "AutomationEvent" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "PushSubscription" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "PushDelivery" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "NotificationRead" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "ReportDraft" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "NotificationHistory" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "QaReplyDraft" SET "userId" = admin_id WHERE "userId" = '';
    UPDATE "DagentRun" SET "userId" = admin_id WHERE "userId" = '';
  END IF;
END $$;

-- AlterTable
ALTER TABLE "Service" ADD COLUMN "platformOverride" TEXT,
ADD COLUMN "offeringOverride" TEXT,
ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "featuredSort" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE INDEX "Service_featured_enabled_available_idx" ON "Service"("featured", "enabled", "available");

-- Seed the previous hardcoded FameX catalogue into the database.
UPDATE "Service" SET "featured" = true, "featuredSort" = 0, "nameOverride" = 'Instagram followers', "platformOverride" = 'Instagram', "offeringOverride" = 'Followers' WHERE "providerServiceId" = 7834;
UPDATE "Service" SET "featured" = true, "featuredSort" = 1, "nameOverride" = 'Instagram likes', "platformOverride" = 'Instagram', "offeringOverride" = 'Likes' WHERE "providerServiceId" = 1450;
UPDATE "Service" SET "featured" = true, "featuredSort" = 2, "nameOverride" = 'Instagram views', "platformOverride" = 'Instagram', "offeringOverride" = 'Views' WHERE "providerServiceId" = 5702;
UPDATE "Service" SET "featured" = true, "featuredSort" = 3, "nameOverride" = 'Instagram comments', "platformOverride" = 'Instagram', "offeringOverride" = 'Comments' WHERE "providerServiceId" = 6087;
UPDATE "Service" SET "featured" = true, "featuredSort" = 4, "nameOverride" = 'TikTok followers', "platformOverride" = 'TikTok', "offeringOverride" = 'Followers' WHERE "providerServiceId" = 6079;
UPDATE "Service" SET "featured" = true, "featuredSort" = 5, "nameOverride" = 'TikTok likes', "platformOverride" = 'TikTok', "offeringOverride" = 'Likes' WHERE "providerServiceId" = 6203;
UPDATE "Service" SET "featured" = true, "featuredSort" = 6, "nameOverride" = 'TikTok live shares', "platformOverride" = 'TikTok', "offeringOverride" = 'Shares' WHERE "providerServiceId" = 4551;
UPDATE "Service" SET "featured" = true, "featuredSort" = 7, "nameOverride" = 'TikTok views', "platformOverride" = 'TikTok', "offeringOverride" = 'Views' WHERE "providerServiceId" = 5980;
UPDATE "Service" SET "featured" = true, "featuredSort" = 8, "nameOverride" = 'TikTok comments', "platformOverride" = 'TikTok', "offeringOverride" = 'Comments' WHERE "providerServiceId" = 7535;
UPDATE "Service" SET "featured" = true, "featuredSort" = 9, "nameOverride" = 'YouTube likes', "platformOverride" = 'YouTube', "offeringOverride" = 'Likes' WHERE "providerServiceId" = 5995;
UPDATE "Service" SET "featured" = true, "featuredSort" = 10, "nameOverride" = 'YouTube views', "platformOverride" = 'YouTube', "offeringOverride" = 'Views' WHERE "providerServiceId" = 7657;
UPDATE "Service" SET "featured" = true, "featuredSort" = 11, "nameOverride" = 'YouTube comments', "platformOverride" = 'YouTube', "offeringOverride" = 'Comments' WHERE "providerServiceId" = 7662;
UPDATE "Service" SET "featured" = true, "featuredSort" = 12, "nameOverride" = 'YouTube subscribers', "platformOverride" = 'YouTube', "offeringOverride" = 'Subscribers' WHERE "providerServiceId" = 6254;
UPDATE "Service" SET "featured" = true, "featuredSort" = 13, "nameOverride" = 'X followers', "platformOverride" = 'Twitter', "offeringOverride" = 'Followers' WHERE "providerServiceId" = 6191;
UPDATE "Service" SET "featured" = true, "featuredSort" = 14, "nameOverride" = 'X likes', "platformOverride" = 'Twitter', "offeringOverride" = 'Likes' WHERE "providerServiceId" = 4470;
UPDATE "Service" SET "featured" = true, "featuredSort" = 15, "nameOverride" = 'X views', "platformOverride" = 'Twitter', "offeringOverride" = 'Views' WHERE "providerServiceId" = 7831;
UPDATE "Service" SET "featured" = true, "featuredSort" = 16, "nameOverride" = 'X retweets', "platformOverride" = 'Twitter', "offeringOverride" = 'Retweets' WHERE "providerServiceId" = 4474;
UPDATE "Service" SET "featured" = true, "featuredSort" = 17, "nameOverride" = 'X comments', "platformOverride" = 'Twitter', "offeringOverride" = 'Comments' WHERE "providerServiceId" = 1642;
UPDATE "Service" SET "featured" = true, "featuredSort" = 18, "nameOverride" = 'Facebook likes', "platformOverride" = 'Facebook', "offeringOverride" = 'Likes' WHERE "providerServiceId" = 4538;
UPDATE "Service" SET "featured" = true, "featuredSort" = 19, "nameOverride" = 'Facebook views', "platformOverride" = 'Facebook', "offeringOverride" = 'Views' WHERE "providerServiceId" = 3671;
UPDATE "Service" SET "featured" = true, "featuredSort" = 20, "nameOverride" = 'Facebook page followers', "platformOverride" = 'Facebook', "offeringOverride" = 'Page followers' WHERE "providerServiceId" = 4233;
UPDATE "Service" SET "featured" = true, "featuredSort" = 21, "nameOverride" = 'Facebook profile followers', "platformOverride" = 'Facebook', "offeringOverride" = 'Profile followers' WHERE "providerServiceId" = 4402;
UPDATE "Service" SET "featured" = true, "featuredSort" = 22, "nameOverride" = 'Facebook comments', "platformOverride" = 'Facebook', "offeringOverride" = 'Comments' WHERE "providerServiceId" = 3824;
UPDATE "Service" SET "featured" = true, "featuredSort" = 23, "nameOverride" = 'Facebook shares', "platformOverride" = 'Facebook', "offeringOverride" = 'Shares' WHERE "providerServiceId" = 7460;
UPDATE "Service" SET "featured" = true, "featuredSort" = 24, "nameOverride" = 'Facebook love reactions', "platformOverride" = 'Facebook', "offeringOverride" = 'Love reactions' WHERE "providerServiceId" = 6243;
UPDATE "Service" SET "featured" = true, "featuredSort" = 25, "nameOverride" = 'Facebook haha reactions', "platformOverride" = 'Facebook', "offeringOverride" = 'Haha reactions' WHERE "providerServiceId" = 6245;
UPDATE "Service" SET "featured" = true, "featuredSort" = 26, "nameOverride" = 'Facebook sad reactions', "platformOverride" = 'Facebook', "offeringOverride" = 'Sad reactions' WHERE "providerServiceId" = 6246;
UPDATE "Service" SET "featured" = true, "featuredSort" = 27, "nameOverride" = 'Facebook care reactions', "platformOverride" = 'Facebook', "offeringOverride" = 'Care reactions' WHERE "providerServiceId" = 6247;
UPDATE "Service" SET "featured" = true, "featuredSort" = 28, "nameOverride" = 'Facebook angry reactions', "platformOverride" = 'Facebook', "offeringOverride" = 'Angry reactions' WHERE "providerServiceId" = 6248;
UPDATE "Service" SET "featured" = true, "featuredSort" = 29, "nameOverride" = 'Telegram members', "platformOverride" = 'Telegram', "offeringOverride" = 'Members' WHERE "providerServiceId" = 6350;
UPDATE "Service" SET "featured" = true, "featuredSort" = 30, "nameOverride" = 'Telegram votes', "platformOverride" = 'Telegram', "offeringOverride" = 'Votes' WHERE "providerServiceId" = 3174;
UPDATE "Service" SET "featured" = true, "featuredSort" = 31, "nameOverride" = 'Telegram reactions', "platformOverride" = 'Telegram', "offeringOverride" = 'Reactions' WHERE "providerServiceId" = 6164;
UPDATE "Service" SET "featured" = true, "featuredSort" = 32, "nameOverride" = 'Telegram story views', "platformOverride" = 'Telegram', "offeringOverride" = 'Story views' WHERE "providerServiceId" = 6559;
UPDATE "Service" SET "featured" = true, "featuredSort" = 33, "nameOverride" = 'Telegram polls', "platformOverride" = 'Telegram', "offeringOverride" = 'Polls' WHERE "providerServiceId" = 6584;

CREATE TYPE "BillingPlan" AS ENUM ('free', 'teacher', 'organization');

CREATE TABLE "BillingPreference" (
    "userId" UUID NOT NULL,
    "planId" "BillingPlan" NOT NULL DEFAULT 'free',
    "participants" INTEGER,
    "universityRequestedAt" TIMESTAMP(3),
    CONSTRAINT "BillingPreference_pkey" PRIMARY KEY ("userId"),
    CONSTRAINT "BillingPreference_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "BillingPreference_participants_check" CHECK (
        ("planId" = 'organization' AND "participants" IS NOT NULL AND "participants" BETWEEN 1 AND 1000000)
        OR ("planId" <> 'organization' AND "participants" IS NULL)
    )
);

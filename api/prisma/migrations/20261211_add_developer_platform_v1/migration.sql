-- Print Bazaar 2.0 Developer Platform V1.0 (Non-destructive additive migration)
-- Safe for zero-downtime deployment via `npx prisma migrate deploy`

CREATE TYPE "DeveloperEnvironment" AS ENUM ('PRODUCTION', 'SANDBOX');
CREATE TYPE "DeveloperApplicationStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'REVOKED');
CREATE TYPE "DeveloperApiKeyStatus" AS ENUM ('ACTIVE', 'ROTATED', 'REVOKED');
CREATE TYPE "DeveloperUsageWindowType" AS ENUM ('MINUTE', 'DAY');

CREATE TABLE "DeveloperApplication" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "environment" "DeveloperEnvironment" NOT NULL DEFAULT 'PRODUCTION',
    "status" "DeveloperApplicationStatus" NOT NULL DEFAULT 'ACTIVE',
    "rateLimitPerMinute" INTEGER NOT NULL DEFAULT 60,
    "rateLimitPerDay" INTEGER NOT NULL DEFAULT 5000,
    "ipAllowlist" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "metadata" JSONB,
    "createdById" TEXT,
    "lastUsedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperApplication_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperApiScope" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "scope" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeveloperApiScope_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperApiKey" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "name" TEXT NOT NULL DEFAULT 'Primary Key',
    "keyId" TEXT NOT NULL,
    "keyPrefix" TEXT NOT NULL,
    "secretCiphertext" TEXT NOT NULL,
    "secretIv" TEXT NOT NULL,
    "secretAuthTag" TEXT NOT NULL,
    "status" "DeveloperApiKeyStatus" NOT NULL DEFAULT 'ACTIVE',
    "expiresAt" TIMESTAMP(3),
    "revokedAt" TIMESTAMP(3),
    "lastUsedAt" TIMESTAMP(3),
    "createdById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperApiKey_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperRequestNonce" (
    "id" TEXT NOT NULL,
    "apiKeyId" TEXT NOT NULL,
    "nonce" TEXT NOT NULL,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeveloperRequestNonce_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperApiUsage" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "windowType" "DeveloperUsageWindowType" NOT NULL,
    "windowStart" TIMESTAMP(3) NOT NULL,
    "requestCount" INTEGER NOT NULL DEFAULT 0,
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "rateLimitHits" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperApiUsage_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperApiRequestLog" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "applicationId" TEXT,
    "apiKeyId" TEXT,
    "operation" TEXT NOT NULL,
    "method" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "httpStatus" INTEGER NOT NULL,
    "latencyMs" INTEGER NOT NULL,
    "errorCode" TEXT,
    "ipAddress" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "DeveloperApiRequestLog_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CustomerVerificationChallenge" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "identifierHash" TEXT NOT NULL,
    "customerId" TEXT,
    "channel" TEXT NOT NULL DEFAULT 'SMS',
    "otpHash" TEXT NOT NULL,
    "otpSalt" TEXT NOT NULL,
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "maxAttempts" INTEGER NOT NULL DEFAULT 5,
    "resendCount" INTEGER NOT NULL DEFAULT 0,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "consumedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerVerificationChallenge_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "CustomerReadSession" (
    "id" TEXT NOT NULL,
    "applicationId" TEXT NOT NULL,
    "customerId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "scopes" TEXT[] DEFAULT ARRAY['orders:read']::TEXT[],
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "CustomerReadSession_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "DeveloperPlatformSetting" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "integrationEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sandboxEnabled" BOOLEAN NOT NULL DEFAULT false,
    "defaultRateLimitPerMinute" INTEGER NOT NULL DEFAULT 60,
    "defaultRateLimitPerDay" INTEGER NOT NULL DEFAULT 5000,
    "logRetentionDays" INTEGER NOT NULL DEFAULT 30,
    "timestampToleranceSeconds" INTEGER NOT NULL DEFAULT 300,
    "requireHttpsInProduction" BOOLEAN NOT NULL DEFAULT true,
    "otpEnabled" BOOLEAN NOT NULL DEFAULT false,
    "otpExpirySeconds" INTEGER NOT NULL DEFAULT 300,
    "otpMaxAttempts" INTEGER NOT NULL DEFAULT 5,
    "updatedById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DeveloperPlatformSetting_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "DeveloperApplication_status_idx" ON "DeveloperApplication"("status");
CREATE INDEX "DeveloperApplication_environment_idx" ON "DeveloperApplication"("environment");
CREATE INDEX "DeveloperApplication_createdAt_idx" ON "DeveloperApplication"("createdAt");

CREATE UNIQUE INDEX "DeveloperApiScope_applicationId_scope_key" ON "DeveloperApiScope"("applicationId", "scope");
CREATE INDEX "DeveloperApiScope_applicationId_idx" ON "DeveloperApiScope"("applicationId");
CREATE INDEX "DeveloperApiScope_scope_idx" ON "DeveloperApiScope"("scope");

CREATE UNIQUE INDEX "DeveloperApiKey_keyId_key" ON "DeveloperApiKey"("keyId");
CREATE INDEX "DeveloperApiKey_applicationId_status_idx" ON "DeveloperApiKey"("applicationId", "status");
CREATE INDEX "DeveloperApiKey_expiresAt_idx" ON "DeveloperApiKey"("expiresAt");

CREATE UNIQUE INDEX "DeveloperRequestNonce_apiKeyId_nonce_key" ON "DeveloperRequestNonce"("apiKeyId", "nonce");
CREATE INDEX "DeveloperRequestNonce_expiresAt_idx" ON "DeveloperRequestNonce"("expiresAt");

CREATE UNIQUE INDEX "DeveloperApiUsage_applicationId_windowType_windowStart_key" ON "DeveloperApiUsage"("applicationId", "windowType", "windowStart");
CREATE INDEX "DeveloperApiUsage_windowType_windowStart_idx" ON "DeveloperApiUsage"("windowType", "windowStart");

CREATE INDEX "DeveloperApiRequestLog_applicationId_createdAt_idx" ON "DeveloperApiRequestLog"("applicationId", "createdAt");
CREATE INDEX "DeveloperApiRequestLog_httpStatus_createdAt_idx" ON "DeveloperApiRequestLog"("httpStatus", "createdAt");
CREATE INDEX "DeveloperApiRequestLog_requestId_idx" ON "DeveloperApiRequestLog"("requestId");
CREATE INDEX "DeveloperApiRequestLog_createdAt_idx" ON "DeveloperApiRequestLog"("createdAt");

CREATE INDEX "CustomerVerificationChallenge_applicationId_identifierHash__idx" ON "CustomerVerificationChallenge"("applicationId", "identifierHash", "createdAt");
CREATE INDEX "CustomerVerificationChallenge_expiresAt_idx" ON "CustomerVerificationChallenge"("expiresAt");

CREATE UNIQUE INDEX "CustomerReadSession_tokenHash_key" ON "CustomerReadSession"("tokenHash");
CREATE INDEX "CustomerReadSession_applicationId_customerId_idx" ON "CustomerReadSession"("applicationId", "customerId");
CREATE INDEX "CustomerReadSession_expiresAt_idx" ON "CustomerReadSession"("expiresAt");

ALTER TABLE "DeveloperApiScope" ADD CONSTRAINT "DeveloperApiScope_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperApiKey" ADD CONSTRAINT "DeveloperApiKey_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperRequestNonce" ADD CONSTRAINT "DeveloperRequestNonce_apiKeyId_fkey" FOREIGN KEY ("apiKeyId") REFERENCES "DeveloperApiKey"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperApiUsage" ADD CONSTRAINT "DeveloperApiUsage_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "DeveloperApiRequestLog" ADD CONSTRAINT "DeveloperApiRequestLog_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "DeveloperApiRequestLog" ADD CONSTRAINT "DeveloperApiRequestLog_apiKeyId_fkey" FOREIGN KEY ("apiKeyId") REFERENCES "DeveloperApiKey"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "CustomerVerificationChallenge" ADD CONSTRAINT "CustomerVerificationChallenge_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CustomerReadSession" ADD CONSTRAINT "CustomerReadSession_applicationId_fkey" FOREIGN KEY ("applicationId") REFERENCES "DeveloperApplication"("id") ON DELETE CASCADE ON UPDATE CASCADE;

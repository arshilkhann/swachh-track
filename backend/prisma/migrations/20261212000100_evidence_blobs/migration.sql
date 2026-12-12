CREATE TABLE "evidence_blobs" (
    "storage_key" TEXT NOT NULL,
    "bytes" BYTEA NOT NULL,
    CONSTRAINT "evidence_blobs_pkey" PRIMARY KEY ("storage_key")
);

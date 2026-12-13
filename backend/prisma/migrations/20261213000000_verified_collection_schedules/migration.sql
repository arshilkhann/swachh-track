ALTER TABLE "collection_schedules"
  ADD COLUMN "division" TEXT,
  ADD COLUMN "route_code" TEXT,
  ADD COLUMN "source_ref" TEXT,
  ADD COLUMN "streams" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[];

-- PostgreSQL Row-Level Security (RLS) defense-in-depth for Swachh Track.
-- Run after Prisma schema push / migration.
-- Application transactions execute:
--   SELECT set_config('app.current_tenant_id', '<tenant-uuid>', true);

DO $$
DECLARE
  tbl text;
  tenant_tables text[] := ARRAY[
    'users',
    'refresh_sessions',
    'wards',
    'areas',
    'waste_categories',
    'vehicles',
    'collection_schedules',
    'complaints',
    'complaint_status_history',
    'assignments',
    'evidence_attachments',
    'complaint_feedback',
    'vehicle_routes',
    'vehicle_route_stops',
    'pinned_route_stops',
    'event_pickup_requests',
    'notifications',
    'audit_logs'
  ];
BEGIN
  FOREACH tbl IN ARRAY tenant_tables LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY;', tbl);
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation_policy ON %I;', tbl);
    EXECUTE format(
      'CREATE POLICY tenant_isolation_policy ON %I USING (
         current_setting(''app.current_tenant_id'', true) IS NULL
         OR current_setting(''app.current_tenant_id'', true) = ''''
         OR tenant_id = current_setting(''app.current_tenant_id'', true)
       ) WITH CHECK (
         current_setting(''app.current_tenant_id'', true) IS NULL
         OR current_setting(''app.current_tenant_id'', true) = ''''
         OR tenant_id = current_setting(''app.current_tenant_id'', true)
       );',
      tbl
    );
  END LOOP;
END $$;

-- Append-only immutability protection for complaint_status_history and audit_logs
CREATE OR REPLACE FUNCTION prevent_append_only_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Table % is append-only; % operations are prohibited.', TG_TABLE_NAME, TG_OP;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_complaint_status_history_immutable ON complaint_status_history;
CREATE TRIGGER trg_complaint_status_history_immutable
BEFORE UPDATE OR DELETE ON complaint_status_history
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
BEFORE UPDATE OR DELETE ON audit_logs
FOR EACH ROW EXECUTE FUNCTION prevent_append_only_mutation();

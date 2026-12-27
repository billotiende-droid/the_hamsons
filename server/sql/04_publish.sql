GRANT USAGE ON SCHEMA clinical_next TO api_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA clinical_next TO api_reader;
REVOKE ALL ON clinical_next.rejects FROM api_reader;
SET LOCAL lock_timeout = '10s';
DROP SCHEMA IF EXISTS clinical CASCADE;
ALTER SCHEMA clinical_next RENAME TO clinical;

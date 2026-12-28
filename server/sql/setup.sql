-- Run once as a PostgreSQL admin: psql -U postgres -f sql/setup.sql
CREATE ROLE pipeline_writer LOGIN;
CREATE ROLE api_reader LOGIN;
ALTER ROLE api_reader SET default_transaction_read_only = on;
ALTER ROLE api_reader SET statement_timeout = '5s';
GRANT pipeline_writer TO CURRENT_USER;  -- hosted admins, such as on AWS RDS, need this to create its databases
CREATE DATABASE hamsons OWNER pipeline_writer;
CREATE DATABASE hamsons_test OWNER pipeline_writer;
-- Then set both passwords without writing them in a file:
--   psql -U postgres
--   \password pipeline_writer
--   \password api_reader

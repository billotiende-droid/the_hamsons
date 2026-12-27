DROP SCHEMA IF EXISTS clinical_next CASCADE;
CREATE SCHEMA clinical_next;
SET LOCAL search_path = clinical_next, pg_temp;

CREATE TABLE patients (patient_id text PRIMARY KEY, gender text NOT NULL, death_date date);
CREATE TABLE conditions (patient_id text NOT NULL, visit_id text, start_date date NOT NULL, stop_date date,
    age_at_start int NOT NULL, code text NOT NULL, description text);
CREATE TABLE medications (patient_id text NOT NULL, visit_id text, start_date date NOT NULL, stop_date date,
    age_at_start int NOT NULL, code text, ingredients text[] NOT NULL);
CREATE TABLE observations (patient_id text NOT NULL, visit_id text, test_date date NOT NULL,
    age_at_test int NOT NULL, code text NOT NULL, description text, value float8, unit text);
CREATE TABLE rejects (source_file text NOT NULL, row_num bigint NOT NULL, reason text NOT NULL);
CREATE TABLE dataset_info (dataset_id uuid NOT NULL DEFAULT gen_random_uuid(),
    published_at timestamptz NOT NULL DEFAULT now(), is_sample boolean NOT NULL, report jsonb NOT NULL);

SET LOCAL search_path = public;

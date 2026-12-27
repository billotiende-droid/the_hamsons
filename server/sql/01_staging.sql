-- Private to this connection, and gone when the transaction ends.
CREATE TEMP TABLE run_settings (as_of date NOT NULL) ON COMMIT DROP;
CREATE TEMP TABLE unit_rules (code text, unit text, std text, mul float8, plus float8) ON COMMIT DROP;
CREATE TEMP TABLE plausible (code text, low float8, high float8) ON COMMIT DROP;
CREATE TEMP TABLE unit_mismatches (code text, unit text, note text) ON COMMIT DROP;
CREATE TEMP TABLE drug_map (description text PRIMARY KEY, ingredients text[], uncorrected text[]) ON COMMIT DROP;
CREATE TEMP TABLE changes (source_file text, rule text, affected bigint) ON COMMIT DROP;
CREATE TEMP TABLE rejects_in (source_file text, row_num bigint, reason text) ON COMMIT DROP;

CREATE TEMP TABLE patients_in (row_num bigint, row_hash text, patient_id text, days int,
    birth text, death text, gender text) ON COMMIT DROP;
CREATE TEMP TABLE conditions_in (row_num bigint, row_hash text, patient_id text, visit_id text,
    happened text, stopped text, code text, description text) ON COMMIT DROP;
CREATE TEMP TABLE medications_in (LIKE conditions_in) ON COMMIT DROP;
CREATE TEMP TABLE observations_in (row_num bigint, row_hash text, patient_id text, visit_id text,
    happened text, code text, description text, value text, unit text) ON COMMIT DROP;

-- The calendar date as written. Bad text gives NULL instead of an error.
CREATE FUNCTION pg_temp.to_day(s text) RETURNS date LANGUAGE sql STABLE AS $$
    SELECT CASE WHEN s ~ '^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$'
                 AND pg_input_is_valid(left(s, 10), 'date') THEN left(s, 10)::date END $$;

CREATE FUNCTION pg_temp.to_number(s text) RETURNS float8 LANGUAGE sql STABLE AS $$
    SELECT CASE WHEN pg_input_is_valid(s, 'float8') THEN s::float8 END $$;

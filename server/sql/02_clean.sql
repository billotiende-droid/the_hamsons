-- PATIENTS -------------------------------------------------------------------
CREATE TEMP TABLE patients_checked ON COMMIT DROP AS
WITH parsed AS (
    SELECT p.*, pg_temp.to_day(birth) AS born, pg_temp.to_day(death) AS died, s.as_of,
           row_number() OVER (PARTITION BY row_hash ORDER BY row_num) > 1 AS is_repeat
    FROM patients_in p CROSS JOIN run_settings s
), checked AS (
    SELECT *, CASE WHEN is_repeat THEN 'repeated_row'
                   WHEN patient_id IS NULL THEN 'missing_patient_id'
                   WHEN birth IS NULL THEN 'missing_birth_date'
                   WHEN born IS NULL OR born < '1880-01-01' OR born > as_of THEN 'impossible_birth_date'
              END AS problem
    FROM parsed
)
SELECT *, COALESCE(problem,
    CASE WHEN min(born) OVER same <> max(born) OVER same THEN 'conflicting_birth_dates'
         WHEN row_number() OVER (same ORDER BY row_num) > 1 THEN 'repeated_patient_id' END) AS reason
FROM checked WINDOW same AS (PARTITION BY patient_id, problem IS NULL);

INSERT INTO rejects_in SELECT 'patients', row_num, reason FROM patients_checked WHERE reason IS NOT NULL;
INSERT INTO changes SELECT 'patients', 'impossible_death_date_blanked', count(*) FROM patients_checked
WHERE reason IS NULL AND death IS NOT NULL AND (died IS NULL OR died < born OR died > as_of);

CREATE TEMP TABLE people ON COMMIT DROP AS
SELECT patient_id, born, days FROM patients_checked WHERE reason IS NULL;
ALTER TABLE people ADD PRIMARY KEY (patient_id);
ANALYZE people;

INSERT INTO clinical_next.patients
SELECT patient_id, CASE WHEN gender IN ('M', 'F') THEN gender ELSE 'unknown' END,
       CASE WHEN died BETWEEN born AND as_of THEN died + days END
FROM patients_checked WHERE reason IS NULL;

-- DIAGNOSES AND PRESCRIPTIONS ------------------------------------------------
CREATE TEMP TABLE courses_checked ON COMMIT DROP AS
WITH both_files AS (
    SELECT 'conditions' AS source, c.* FROM conditions_in c
    UNION ALL SELECT 'medications', m.* FROM medications_in m
), parsed AS (
    SELECT b.*, pg_temp.to_day(happened) AS day, pg_temp.to_day(stopped) AS stop_day,
           row_number() OVER (PARTITION BY source, row_hash ORDER BY row_num) > 1 AS is_repeat
    FROM both_files b
)
SELECT r.*, p.born, p.days, d.ingredients, d.uncorrected,
    CASE WHEN r.is_repeat THEN 'repeated_row'
         WHEN r.patient_id IS NULL THEN 'missing_patient_id'
         WHEN p.patient_id IS NULL THEN 'unknown_patient'
         WHEN r.happened IS NULL THEN 'missing_date'
         WHEN r.day IS NULL THEN 'impossible_date'
         WHEN r.day < p.born THEN 'date_before_birth'
         WHEN r.day > s.as_of THEN 'date_in_future'
         WHEN source = 'conditions' AND r.code IS NULL THEN 'missing_code'
         WHEN source = 'medications' AND r.description IS NULL THEN 'missing_drug_name'
    END AS reason
FROM parsed r CROSS JOIN run_settings s
LEFT JOIN people p USING (patient_id)
LEFT JOIN drug_map d ON r.source = 'medications' AND d.description = r.description;

INSERT INTO rejects_in SELECT source, row_num, reason FROM courses_checked WHERE reason IS NOT NULL;
INSERT INTO changes
SELECT source, rule, count(*) FROM courses_checked CROSS JOIN LATERAL (VALUES
    ('timestamp_cut_to_date', length(happened) > 10),
    ('impossible_stop_date_blanked', stopped IS NOT NULL AND (stop_day IS NULL OR stop_day < day)),
    ('drug_name_made_generic', array_to_string(ingredients, ' / ') <> description),
    ('drug_name_corrected', ingredients <> uncorrected)
) AS checks (rule, applies) WHERE reason IS NULL AND applies GROUP BY 1, 2;

INSERT INTO clinical_next.conditions
SELECT patient_id, visit_id, day + days, CASE WHEN stop_day >= day THEN stop_day + days END,
       LEAST(extract(year FROM age(day, born)), 90), code, description
FROM courses_checked WHERE reason IS NULL AND source = 'conditions';

INSERT INTO clinical_next.medications
SELECT patient_id, visit_id, day + days, CASE WHEN stop_day >= day THEN stop_day + days END,
       LEAST(extract(year FROM age(day, born)), 90), code, ingredients
FROM courses_checked WHERE reason IS NULL AND source = 'medications';

-- LAB RESULTS ----------------------------------------------------------------
-- Tests with no conversion rule use their most common unit; other units are rejected.
INSERT INTO unit_rules
SELECT DISTINCT ON (code) code, lower(unit), min(unit), 1, 0
FROM observations_in o
WHERE unit IS NOT NULL AND code IS NOT NULL AND pg_temp.to_number(value) IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM unit_rules u WHERE u.code = o.code)
GROUP BY code, lower(unit) ORDER BY code, count(*) DESC, lower(unit);
ANALYZE unit_rules;

CREATE TEMP TABLE observations_checked ON COMMIT DROP AS
WITH parsed AS (
    SELECT o.*, pg_temp.to_day(happened) AS day, pg_temp.to_number(value) AS number,
           row_number() OVER (PARTITION BY row_hash ORDER BY row_num) > 1 AS is_repeat
    FROM observations_in o
), converted AS (
    SELECT r.*, u.std, u.mul, u.plus, r.number * u.mul + u.plus AS standard_value
    FROM parsed r LEFT JOIN unit_rules u ON u.code = r.code AND u.unit = lower(r.unit)
)
SELECT r.*, p.born, p.days,
    CASE WHEN r.is_repeat THEN 'repeated_row'
         WHEN r.patient_id IS NULL THEN 'missing_patient_id'
         WHEN p.patient_id IS NULL THEN 'unknown_patient'
         WHEN r.happened IS NULL THEN 'missing_date'
         WHEN r.day IS NULL THEN 'impossible_date'
         WHEN r.day < p.born THEN 'date_before_birth'
         WHEN r.day > s.as_of THEN 'date_in_future'
         WHEN r.code IS NULL THEN 'missing_code'
         WHEN r.value IS NULL THEN 'missing_value'
         WHEN r.number IS NULL AND l.code IS NOT NULL THEN 'result_not_a_number'
         WHEN r.number IN ('NaN', 'Infinity', '-Infinity') THEN 'result_not_a_number'
         WHEN r.number IS NOT NULL AND k.code IS NOT NULL AND r.unit IS NULL THEN 'missing_unit'
         WHEN r.number IS NOT NULL AND m.code IS NOT NULL THEN 'unit_mismatch'
         WHEN r.number IS NOT NULL AND k.code IS NOT NULL AND r.std IS NULL THEN 'unknown_unit'
         WHEN r.standard_value NOT BETWEEN l.low AND l.high THEN 'implausible_value'
    END AS reason
FROM converted r CROSS JOIN run_settings s
LEFT JOIN people p USING (patient_id)
LEFT JOIN (SELECT DISTINCT code FROM unit_rules) k ON k.code = r.code
LEFT JOIN unit_mismatches m ON m.code = r.code AND m.unit = lower(r.unit)
LEFT JOIN plausible l ON l.code = r.code;

INSERT INTO rejects_in SELECT 'observations', row_num, reason FROM observations_checked WHERE reason IS NOT NULL;
INSERT INTO changes
SELECT 'observations', rule, count(*) FROM observations_checked CROSS JOIN LATERAL (VALUES
    ('timestamp_cut_to_date', length(happened) > 10),
    ('converted_to_standard_unit', number IS NOT NULL AND (mul <> 1 OR plus <> 0)),
    ('free_text_result_withheld', number IS NULL)
) AS checks (rule, applies) WHERE reason IS NULL AND applies GROUP BY 2;

INSERT INTO clinical_next.observations
SELECT patient_id, visit_id, day + days, LEAST(extract(year FROM age(day, born)), 90),
       code, description, COALESCE(standard_value, number), std
FROM observations_checked WHERE reason IS NULL;

INSERT INTO clinical_next.rejects SELECT * FROM rejects_in;

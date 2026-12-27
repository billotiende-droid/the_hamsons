-- One short row per patient and code, so counts never scan the big tables.
CREATE TABLE clinical_next.patient_diagnoses AS
SELECT code, patient_id FROM clinical_next.conditions GROUP BY 1, 2;
CREATE TABLE clinical_next.patient_drugs AS
SELECT drug, patient_id, min(start_date) AS first_date, min(age_at_start) AS age_at_first
FROM clinical_next.medications CROSS JOIN unnest(ingredients) AS drug GROUP BY 1, 2;
CREATE TABLE clinical_next.patient_labs AS   -- "any result above X" is the same as "highest result above X"
SELECT code, patient_id, min(value) AS lowest, max(value) AS highest
FROM clinical_next.observations WHERE value IS NOT NULL GROUP BY 1, 2;

ALTER TABLE clinical_next.patient_diagnoses ADD PRIMARY KEY (code, patient_id);
ALTER TABLE clinical_next.patient_drugs ADD PRIMARY KEY (drug, patient_id);
ALTER TABLE clinical_next.patient_labs ADD PRIMARY KEY (code, patient_id);

-- The dictionary behind the dropdowns. Anything held by fewer than 10 patients is left out.
CREATE TABLE clinical_next.dictionary (kind text, code text, label text NOT NULL, unit text, PRIMARY KEY (kind, code));
INSERT INTO clinical_next.dictionary
SELECT 'diagnosis', code, min(description), NULL FROM clinical_next.conditions
GROUP BY code HAVING count(DISTINCT patient_id) >= 10 AND min(description) IS NOT NULL
UNION ALL
SELECT 'drug', drug, drug, NULL FROM clinical_next.patient_drugs GROUP BY drug HAVING count(*) >= 10
UNION ALL
SELECT 'lab', code, COALESCE(min(description), code), min(unit) FROM clinical_next.observations
WHERE value IS NOT NULL GROUP BY code HAVING count(DISTINCT patient_id) >= 10;

ALTER TABLE clinical_next.conditions ADD FOREIGN KEY (patient_id) REFERENCES clinical_next.patients;
ALTER TABLE clinical_next.medications ADD FOREIGN KEY (patient_id) REFERENCES clinical_next.patients;
ALTER TABLE clinical_next.observations ADD FOREIGN KEY (patient_id) REFERENCES clinical_next.patients;
CREATE INDEX ON clinical_next.observations (code, patient_id, test_date) INCLUDE (value) WHERE value IS NOT NULL;

ANALYZE clinical_next.patients, clinical_next.conditions, clinical_next.medications, clinical_next.observations,
    clinical_next.patient_diagnoses, clinical_next.patient_drugs, clinical_next.patient_labs, clinical_next.dictionary;

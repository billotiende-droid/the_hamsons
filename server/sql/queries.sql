-- name: research question. Parameters: drug, min_age, diagnosis, lab, above
SELECT count(*) FROM clinical.patient_drugs f
WHERE f.drug = %(drug)s AND f.age_at_first >= %(min_age)s
  AND EXISTS (SELECT 1 FROM clinical.patient_diagnoses d
              WHERE d.code = %(diagnosis)s AND d.patient_id = f.patient_id)
  AND EXISTS (SELECT 1 FROM clinical.observations o
              WHERE o.code = %(lab)s AND o.patient_id = f.patient_id
                AND o.value > %(above)s AND o.test_date > f.first_date);

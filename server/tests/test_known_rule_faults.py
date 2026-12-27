"""Drug names the rules once got wrong, found on the full dataset. Kept so the faults can't come back."""
import pytest

from app.pipeline import rules


@pytest.mark.parametrize("text, name", [
    ("Abuse-Deterrent 12 HR Oxycodone Hydrochloride 15 MG Extended Release Oral Tablet", "oxycodone"),
    ("Acetaminophen/Hydrocodone", "acetaminophen / hydrocodone"),
    ("3 ML Amiodarone hydrocholoride 50 MG/ML Prefilled Syringe", "amiodarone"),
    ("NITROFURANTOIN  MACROCRYSTALS 50 MG Oral Capsule", "nitrofurantoin"),
    ("Norinyl 1+50 28 Day Pack", "mestranol / norethindrone"),
    ("Ortho Tri-Cyclen 28 Day Pack", "ethinyl estradiol / norgestimate"),
    ("Verzenio 100 MG Oral Tablet", "abemaciclib"),
])
def test_generic_names_that_once_came_out_wrong(text, name):
    assert rules.uncorrected_name(text) != name
    assert rules.generic_name(text) == name


@pytest.mark.parametrize("text", [
    "NDA020503 200 ACTUAT Albuterol 0.09 MG/ACTUAT Metered Dose Inhaler",
    "1 ML Epoetin Alfa 4000 UNT/ML Injection [Epogen]",
    "Nitrofurantoin 5 MG/ML Oral Suspension",
    "NuvaRing 0.12/0.015 MG per 24HR 21 Day Vaginal Ring",
    "Mestranol / Norethynodrel [Enovid]",
])
def test_corrections_leave_other_names_alone(text):
    assert rules.generic_name(text) == rules.uncorrected_name(text)

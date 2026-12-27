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
])
def test_generic_names_that_once_came_out_wrong(text, name):
    assert rules.uncorrected_name(text) != name
    assert rules.generic_name(text) == name


@pytest.mark.xfail(strict=True, reason="drug-name rule not fixed yet")
@pytest.mark.parametrize("text, name", [
    ("Verzenio 100 MG Oral Tablet", "abemaciclib"),
])
def test_generic_names_that_come_out_wrong(text, name):
    assert rules.generic_name(text) == name

"""Faults in the provided drug-name rules, found on the full dataset. They need a decision, so the rules are unchanged.

Each test is expected to fail. When a rule is fixed, strict mode fails the suite until its line is removed here.
"""
import pytest

from app.pipeline import rules


@pytest.mark.xfail(strict=True, reason="drug-name rule not fixed yet")
@pytest.mark.parametrize("text, name", [
    ("Abuse-Deterrent 12 HR Oxycodone Hydrochloride 15 MG Extended Release Oral Tablet", "oxycodone"),
    ("Acetaminophen/Hydrocodone", "acetaminophen / hydrocodone"),
    ("3 ML Amiodarone hydrocholoride 50 MG/ML Prefilled Syringe", "amiodarone"),
    ("NITROFURANTOIN  MACROCRYSTALS 50 MG Oral Capsule", "nitrofurantoin"),
    ("Norinyl 1+50 28 Day Pack", "mestranol / norethindrone"),
    ("Ortho Tri-Cyclen 28 Day Pack", "ethinyl estradiol / norgestimate"),
    ("Verzenio 100 MG Oral Tablet", "abemaciclib"),
])
def test_generic_names_that_come_out_wrong(text, name):
    assert rules.generic_name(text) == name

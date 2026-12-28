"""Every cleaning decision that is data rather than logic lives here."""
import re

COLUMNS = {
    "patients": ["Id", "BIRTHDATE", "DEATHDATE", "SSN", "DRIVERS", "PASSPORT",
                 "FIRST", "LAST", "ADDRESS", "GENDER"],
    "conditions": ["START", "STOP", "PATIENT", "ENCOUNTER", "CODE", "DESCRIPTION"],
    "medications": ["START", "STOP", "PATIENT", "ENCOUNTER", "CODE", "DESCRIPTION"],
    "observations": ["DATE", "PATIENT", "ENCOUNTER", "CODE", "DESCRIPTION", "VALUE", "UNITS"],
}

# (LOINC, unit as written in lower case, standard unit, multiply by, then add)
UNIT_RULES = [("4548-4", "%", "%", 1, 0), ("4548-4", "mmol/mol", "%", 0.09148, 2.152)]
for _code, _per_mmol in [("2339-0", 18.016), ("2345-7", 18.016),   # glucose
                         ("2093-3", 38.67), ("18262-6", 38.67), ("2085-9", 38.67),  # cholesterol
                         ("2571-8", 88.57)]:                       # triglycerides
    UNIT_RULES += [(_code, "mg/dl", "mg/dL", 1, 0), (_code, "mmol/l", "mg/dL", _per_mmol, 0)]

# Kidney filtration per standard body surface area. The unit is fixed here, never chosen by how common it is.
UNIT_RULES += [("33914-3", "ml/min/{1.73_m2}", "mL/min/{1.73_m2}", 1, 0)]

# Liver enzymes: the source writes international units per litre as both U/L and [iU]/L.
for _code in ("1742-6", "1920-8", "6768-6"):  # ALT, AST, alkaline phosphatase
    UNIT_RULES += [(_code, "u/l", "U/L", 1, 0), (_code, "[iu]/l", "U/L", 1, 0)]

# Globulin (10834-0) has no rule on purpose. Its g/L and g/dL values are the same size in the source, so one label is
# wrong, and converting between them would invent results. The rarer g/dL is rejected as an unknown unit.

# (LOINC, unit in lower case, note). Known units that measure something else, so they are never pooled or converted.
UNIT_MISMATCHES = [("33914-3", "ml/min",
                    "Not adjusted for body surface area, and that adjustment is not assumed. Rejected, not pooled with "
                    "mL/min/{1.73_m2}. A separate mL/min series would need its own cohort and under-10 check.")]

# Values outside these limits, in the standard unit, are treated as errors.
PLAUSIBLE = [("4548-4", 2, 25), ("2339-0", 10, 2000), ("2345-7", 10, 2000)]

# Products recorded by brand only, with no ingredient in the text.
BRANDS = {
    "yaz": "drospirenone / ethinyl estradiol",
    "natazia": "dienogest / estradiol valerate",
    "trinessa": "ethinyl estradiol / norgestimate",
    "levora": "ethinyl estradiol / levonorgestrel",
    "seasonique": "ethinyl estradiol / levonorgestrel",
    "nuvaring": "ethinyl estradiol / etonogestrel",
    "jolivette": "norethindrone", "camila": "norethindrone", "errin": "norethindrone",
    "mirena": "levonorgestrel", "kyleena": "levonorgestrel",
    "liletta": "levonorgestrel", "skyla": "levonorgestrel",
    "nexplanon": "etonogestrel",
}
SALTS = {"hydrochloride", "sodium", "potassium", "calcium", "sulfate", "succinate",
         "tartrate", "maleate", "besylate", "phosphate", "citrate", "acetate",
         "fumarate", "bitartrate", "mesylate", "hydrobromide", "propionate"}
MINERALS = {"ferrous", "magnesium", "calcium", "sodium", "potassium", "lithium", "zinc"}

# Fixes made to the text before the name rules run. Each run reports the patients counted before and after them.
CORRECTIONS = [(re.compile(pattern, re.I), replacement) for pattern, replacement in [
    (r"^abuse-deterrent\s+", ""),                      # a tablet feature, not a drug
    (r"^([a-z]{4,})/(?=[a-z]{4,}$)", r"\1 / "),         # Acetaminophen/Hydrocodone
    (r"\bhydrocholoride\b", "hydrochloride"),          # spelling mistake in the source
    (r"\s+macrocrystals\b", ""),                       # a form of nitrofurantoin
    (r"^norinyl 1\+50\b.*$", "mestranol / norethindrone"),
    (r"^ortho tri-cyclen\b.*$", "ethinyl estradiol / norgestimate"),
    (r"^verzenio\b.*$", "abemaciclib"),
]]

_LEAD = re.compile(r"^(nda\d+\s+)?(\d[\d.]*\s*(hr|ml|actuat|day)\s+)*", re.I)
_STRENGTH = re.compile(r"\s+\d[\d.,/]*\s*(mg|mcg|ug|ml|g|unt|meq|mmol|hr|day|%).*$", re.I)
_FORM = re.compile(r"\s+(oral|injectable|topical|extended|delayed|chewable|prefilled|"
                   r"injection|tablet|capsule|solution|suspension|pack|cream|ointment)\b.*$", re.I)


def generic_name(description: str) -> str:
    """'24 HR Metformin hydrochloride 500 MG Oral Tablet' -> 'metformin'."""
    for pattern, replacement in CORRECTIONS:
        description = pattern.sub(replacement, description)
    return uncorrected_name(description)


def uncorrected_name(description: str) -> str:
    """The name without CORRECTIONS, also used to report what they changed."""
    text = re.sub(r"\[.*?\]", " ", description).strip()
    names = set()
    for part in re.split(r"\s+/\s+", text):
        part = _FORM.sub("", _STRENGTH.sub("", _LEAD.sub("", part.strip())))
        words = part.lower().replace(",", "").split()
        while len(words) > 1 and words[-1] in SALTS and words[0] not in MINERALS:
            words.pop()
        if words:
            names.add(" ".join(words))
    name = " / ".join(sorted(names)) or description.lower()
    first = name.split()[0]
    return BRANDS.get(first, name)

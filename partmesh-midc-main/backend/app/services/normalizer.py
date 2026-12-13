import re
from app.schemas import NormalizedPart

CATEGORY_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    ("Bearing", re.compile(r"\b(brg|bearing|bearings|ball\s*brg|roller\s*brg|pillow\s*block)\b", re.I)),
    ("Sensor", re.compile(r"\b(sensor|proximity|inductive|photoelectric|thermocouple|rtd|encoder)\b", re.I)),
    ("Valve", re.compile(r"\b(valve|solenoid|pneumatic|hydraulic|nrv|check\s*valve|ball\s*valve)\b", re.I)),
    ("Belt", re.compile(r"\b(belt|v-?belt|timing\s*belt|cogged|poly-?v)\b", re.I)),
    ("Seal", re.compile(r"\b(seal|oil\s*seal|o-?ring|gasket|mech\s*seal)\b", re.I)),
    ("Motor", re.compile(r"\b(motor|induction\s*motor|servo|stepper|gearbox)\b", re.I)),
    ("Switchgear", re.compile(r"\b(contactor|relay|mcb|mccb|breaker|fuse|overload|plc|vfd)\b", re.I)),
    ("Fastener", re.compile(r"\b(bolt|nut|washer|stud|screw|allen)\b", re.I)),
]

KNOWN_MANUFACTURERS: list[str] = [
    "SKF",
    "FAG",
    "NSK",
    "NTN",
    "TIMKEN",
    "NBC",
    "INA",
    "OMRON",
    "SIEMENS",
    "SCHNEIDER",
    "ABB",
    "FESTO",
    "SMC",
    "PARKER",
    "REXROTH",
    "FENNER",
    "GATES",
    "PIX",
    "L&T",
    "CROMPTON",
    "KIRLOSKAR",
    "MITSUBISHI",
    "DELTA",
    "AUTONICS",
    "IFM",
    "PEPPERL+FUCHS",
]

QTY_PATTERN = re.compile(
    r"(?:\(|\bqty[:\s=-]*)?(\d+)\s*(?:pcs?|nos?\.?|units?|ea|sets?)\b\)?",
    re.I,
)

# Captures industrial part numbers like "6205 zz", "6205-2RS", "E2E-X5ME1", "VUVG-L14-M52-AT-G18", "B-52"
BEARING_CODE_PATTERN = re.compile(
    r"\b(\d{4,5})\s*[-]?\s*(zz|2z|2rs|rs|2rs1|c3|k|n|nr)\b",
    re.I,
)
GENERIC_PART_CODE_PATTERN = re.compile(
    r"\b([A-Z]{1,5}[-/]\d[A-Z0-9-/]{1,20}|\d{4,6}[A-Z0-9-]{0,8}|[A-Z]\d[A-Z0-9-]{2,15})\b",
    re.I,
)


def normalize_part_string(raw_text: str, explicit_qty: int | None = None) -> NormalizedPart:
    """
    Standardize noisy ledger/spreadsheet text into canonical industrial fields.

    Example:
        "brg 6205 zz SKF make (2 pcs)" ->
        category="Bearing", part_number="6205-ZZ", manufacturer="SKF", quantity_available=2
    """
    cleaned = re.sub(r"\s+", " ", raw_text).strip()

    # 1. Quantity extraction
    quantity = explicit_qty if explicit_qty is not None else 1
    if explicit_qty is None:
        qty_match = QTY_PATTERN.search(cleaned)
        if qty_match:
            try:
                quantity = max(1, int(qty_match.group(1)))
            except ValueError:
                quantity = 1

    # 2. Category detection
    category: str | None = None
    for cat_name, pattern in CATEGORY_PATTERNS:
        if pattern.search(cleaned):
            category = cat_name
            break

    # 3. Manufacturer detection
    manufacturer: str | None = None
    upper_text = cleaned.upper()
    for brand in KNOWN_MANUFACTURERS:
        if re.search(rf"(?<![A-Z0-9]){re.escape(brand)}(?![A-Z0-9])", upper_text):
            manufacturer = brand
            break

    # 4. Part / model number extraction
    part_number: str | None = None
    bearing_match = BEARING_CODE_PATTERN.search(cleaned)
    if bearing_match:
        part_number = f"{bearing_match.group(1)}-{bearing_match.group(2).upper()}"
    else:
        for match in GENERIC_PART_CODE_PATTERN.finditer(cleaned):
            candidate = match.group(1).upper()
            # Skip voltage/quantity tokens like 24VDC or 2PCS
            if re.fullmatch(r"\d+(?:V|VDC|VAC|W|KW|MM|CM|HP|PCS|NOS)", candidate):
                continue
            part_number = candidate
            break

    # 5. Build canonical display/search name
    canonical_parts = [p for p in [category, part_number, manufacturer] if p]
    if canonical_parts:
        normalized_name = " ".join(canonical_parts)
    else:
        # Fallback: strip quantity parentheticals & filler words
        stripped = QTY_PATTERN.sub("", cleaned)
        stripped = re.sub(r"\bmake\b", "", stripped, flags=re.I)
        normalized_name = re.sub(r"\s+", " ", stripped).strip() or cleaned

    return NormalizedPart(
        raw_part_name=cleaned,
        normalized_name=normalized_name,
        normalized_category=category,
        manufacturer=manufacturer,
        part_number=part_number,
        quantity_available=quantity,
    )

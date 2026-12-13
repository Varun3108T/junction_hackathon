import io
import re
from decimal import Decimal, InvalidOperation

import cv2
import numpy as np
import pandas as pd
import pytesseract
from docx import Document

from app.config import get_settings

settings = get_settings()
if settings.tesseract_cmd:
    pytesseract.pytesseract.tesseract_cmd = settings.tesseract_cmd


def preprocess_ledger_image(image_bytes: bytes) -> np.ndarray:
    """Apply grayscale, denoising, and adaptive thresholding for paper register OCR."""
    arr = np.frombuffer(image_bytes, dtype=np.uint8)
    img = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if img is None:
        raise ValueError("Unable to decode image bytes. Ensure a valid PNG/JPG file is uploaded.")

    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    # Upscale small scans to improve Tesseract character accuracy
    height, width = gray.shape
    if max(height, width) < 1200:
        gray = cv2.resize(gray, None, fx=1.5, fy=1.5, interpolation=cv2.INTER_CUBIC)

    denoised = cv2.fastNlMeansDenoising(gray, h=10)
    thresh = cv2.adaptiveThreshold(
        denoised,
        255,
        cv2.ADAPTIVE_THRESH_GAUSSIAN_C,
        cv2.THRESH_BINARY,
        31,
        11,
    )
    return thresh


def extract_lines_from_image(image_bytes: bytes) -> list[str]:
    """Run OpenCV preprocessing + Tesseract OCR and return cleaned non-empty part lines."""
    processed = preprocess_ledger_image(image_bytes)
    raw_text = pytesseract.image_to_string(processed, config="--oem 3 --psm 6")
    lines: list[str] = []
    for line in raw_text.splitlines():
        cleaned = re.sub(r"^[\s\-•*\d.)]+", "", line).strip()
        if len(cleaned) >= 3:
            lines.append(cleaned)
    return lines


def _safe_int(value: object) -> int | None:
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return None
    try:
        return max(0, int(float(str(value).strip())))
    except (ValueError, TypeError):
        return None


def _safe_decimal(value: object) -> Decimal | None:
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return None
    try:
        cleaned = re.sub(r"[^\d.]", "", str(value))
        return Decimal(cleaned) if cleaned else None
    except (InvalidOperation, ValueError):
        return None


def parse_spreadsheet_bytes(
    file_bytes: bytes, filename: str
) -> list[dict[str, object]]:
    """
    Parse irregular SME Excel (.xlsx/.xls) or CSV stock registers into
    dicts with keys: raw_part_name, quantity_available, unit_price_inr.
    """
    lower_name = filename.lower()
    if lower_name.endswith(".csv"):
        df = pd.read_csv(io.BytesIO(file_bytes))
    elif lower_name.endswith((".xlsx", ".xls")):
        df = pd.read_excel(io.BytesIO(file_bytes))
    else:
        raise ValueError("Unsupported spreadsheet format. Upload .csv, .xlsx, or .xls.")

    if df.empty:
        return []

    # Normalize column headers for flexible matching
    col_map = {str(c).strip().lower(): c for c in df.columns}
    name_col = next(
        (
            col_map[k]
            for k in col_map
            if any(tok in k for tok in ("part", "item", "desc", "material", "spare", "name"))
        ),
        df.columns[0],
    )
    qty_col = next(
        (col_map[k] for k in col_map if any(tok in k for tok in ("qty", "quant", "stock", "count"))),
        None,
    )
    price_col = next(
        (col_map[k] for k in col_map if any(tok in k for tok in ("price", "rate", "cost", "inr"))),
        None,
    )
    make_col = next(
        (col_map[k] for k in col_map if any(tok in k for tok in ("make", "brand", "mfg", "manuf"))),
        None,
    )

    records: list[dict[str, object]] = []
    for _, row in df.iterrows():
        raw_name = str(row.get(name_col, "")).strip()
        if not raw_name or raw_name.lower() == "nan":
            continue
        if make_col is not None:
            make_val = str(row.get(make_col, "")).strip()
            if make_val and make_val.lower() != "nan" and make_val.lower() not in raw_name.lower():
                raw_name = f"{raw_name} {make_val}"

        records.append(
            {
                "raw_part_name": raw_name,
                "quantity_available": _safe_int(row.get(qty_col)) if qty_col else None,
                "unit_price_inr": _safe_decimal(row.get(price_col)) if price_col else None,
            }
        )
    return records


def extract_lines_from_docx(file_bytes: bytes) -> list[str]:
    """Extract spare part lines from paragraphs and tables in a .docx stock list."""
    doc = Document(io.BytesIO(file_bytes))
    lines: list[str] = []
    for para in doc.paragraphs:
        text = para.text.strip()
        if len(text) >= 3:
            lines.append(text)
    for table in doc.tables:
        for row in table.rows:
            row_text = " ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
            if len(row_text) >= 3:
                lines.append(row_text)
    return lines

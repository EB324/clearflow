import csv
import io
from datetime import date, datetime
from dataclasses import dataclass, field


@dataclass
class ParsedRow:
    row_number: int
    date: date | None
    description: str
    amount: float | None
    parse_error: str | None = None


DATE_FORMATS = [
    "%m/%d/%Y",
    "%Y-%m-%d",
    "%d/%m/%Y",
    "%m-%d-%Y",
    "%m/%d/%y",
    "%d-%m-%Y",
    "%Y/%m/%d",
    "%b %d, %Y",
    "%d %b %Y",
]


def _parse_date(raw: str) -> date | None:
    raw = raw.strip()
    for fmt in DATE_FORMATS:
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def _parse_amount(raw: str) -> float | None:
    raw = raw.strip().replace(",", "").replace("$", "").replace("£", "").replace("€", "")
    # Handle parentheses as negative: (100.00) → -100.00
    if raw.startswith("(") and raw.endswith(")"):
        raw = "-" + raw[1:-1]
    try:
        return float(raw)
    except (ValueError, TypeError):
        return None


def _detect_columns(headers: list[str]) -> dict[str, int]:
    """Heuristic column detection from header row."""
    mapping = {}
    headers_lower = [h.strip().lower() for h in headers]

    date_keywords = ["date", "trans date", "transaction date", "posting date", "post date"]
    desc_keywords = ["description", "memo", "details", "narrative", "payee", "name"]
    amount_keywords = ["amount", "total"]
    debit_keywords = ["debit", "withdrawal", "withdrawals", "money out"]
    credit_keywords = ["credit", "deposit", "deposits", "money in"]

    for i, h in enumerate(headers_lower):
        if any(k == h or k in h for k in date_keywords) and "date" not in mapping:
            mapping["date"] = i
        elif any(k == h or k in h for k in desc_keywords) and "description" not in mapping:
            mapping["description"] = i
        elif any(k == h or k in h for k in amount_keywords) and "amount" not in mapping:
            mapping["amount"] = i
        elif any(k == h or k in h for k in debit_keywords) and "debit" not in mapping:
            mapping["debit"] = i
        elif any(k == h or k in h for k in credit_keywords) and "credit" not in mapping:
            mapping["credit"] = i

    return mapping


def parse_csv(content: bytes) -> list[ParsedRow]:
    """Parse CSV content into a list of transaction rows."""
    text = content.decode("utf-8-sig", errors="replace")
    reader = csv.reader(io.StringIO(text))
    rows_raw = list(reader)

    if len(rows_raw) < 2:
        return []

    headers = rows_raw[0]
    col_map = _detect_columns(headers)

    if "date" not in col_map:
        return [ParsedRow(row_number=1, date=None, description="", amount=None, parse_error="Could not detect date column")]

    results = []
    for i, row in enumerate(rows_raw[1:], start=2):
        if not row or all(c.strip() == "" for c in row):
            continue

        try:
            raw_date = row[col_map["date"]] if "date" in col_map else ""
            parsed_date = _parse_date(raw_date)

            desc_col = col_map.get("description")
            description = row[desc_col].strip() if desc_col is not None and desc_col < len(row) else ""

            # Handle single amount column or split debit/credit
            amount = None
            if "amount" in col_map:
                amount = _parse_amount(row[col_map["amount"]])
            elif "debit" in col_map or "credit" in col_map:
                debit = _parse_amount(row[col_map["debit"]]) if "debit" in col_map and col_map["debit"] < len(row) else None
                credit = _parse_amount(row[col_map["credit"]]) if "credit" in col_map and col_map["credit"] < len(row) else None
                if debit and debit != 0:
                    amount = -abs(debit)
                elif credit and credit != 0:
                    amount = abs(credit)
                else:
                    amount = 0.0

            error = None
            if parsed_date is None:
                error = f"Could not parse date: {raw_date}"
            if amount is None:
                error = (error + "; " if error else "") + "Could not parse amount"

            results.append(ParsedRow(
                row_number=i,
                date=parsed_date,
                description=description,
                amount=amount,
                parse_error=error,
            ))
        except (IndexError, Exception) as e:
            results.append(ParsedRow(
                row_number=i,
                date=None,
                description="",
                amount=None,
                parse_error=str(e),
            ))

    return results

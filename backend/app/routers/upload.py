import hashlib
import os
import tempfile
from datetime import date

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Account, SourceFile, Transaction, TransactionType, FileStatus
from app.schemas import ImportResult, ParsedTransaction, UploadPreview
from app.services.categorization import auto_categorize
from app.services.csv_parser import parse_csv
from app.services.transfer_detection import detect_transfers

router = APIRouter(prefix="/upload", tags=["upload"])


def _txn_hash(account_id: int, d: date, amount: float, desc: str) -> str:
    raw = f"{account_id}:{d.isoformat()}:{amount:.2f}:{desc.strip().lower()}"
    return hashlib.sha256(raw.encode()).hexdigest()[:32]


@router.post("/preview/{account_id}", response_model=UploadPreview)
async def preview_upload(
    account_id: int,
    file: UploadFile = File(...),
    db: AsyncSession = Depends(get_db),
):
    acct = (await db.execute(select(Account).where(Account.id == account_id))).scalar_one_or_none()
    if not acct:
        raise HTTPException(404, "Account not found")

    content = await file.read()
    filename = file.filename or "unknown"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext == "csv":
        rows = parse_csv(content)
    elif ext in ("pdf",):
        # PDF parsing stub — Phase 2
        raise HTTPException(501, "PDF parsing not yet implemented. Use CSV for now.")
    else:
        raise HTTPException(400, f"Unsupported file type: .{ext}")

    # Check for duplicates against existing transactions
    existing_hashes = set()
    existing_txns = (await db.execute(
        select(Transaction).where(Transaction.account_id == account_id)
    )).scalars().all()
    for t in existing_txns:
        existing_hashes.add(_txn_hash(account_id, t.date, t.amount, t.description))

    parsed = []
    dup_count = 0
    for row in rows:
        is_dup = False
        if row.date and row.amount is not None:
            h = _txn_hash(account_id, row.date, row.amount, row.description)
            is_dup = h in existing_hashes
            if is_dup:
                dup_count += 1
        parsed.append(ParsedTransaction(
            row_number=row.row_number,
            date=row.date,
            description=row.description,
            amount=row.amount,
            is_duplicate=is_dup,
            parse_error=row.parse_error,
        ))

    return UploadPreview(
        filename=filename,
        file_type=ext,
        transactions=parsed,
        total_rows=len(parsed),
        parseable_rows=sum(1 for p in parsed if p.date and p.amount is not None),
        duplicate_count=dup_count,
        transfer_candidates=0,
    )


@router.post("/import/{account_id}", response_model=ImportResult)
async def import_transactions(
    account_id: int,
    file: UploadFile = File(...),
    skip_duplicates: bool = True,
    db: AsyncSession = Depends(get_db),
):
    acct = (await db.execute(select(Account).where(Account.id == account_id))).scalar_one_or_none()
    if not acct:
        raise HTTPException(404, "Account not found")

    content = await file.read()
    filename = file.filename or "unknown"
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else ""

    if ext != "csv":
        raise HTTPException(400, "Only CSV import is supported in this version.")

    rows = parse_csv(content)

    # Record source file
    sf = SourceFile(
        account_id=account_id,
        filename=filename,
        file_type=ext,
        row_count=len(rows),
        status=FileStatus.processed,
    )
    db.add(sf)
    await db.flush()

    # Existing hashes for dedup
    existing_hashes = set()
    if skip_duplicates:
        existing_txns = (await db.execute(
            select(Transaction).where(Transaction.account_id == account_id)
        )).scalars().all()
        for t in existing_txns:
            existing_hashes.add(_txn_hash(account_id, t.date, t.amount, t.description))

    imported = 0
    dup_count = 0

    for row in rows:
        if not row.date or row.amount is None:
            continue

        if skip_duplicates:
            h = _txn_hash(account_id, row.date, row.amount, row.description)
            if h in existing_hashes:
                dup_count += 1
                continue
            existing_hashes.add(h)

        txn_type = TransactionType.income if row.amount > 0 else TransactionType.expense
        cat_id = await auto_categorize(row.description, txn_type, db)

        txn = Transaction(
            account_id=account_id,
            date=row.date,
            description=row.description,
            amount=row.amount,
            type=txn_type,
            category_id=cat_id,
            source_file_id=sf.id,
            source_row_number=row.row_number,
        )
        db.add(txn)
        imported += 1

    await db.flush()

    # Run transfer detection on newly imported transactions
    transfer_count, review_count = await detect_transfers(account_id, db)

    return ImportResult(
        imported_count=imported,
        duplicate_count=dup_count,
        transfer_count=transfer_count,
        needs_review_count=review_count,
    )

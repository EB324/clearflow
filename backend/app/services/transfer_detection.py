from datetime import timedelta

from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import settings
from app.models import Transaction, TransactionType, TransferConfidence

# Keywords that boost transfer confidence
TRANSFER_KEYWORDS = [
    "transfer", "xfer", "payment thank you", "online payment",
    "autopay", "ach payment", "wire", "zelle",
]


def _has_transfer_keyword(desc: str) -> bool:
    desc_lower = desc.lower()
    return any(kw in desc_lower for kw in TRANSFER_KEYWORDS)


async def detect_transfers(account_id: int, db: AsyncSession) -> tuple[int, int]:
    """
    After importing transactions for an account, scan for potential
    transfer matches against other accounts.

    Returns (matched_count, needs_review_count).
    """
    tolerance = timedelta(days=settings.transfer_date_tolerance_days)
    min_amount = settings.transfer_min_amount

    # Get recently imported, unmatched transactions for this account
    new_txns = (await db.execute(
        select(Transaction).where(
            and_(
                Transaction.account_id == account_id,
                Transaction.transfer_pair_id == None,
                Transaction.is_transfer_override == False,
                func.abs(Transaction.amount) >= min_amount,
            )
        )
    )).scalars().all()

    matched = 0
    needs_review = 0

    for txn in new_txns:
        if txn.transfer_pair_id is not None:
            continue  # Already matched in this pass

        target_amount = -txn.amount  # Opposite sign
        date_min = txn.date - tolerance
        date_max = txn.date + tolerance

        # Find candidates in OTHER accounts
        candidates = (await db.execute(
            select(Transaction).where(
                and_(
                    Transaction.account_id != account_id,
                    Transaction.amount == target_amount,
                    Transaction.date >= date_min,
                    Transaction.date <= date_max,
                    Transaction.transfer_pair_id == None,
                    Transaction.is_transfer_override == False,
                )
            ).order_by(func.abs(Transaction.date - txn.date))
        )).scalars().all()

        if not candidates:
            continue

        if len(candidates) == 1:
            candidate = candidates[0]
            # Determine confidence
            day_diff = abs((txn.date - candidate.date).days)
            has_keyword = _has_transfer_keyword(txn.description) or _has_transfer_keyword(candidate.description)

            if day_diff <= 1 or has_keyword:
                confidence = TransferConfidence.high
            elif day_diff <= 3:
                confidence = TransferConfidence.medium
                needs_review += 1
            else:
                confidence = TransferConfidence.low
                needs_review += 1

            # Link the pair
            txn.transfer_pair_id = candidate.id
            txn.transfer_confidence = confidence
            txn.type = TransactionType.transfer
            candidate.transfer_pair_id = txn.id
            candidate.transfer_confidence = confidence
            candidate.type = TransactionType.transfer
            matched += 1

        else:
            # Ambiguous — multiple candidates. Flag all for review.
            needs_review += 1

    await db.flush()
    return matched, needs_review

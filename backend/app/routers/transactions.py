from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Account, Category, Transaction, TransactionType
from app.schemas import TransactionCreate, TransactionOut, TransactionUpdate

router = APIRouter(prefix="/transactions", tags=["transactions"])


def _txn_to_out(txn: Transaction, account_name: str | None = None, category_name: str | None = None) -> TransactionOut:
    d = TransactionOut.model_validate(txn)
    d.account_name = account_name
    d.category_name = category_name
    return d


@router.get("", response_model=list[TransactionOut])
async def list_transactions(
    account_ids: list[int] | None = Query(None),
    category_ids: list[int] | None = Query(None),
    types: list[TransactionType] | None = Query(None),
    date_from: str | None = None,
    date_to: str | None = None,
    search: str | None = None,
    limit: int = 100,
    offset: int = 0,
    db: AsyncSession = Depends(get_db),
):
    query = (
        select(Transaction, Account.name.label("acct_name"), Category.name.label("cat_name"))
        .join(Account, Transaction.account_id == Account.id)
        .outerjoin(Category, Transaction.category_id == Category.id)
    )

    if account_ids:
        query = query.where(Transaction.account_id.in_(account_ids))
    if category_ids:
        query = query.where(Transaction.category_id.in_(category_ids))
    if types:
        query = query.where(Transaction.type.in_(types))
    if date_from:
        query = query.where(Transaction.date >= date_from)
    if date_to:
        query = query.where(Transaction.date <= date_to)
    if search:
        pattern = f"%{search}%"
        query = query.where(
            or_(
                Transaction.description.ilike(pattern),
                Transaction.notes.ilike(pattern),
            )
        )

    query = query.order_by(Transaction.date.desc(), Transaction.id.desc())
    query = query.limit(limit).offset(offset)

    result = await db.execute(query)
    rows = result.all()

    return [_txn_to_out(row[0], row[1], row[2]) for row in rows]


@router.get("/count")
async def count_transactions(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(func.count(Transaction.id)))
    return {"count": result.scalar_one()}


@router.post("", response_model=TransactionOut, status_code=201)
async def create_transaction(payload: TransactionCreate, db: AsyncSession = Depends(get_db)):
    # Validate account exists
    acct = (await db.execute(select(Account).where(Account.id == payload.account_id))).scalar_one_or_none()
    if not acct:
        raise HTTPException(404, "Account not found")

    txn = Transaction(**payload.model_dump())
    db.add(txn)
    await db.flush()
    await db.refresh(txn)

    cat_name = None
    if txn.category_id:
        cat = (await db.execute(select(Category).where(Category.id == txn.category_id))).scalar_one_or_none()
        cat_name = cat.name if cat else None

    return _txn_to_out(txn, acct.name, cat_name)


@router.get("/{txn_id}", response_model=TransactionOut)
async def get_transaction(txn_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Transaction, Account.name, Category.name)
        .join(Account, Transaction.account_id == Account.id)
        .outerjoin(Category, Transaction.category_id == Category.id)
        .where(Transaction.id == txn_id)
    )
    row = result.one_or_none()
    if not row:
        raise HTTPException(404, "Transaction not found")
    return _txn_to_out(row[0], row[1], row[2])


@router.patch("/{txn_id}", response_model=TransactionOut)
async def update_transaction(
    txn_id: int, payload: TransactionUpdate, db: AsyncSession = Depends(get_db)
):
    txn = (await db.execute(select(Transaction).where(Transaction.id == txn_id))).scalar_one_or_none()
    if not txn:
        raise HTTPException(404, "Transaction not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(txn, field, value)

    await db.flush()
    await db.refresh(txn)

    acct = (await db.execute(select(Account).where(Account.id == txn.account_id))).scalar_one()
    cat_name = None
    if txn.category_id:
        cat = (await db.execute(select(Category).where(Category.id == txn.category_id))).scalar_one_or_none()
        cat_name = cat.name if cat else None

    return _txn_to_out(txn, acct.name, cat_name)


@router.delete("/{txn_id}", status_code=204)
async def delete_transaction(txn_id: int, db: AsyncSession = Depends(get_db)):
    txn = (await db.execute(select(Transaction).where(Transaction.id == txn_id))).scalar_one_or_none()
    if not txn:
        raise HTTPException(404, "Transaction not found")
    await db.delete(txn)
    await db.flush()


@router.post("/bulk-categorize")
async def bulk_categorize(
    transaction_ids: list[int],
    category_id: int,
    db: AsyncSession = Depends(get_db),
):
    for tid in transaction_ids:
        txn = (await db.execute(select(Transaction).where(Transaction.id == tid))).scalar_one_or_none()
        if txn:
            txn.category_id = category_id
    await db.flush()
    return {"updated": len(transaction_ids)}

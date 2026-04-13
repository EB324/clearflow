from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Account, Transaction
from app.schemas import AccountCreate, AccountOut, AccountUpdate, AccountWithBalance

router = APIRouter(prefix="/accounts", tags=["accounts"])


@router.get("", response_model=list[AccountWithBalance])
async def list_accounts(include_archived: bool = False, db: AsyncSession = Depends(get_db)):
    query = select(Account)
    if not include_archived:
        query = query.where(Account.is_archived == False)
    query = query.order_by(Account.type, Account.name)
    result = await db.execute(query)
    accounts = result.scalars().all()

    out = []
    for acct in accounts:
        bal_q = select(func.coalesce(func.sum(Transaction.amount), 0)).where(
            Transaction.account_id == acct.id
        )
        bal_result = await db.execute(bal_q)
        balance = bal_result.scalar_one()

        count_q = select(func.count(Transaction.id)).where(
            Transaction.account_id == acct.id
        )
        count_result = await db.execute(count_q)
        txn_count = count_result.scalar_one()

        data = AccountWithBalance.model_validate(acct)
        data.balance = float(balance)
        data.transaction_count = txn_count
        out.append(data)

    return out


@router.post("", response_model=AccountOut, status_code=201)
async def create_account(payload: AccountCreate, db: AsyncSession = Depends(get_db)):
    acct = Account(**payload.model_dump())
    db.add(acct)
    await db.flush()
    await db.refresh(acct)
    return acct


@router.get("/{account_id}", response_model=AccountWithBalance)
async def get_account(account_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Account).where(Account.id == account_id))
    acct = result.scalar_one_or_none()
    if not acct:
        raise HTTPException(404, "Account not found")

    bal_q = select(func.coalesce(func.sum(Transaction.amount), 0)).where(
        Transaction.account_id == acct.id
    )
    balance = (await db.execute(bal_q)).scalar_one()
    count = (
        await db.execute(
            select(func.count(Transaction.id)).where(Transaction.account_id == acct.id)
        )
    ).scalar_one()

    data = AccountWithBalance.model_validate(acct)
    data.balance = float(balance)
    data.transaction_count = count
    return data


@router.patch("/{account_id}", response_model=AccountOut)
async def update_account(
    account_id: int, payload: AccountUpdate, db: AsyncSession = Depends(get_db)
):
    result = await db.execute(select(Account).where(Account.id == account_id))
    acct = result.scalar_one_or_none()
    if not acct:
        raise HTTPException(404, "Account not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(acct, field, value)

    await db.flush()
    await db.refresh(acct)
    return acct


@router.delete("/{account_id}", status_code=204)
async def archive_account(account_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Account).where(Account.id == account_id))
    acct = result.scalar_one_or_none()
    if not acct:
        raise HTTPException(404, "Account not found")
    acct.is_archived = True
    await db.flush()

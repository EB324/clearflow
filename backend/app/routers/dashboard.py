from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Account, Category, Transaction, TransactionType
from app.schemas import AccountWithBalance, DashboardSummary, TransactionOut

router = APIRouter(prefix="/dashboard", tags=["dashboard"])


@router.get("", response_model=DashboardSummary)
async def get_dashboard(db: AsyncSession = Depends(get_db)):
    # All active accounts with balances
    accounts = (await db.execute(
        select(Account).where(Account.is_archived == False)
    )).scalars().all()

    assets = []
    liabilities = []

    for acct in accounts:
        bal = float((await db.execute(
            select(func.coalesce(func.sum(Transaction.amount), 0)).where(
                Transaction.account_id == acct.id
            )
        )).scalar_one())
        cnt = (await db.execute(
            select(func.count(Transaction.id)).where(Transaction.account_id == acct.id)
        )).scalar_one()

        entry = AccountWithBalance.model_validate(acct)
        entry.balance = bal
        entry.transaction_count = cnt

        if acct.type.value == "credit_card":
            liabilities.append(entry)
        else:
            assets.append(entry)

    total_assets = sum(a.balance for a in assets)
    total_liabilities = abs(sum(l.balance for l in liabilities))
    net_wealth = total_assets - total_liabilities

    # This month's cash flow
    today = date.today()
    month_start = date(today.year, today.month, 1)

    month_income = float((await db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0)).where(
            and_(
                Transaction.date >= month_start,
                Transaction.date <= today,
                Transaction.type == TransactionType.income,
            )
        )
    )).scalar_one())

    month_expenses = abs(float((await db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0)).where(
            and_(
                Transaction.date >= month_start,
                Transaction.date <= today,
                Transaction.type == TransactionType.expense,
            )
        )
    )).scalar_one()))

    # Last month's net wealth for delta
    last_month_end = month_start - timedelta(days=1)
    last_month_bal = float((await db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0)).where(
            Transaction.date <= last_month_end
        )
    )).scalar_one())

    # Recent transactions
    recent_q = (
        select(Transaction, Account.name.label("acct_name"), Category.name.label("cat_name"))
        .join(Account, Transaction.account_id == Account.id)
        .outerjoin(Category, Transaction.category_id == Category.id)
        .order_by(Transaction.date.desc(), Transaction.id.desc())
        .limit(10)
    )
    recent_rows = (await db.execute(recent_q)).all()
    recent = []
    for row in recent_rows:
        t = TransactionOut.model_validate(row[0])
        t.account_name = row[1]
        t.category_name = row[2]
        recent.append(t)

    return DashboardSummary(
        net_wealth=round(net_wealth, 2),
        net_wealth_change=round(net_wealth - last_month_bal, 2),
        total_assets=round(total_assets, 2),
        total_liabilities=round(total_liabilities, 2),
        assets_breakdown=assets,
        liabilities_breakdown=liabilities,
        month_income=round(month_income, 2),
        month_expenses=round(month_expenses, 2),
        month_net=round(month_income - month_expenses, 2),
        recent_transactions=recent,
    )

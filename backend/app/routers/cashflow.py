from datetime import date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import and_, extract, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import Category, Transaction, TransactionType
from app.schemas import CashFlowDetail, CashFlowMonth, CategoryBreakdown

router = APIRouter(prefix="/cashflow", tags=["cashflow"])


def _month_range(year: int, month: int) -> tuple[date, date]:
    start = date(year, month, 1)
    if month == 12:
        end = date(year + 1, 1, 1) - timedelta(days=1)
    else:
        end = date(year, month + 1, 1) - timedelta(days=1)
    return start, end


def _prev_month(year: int, month: int, n: int = 1) -> tuple[int, int]:
    for _ in range(n):
        month -= 1
        if month < 1:
            month = 12
            year -= 1
    return year, month


@router.get("/{year}/{month}", response_model=CashFlowDetail)
async def get_cashflow(year: int, month: int, db: AsyncSession = Depends(get_db)):
    start, end = _month_range(year, month)

    # Income
    inc_q = select(
        Transaction.category_id,
        func.coalesce(Category.name, "Uncategorized").label("cat_name"),
        func.sum(Transaction.amount).label("total"),
        func.count(Transaction.id).label("cnt"),
    ).outerjoin(Category, Transaction.category_id == Category.id).where(
        and_(
            Transaction.date >= start,
            Transaction.date <= end,
            Transaction.type == TransactionType.income,
        )
    ).group_by(Transaction.category_id, Category.name)

    inc_rows = (await db.execute(inc_q)).all()
    total_income = sum(r.total for r in inc_rows) if inc_rows else 0.0

    income_breakdown = [
        CategoryBreakdown(
            category_id=r.category_id,
            category_name=r.cat_name,
            total=float(r.total),
            percentage=round(float(r.total) / total_income * 100, 1) if total_income else 0,
            transaction_count=r.cnt,
        )
        for r in inc_rows
    ]

    # Expenses
    exp_q = select(
        Transaction.category_id,
        func.coalesce(Category.name, "Uncategorized").label("cat_name"),
        func.sum(Transaction.amount).label("total"),
        func.count(Transaction.id).label("cnt"),
    ).outerjoin(Category, Transaction.category_id == Category.id).where(
        and_(
            Transaction.date >= start,
            Transaction.date <= end,
            Transaction.type == TransactionType.expense,
        )
    ).group_by(Transaction.category_id, Category.name)

    exp_rows = (await db.execute(exp_q)).all()
    total_expenses = abs(sum(r.total for r in exp_rows)) if exp_rows else 0.0

    expense_breakdown = [
        CategoryBreakdown(
            category_id=r.category_id,
            category_name=r.cat_name,
            total=abs(float(r.total)),
            percentage=round(abs(float(r.total)) / total_expenses * 100, 1) if total_expenses else 0,
            transaction_count=r.cnt,
        )
        for r in exp_rows
    ]

    # Trailing months
    trailing = []
    for i in range(1, 6):
        py, pm = _prev_month(year, month, i)
        ps, pe = _month_range(py, pm)
        t_inc = (await db.execute(
            select(func.coalesce(func.sum(Transaction.amount), 0)).where(
                and_(Transaction.date >= ps, Transaction.date <= pe, Transaction.type == TransactionType.income)
            )
        )).scalar_one()
        t_exp = abs((await db.execute(
            select(func.coalesce(func.sum(Transaction.amount), 0)).where(
                and_(Transaction.date >= ps, Transaction.date <= pe, Transaction.type == TransactionType.expense)
            )
        )).scalar_one())
        trailing.append(CashFlowMonth(
            month=f"{py}-{pm:02d}",
            total_income=float(t_inc),
            total_expenses=float(t_exp),
            net=float(t_inc) - float(t_exp),
        ))

    trailing.reverse()

    return CashFlowDetail(
        month=f"{year}-{month:02d}",
        total_income=float(total_income),
        total_expenses=float(total_expenses),
        net=float(total_income) - float(total_expenses),
        income_breakdown=income_breakdown,
        expense_breakdown=sorted(expense_breakdown, key=lambda x: x.total, reverse=True),
        trailing_months=trailing,
    )

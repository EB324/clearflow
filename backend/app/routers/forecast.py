from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.database import get_db
from app.models import (
    Account,
    ForecastOverride,
    RecurringItem,
    Transaction,
    TransactionType,
)
from app.schemas import (
    ForecastMonth,
    ForecastOverrideCreate,
    ForecastOverrideOut,
    RecurringItemCreate,
    RecurringItemOut,
)

router = APIRouter(prefix="/forecast", tags=["forecast"])


def _month_range(year: int, month: int) -> tuple[date, date]:
    start = date(year, month, 1)
    if month == 12:
        end = date(year + 1, 1, 1) - timedelta(days=1)
    else:
        end = date(year, month + 1, 1) - timedelta(days=1)
    return start, end


def _add_months(year: int, month: int, n: int) -> tuple[int, int]:
    month += n
    while month > 12:
        month -= 12
        year += 1
    return year, month


async def _trailing_avg(db: AsyncSession, txn_type: TransactionType, months: int = 3) -> float:
    """Average monthly total for the given type over the last N months."""
    today = date.today()
    totals = []
    y, m = today.year, today.month
    for i in range(1, months + 1):
        m -= 1
        if m < 1:
            m = 12
            y -= 1
        start, end = _month_range(y, m)
        result = await db.execute(
            select(func.coalesce(func.sum(Transaction.amount), 0)).where(
                and_(
                    Transaction.date >= start,
                    Transaction.date <= end,
                    Transaction.type == txn_type,
                )
            )
        )
        totals.append(abs(float(result.scalar_one())))
    return sum(totals) / len(totals) if totals else 0


@router.get("", response_model=list[ForecastMonth])
async def get_forecast(
    horizon: int = 6,
    alert_threshold: float = 1000,
    db: AsyncSession = Depends(get_db),
):
    today = date.today()

    # Current total cash (sum of all account balances)
    cash_result = await db.execute(
        select(func.coalesce(func.sum(Transaction.amount), 0))
    )
    current_cash = float(cash_result.scalar_one())

    # Recurring items
    recurring = (await db.execute(
        select(RecurringItem).where(RecurringItem.is_active == True)
    )).scalars().all()

    recurring_income = sum(r.amount for r in recurring if r.type == TransactionType.income)
    recurring_expense = sum(abs(r.amount) for r in recurring if r.type == TransactionType.expense)

    # Trailing averages for non-recurring
    avg_income = await _trailing_avg(db, TransactionType.income)
    avg_expense = await _trailing_avg(db, TransactionType.expense)

    # Baseline: use max of recurring vs trailing average
    base_income = max(recurring_income, avg_income)
    base_expense = max(recurring_expense, avg_expense)

    # Overrides
    overrides = (await db.execute(select(ForecastOverride))).scalars().all()
    override_map: dict[str, list[ForecastOverride]] = {}
    for ov in overrides:
        override_map.setdefault(ov.month, []).append(ov)

    # Build forecast months
    cumulative = current_cash
    result = []
    for i in range(horizon):
        fy, fm = _add_months(today.year, today.month, i + 1)
        month_key = f"{fy}-{fm:02d}"

        month_income = base_income
        month_expense = base_expense

        month_overrides = override_map.get(month_key, [])
        for ov in month_overrides:
            if ov.type == TransactionType.income:
                month_income += abs(ov.amount)
            else:
                month_expense += abs(ov.amount)

        net = month_income - month_expense
        cumulative += net

        result.append(ForecastMonth(
            month=month_key,
            expected_income=round(month_income, 2),
            expected_expenses=round(month_expense, 2),
            net=round(net, 2),
            cumulative_cash=round(cumulative, 2),
            overrides=[ForecastOverrideOut.model_validate(o) for o in month_overrides],
            has_alert=cumulative < alert_threshold,
        ))

    return result


# ---------- Overrides CRUD ----------


@router.get("/overrides", response_model=list[ForecastOverrideOut])
async def list_overrides(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(ForecastOverride).order_by(ForecastOverride.month))
    return result.scalars().all()


@router.post("/overrides", response_model=ForecastOverrideOut, status_code=201)
async def create_override(payload: ForecastOverrideCreate, db: AsyncSession = Depends(get_db)):
    ov = ForecastOverride(**payload.model_dump())
    db.add(ov)
    await db.flush()
    await db.refresh(ov)
    return ov


@router.delete("/overrides/{override_id}", status_code=204)
async def delete_override(override_id: int, db: AsyncSession = Depends(get_db)):
    ov = (await db.execute(
        select(ForecastOverride).where(ForecastOverride.id == override_id)
    )).scalar_one_or_none()
    if not ov:
        raise HTTPException(404, "Override not found")
    await db.delete(ov)
    await db.flush()


# ---------- Recurring Items CRUD ----------


@router.get("/recurring", response_model=list[RecurringItemOut])
async def list_recurring(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(RecurringItem).order_by(RecurringItem.name))
    return result.scalars().all()


@router.post("/recurring", response_model=RecurringItemOut, status_code=201)
async def create_recurring(payload: RecurringItemCreate, db: AsyncSession = Depends(get_db)):
    item = RecurringItem(**payload.model_dump())
    db.add(item)
    await db.flush()
    await db.refresh(item)
    return item


@router.delete("/recurring/{item_id}", status_code=204)
async def delete_recurring(item_id: int, db: AsyncSession = Depends(get_db)):
    item = (await db.execute(
        select(RecurringItem).where(RecurringItem.id == item_id)
    )).scalar_one_or_none()
    if not item:
        raise HTTPException(404, "Recurring item not found")
    await db.delete(item)
    await db.flush()

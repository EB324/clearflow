from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models import Category, CategoryType, TransactionType

# Default keyword → category mapping
# Maps lowercase keyword → category name
EXPENSE_RULES: list[tuple[list[str], str]] = [
    (["rent", "mortgage", "property"], "Housing"),
    (["electric", "gas bill", "water bill", "utility", "power"], "Utilities"),
    (["grocery", "groceries", "whole foods", "trader joe", "safeway", "kroger", "walmart supercenter", "costco"], "Groceries"),
    (["restaurant", "cafe", "coffee", "starbucks", "mcdonald", "burger", "pizza", "doordash", "grubhub", "uber eats", "chipotle"], "Dining"),
    (["uber", "lyft", "taxi", "metro", "transit", "parking", "gas station", "shell", "chevron", "exxon", "fuel"], "Transport"),
    (["netflix", "spotify", "hulu", "disney+", "youtube premium", "apple music", "hbo", "subscription"], "Subscriptions"),
    (["amazon", "target", "walmart", "ebay", "shopping", "best buy", "ikea"], "Shopping"),
    (["doctor", "pharmacy", "cvs", "walgreens", "hospital", "medical", "dental", "health"], "Health"),
    (["gym", "fitness", "planet fitness", "yoga"], "Fitness"),
    (["insurance", "geico", "allstate", "progressive"], "Insurance"),
    (["att", "verizon", "t-mobile", "comcast", "internet", "phone bill", "xfinity"], "Phone & Internet"),
    (["tuition", "student", "university", "college", "school"], "Education"),
    (["airline", "hotel", "airbnb", "booking.com", "travel", "flight", "vacation"], "Travel"),
    (["atm", "cash withdrawal", "atm withdrawal"], "Cash & ATM"),
]

INCOME_RULES: list[tuple[list[str], str]] = [
    (["payroll", "salary", "direct deposit", "paycheck", "wages"], "Salary"),
    (["freelance", "consulting", "invoice", "client payment"], "Freelance"),
    (["interest", "dividend", "yield"], "Interest & Dividends"),
    (["refund", "return", "cashback", "rebate"], "Refunds"),
    (["venmo", "zelle", "cash app"], "Peer Payments"),
]


async def _ensure_categories(db: AsyncSession):
    """Create default categories if they don't exist."""
    existing = (await db.execute(select(Category))).scalars().all()
    existing_names = {c.name for c in existing}

    all_cats = (
        [(name, CategoryType.expense) for _, name in EXPENSE_RULES]
        + [(name, CategoryType.income) for _, name in INCOME_RULES]
        + [("Other Expense", CategoryType.expense), ("Other Income", CategoryType.income)]
    )

    for cat_name, cat_type in all_cats:
        if cat_name not in existing_names:
            db.add(Category(name=cat_name, type=cat_type, is_system=True))
            existing_names.add(cat_name)

    await db.flush()


async def auto_categorize(
    description: str,
    txn_type: TransactionType,
    db: AsyncSession,
) -> int | None:
    """Return the category ID for a transaction based on keyword matching."""
    await _ensure_categories(db)

    desc_lower = description.lower()
    rules = INCOME_RULES if txn_type == TransactionType.income else EXPENSE_RULES
    fallback_name = "Other Income" if txn_type == TransactionType.income else "Other Expense"

    matched_name = fallback_name
    for keywords, cat_name in rules:
        if any(kw in desc_lower for kw in keywords):
            matched_name = cat_name
            break

    cat = (await db.execute(
        select(Category).where(Category.name == matched_name)
    )).scalar_one_or_none()

    return cat.id if cat else None

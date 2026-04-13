from datetime import date, datetime

from pydantic import BaseModel, ConfigDict

from app.models import AccountType, CategoryType, FileStatus, Frequency, TransactionType, TransferConfidence


# ---------- Account ----------


class AccountCreate(BaseModel):
    name: str
    institution: str = ""
    type: AccountType
    currency: str = "USD"
    credit_limit: float | None = None
    billing_close_day: int | None = None
    billing_due_day: int | None = None


class AccountUpdate(BaseModel):
    name: str | None = None
    institution: str | None = None
    type: AccountType | None = None
    currency: str | None = None
    credit_limit: float | None = None
    billing_close_day: int | None = None
    billing_due_day: int | None = None
    is_archived: bool | None = None


class AccountOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    institution: str
    type: AccountType
    currency: str
    credit_limit: float | None
    billing_close_day: int | None
    billing_due_day: int | None
    is_archived: bool
    created_at: datetime
    updated_at: datetime


class AccountWithBalance(AccountOut):
    balance: float = 0.0
    transaction_count: int = 0


# ---------- Category ----------


class CategoryCreate(BaseModel):
    name: str
    type: CategoryType
    icon: str = "tag"
    color: str = "#6366f1"


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    type: CategoryType
    icon: str
    color: str
    is_system: bool


# ---------- Transaction ----------


class TransactionCreate(BaseModel):
    account_id: int
    date: date
    description: str
    amount: float
    type: TransactionType
    category_id: int | None = None
    notes: str = ""
    post_date: date | None = None


class TransactionUpdate(BaseModel):
    category_id: int | None = None
    notes: str | None = None
    type: TransactionType | None = None
    is_transfer_override: bool | None = None
    transfer_pair_id: int | None = None


class TransactionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    account_id: int
    date: date
    post_date: date | None
    description: str
    amount: float
    type: TransactionType
    category_id: int | None
    notes: str
    transfer_pair_id: int | None
    transfer_confidence: TransferConfidence | None
    is_transfer_override: bool
    created_at: datetime

    # Joined fields
    account_name: str | None = None
    category_name: str | None = None


class TransactionFilter(BaseModel):
    account_ids: list[int] | None = None
    category_ids: list[int] | None = None
    types: list[TransactionType] | None = None
    date_from: date | None = None
    date_to: date | None = None
    search: str | None = None
    limit: int = 100
    offset: int = 0


# ---------- Cash Flow ----------


class CashFlowMonth(BaseModel):
    month: str  # YYYY-MM
    total_income: float
    total_expenses: float
    net: float


class CategoryBreakdown(BaseModel):
    category_id: int | None
    category_name: str
    total: float
    percentage: float
    transaction_count: int


class CashFlowDetail(BaseModel):
    month: str
    total_income: float
    total_expenses: float
    net: float
    income_breakdown: list[CategoryBreakdown]
    expense_breakdown: list[CategoryBreakdown]
    trailing_months: list[CashFlowMonth]


# ---------- Forecast ----------


class ForecastOverrideCreate(BaseModel):
    month: str
    description: str
    amount: float
    type: TransactionType


class ForecastOverrideOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    month: str
    description: str
    amount: float
    type: TransactionType


class ForecastMonth(BaseModel):
    month: str
    expected_income: float
    expected_expenses: float
    net: float
    cumulative_cash: float
    overrides: list[ForecastOverrideOut] = []
    has_alert: bool = False


class RecurringItemCreate(BaseModel):
    name: str
    amount: float
    category_id: int | None = None
    account_id: int | None = None
    frequency: Frequency = Frequency.monthly
    type: TransactionType


class RecurringItemOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    amount: float
    category_id: int | None
    account_id: int | None
    frequency: Frequency
    type: TransactionType
    is_active: bool


# ---------- Upload ----------


class ParsedTransaction(BaseModel):
    row_number: int
    date: date | None
    description: str
    amount: float | None
    is_duplicate: bool = False
    is_possible_transfer: bool = False
    parse_error: str | None = None


class UploadPreview(BaseModel):
    filename: str
    file_type: str
    transactions: list[ParsedTransaction]
    total_rows: int
    parseable_rows: int
    duplicate_count: int
    transfer_candidates: int


class ImportResult(BaseModel):
    imported_count: int
    duplicate_count: int
    transfer_count: int
    needs_review_count: int


# ---------- Dashboard ----------


class DashboardSummary(BaseModel):
    net_wealth: float
    net_wealth_change: float  # vs last month
    total_assets: float
    total_liabilities: float
    assets_breakdown: list[AccountWithBalance]
    liabilities_breakdown: list[AccountWithBalance]
    month_income: float
    month_expenses: float
    month_net: float
    recent_transactions: list[TransactionOut]

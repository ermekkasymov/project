from typing import List, Optional

from pydantic import BaseModel


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"
    username: str
    full_name: str
    role: str


class UserOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: str

    class Config:
        from_attributes = True


# --- P&L ---
class PnLEntryIn(BaseModel):
    period: str  # "YYYY-MM"
    line_code: str
    value_type: str  # "budget" | "actual"
    value: float


class PnLLineRow(BaseModel):
    code: str
    name: str
    group: Optional[str] = None
    is_computed: bool
    budget: float
    actual: float
    deviation_abs: float
    deviation_pct: Optional[float]
    status: str
    trend: Optional[str] = None  # "up" | "down" | "flat"


class PnLReport(BaseModel):
    period: str
    rows: List[PnLLineRow]


# --- Cash Flow ---
class CashFlowEntryIn(BaseModel):
    week_number: int
    line_code: str
    value_type: str  # "plan" | "actual"
    value: float


class CashFlowWeekMetaIn(BaseModel):
    week_number: int
    week_start: Optional[str] = None
    opening_balance: Optional[float] = None


class CashFlowWeekRow(BaseModel):
    week_number: int
    week_start: Optional[str]
    values: dict  # line_code -> value (для used value_type)
    total_inflow: float
    total_operating_outflow: float
    total_capex: float
    net_financial_flow: float
    net_cash_flow: float
    opening_balance: float
    closing_balance: float
    min_reserve: float
    surplus_deficit: float
    recommended_draw: float


class CashFlowReport(BaseModel):
    value_type: str
    weeks: List[CashFlowWeekRow]
    alert: dict


# --- Measures ---
class MeasureCard(BaseModel):
    line_code: str
    line_name: str
    card_type: str  # "Срочная мера" | "Под контролем" | "Работает — развивать"
    status: str
    deviation_pct: Optional[float]
    action: str
    owner: str
    potential_effect: Optional[float] = None


# --- Scenarios ---
class ScenarioResult(BaseModel):
    name: str
    ebitda: float
    net_profit: float
    liquidity_end_balance: float
    recommended_credit_limit: float


# --- Credit Line ---
class CreditLineIn(BaseModel):
    limit_amount: float
    rate_kzt: float
    rate_usd: float
    avg_usage: float
    debt_ebitda_current: float
    debt_ebitda_threshold: float
    coverage_current: float
    coverage_threshold: float


class CreditLineOut(CreditLineIn):
    interest_expense_annual: float
    covenant_debt_ebitda_ok: bool
    covenant_coverage_ok: bool

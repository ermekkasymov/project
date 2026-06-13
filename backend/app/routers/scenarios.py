from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import calc, constants, models
from ..database import get_db
from .cashflow import ITEMS_BY_BLOCK
from .pnl import _load_values

router = APIRouter(prefix="/api/scenarios", tags=["scenarios"])

REVENUE_CODES = [item["code"] for item in constants.PNL_INPUT_ITEMS if item["group"] == "revenue"]

SCENARIOS = [
    {"name": "Стресс", "revenue_factor": 0.8},
    {"name": "База", "revenue_factor": 1.0},
    {"name": "Оптимист", "revenue_factor": 1.1},
]


def _last_cashflow_week(db: Session, value_type: str = "actual"):
    entries = (
        db.query(models.CashFlowEntry)
        .filter(models.CashFlowEntry.value_type == value_type)
        .all()
    )
    values_by_week: dict[int, dict[str, float]] = {}
    for e in entries:
        values_by_week.setdefault(e.week_number, {})[e.line_code] = e.value

    meta_rows = {m.week_number: m for m in db.query(models.CashFlowWeekMeta).all()}

    running_balance = 0.0
    last_closing = 0.0
    last_min_reserve = 0.0
    for week_number in range(1, constants.CASHFLOW_HORIZON_WEEKS + 1):
        vals = values_by_week.get(week_number, {})
        meta = meta_rows.get(week_number)

        total_inflow = sum(vals.get(c, 0.0) for c in ITEMS_BY_BLOCK["A"])
        total_outflow = sum(vals.get(c, 0.0) for c in ITEMS_BY_BLOCK["B"])
        total_capex = sum(vals.get(c, 0.0) for c in ITEMS_BY_BLOCK["C"])
        net_financial = (
            vals.get("fin_credit_draw", 0.0)
            - vals.get("fin_credit_repay", 0.0)
            - vals.get("fin_interest", 0.0)
        )
        net_cf = total_inflow - total_outflow - total_capex + net_financial

        opening = meta.opening_balance if (meta and meta.opening_balance is not None) else (
            0.0 if week_number == 1 else running_balance
        )
        closing = opening + net_cf
        running_balance = closing
        last_closing = closing
        last_min_reserve = 0.10 * total_outflow + 0.10 * total_capex

    return last_closing, last_min_reserve


@router.get("/{period}")
def get_scenarios(period: str, db: Session = Depends(get_db)):
    actual_inputs = _load_values(db, period, "actual")
    base_full = calc.compute_pnl(actual_inputs)

    liquidity_base, min_reserve = _last_cashflow_week(db, "actual")

    results = []
    for scenario in SCENARIOS:
        adjusted = dict(actual_inputs)
        for code in REVENUE_CODES:
            adjusted[code] = adjusted.get(code, 0.0) * scenario["revenue_factor"]

        full = calc.compute_pnl(adjusted)
        delta_net_profit = full["net_profit"] - base_full["net_profit"]
        liquidity_end_balance = liquidity_base + delta_net_profit
        surplus_deficit = liquidity_end_balance - min_reserve
        recommended_credit_limit = max(0.0, -surplus_deficit)

        results.append(
            {
                "name": scenario["name"],
                "ebitda": full["ebitda"],
                "net_profit": full["net_profit"],
                "liquidity_end_balance": liquidity_end_balance,
                "recommended_credit_limit": recommended_credit_limit,
            }
        )

    return results

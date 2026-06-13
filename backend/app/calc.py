"""Расчётная логика P&L и Cash Flow."""

from typing import Dict

from . import constants


def compute_pnl(values: Dict[str, float]) -> Dict[str, float]:
    """Принимает значения по вводимым статьям P&L (values[code]),
    возвращает полный словарь со всеми расчётными строками."""

    v = {item["code"]: values.get(item["code"], 0.0) for item in constants.PNL_INPUT_ITEMS}

    total_revenue = (
        v["revenue_internal"] + v["revenue_export"] + v["revenue_transport"] + v["revenue_other"]
    )
    total_opex = (
        v["cost_of_sales"]
        + v["mpt"]
        + v["transport_costs"]
        + v["personnel"]
        + v["repair"]
        + v["other_opex"]
    )
    ebitda = total_revenue - total_opex
    ebit = ebitda - v["depreciation"]
    ebt = ebit + v["financial_income"] - v["financial_expenses"] + v["fx_diff"]
    income_tax = max(ebt, 0) * constants.INCOME_TAX_RATE
    net_profit = ebt - income_tax

    result = dict(v)
    result.update(
        {
            "total_revenue": total_revenue,
            "total_opex": total_opex,
            "ebitda": ebitda,
            "ebit": ebit,
            "ebt": ebt,
            "income_tax": income_tax,
            "net_profit": net_profit,
        }
    )
    return result


def deviation(actual: float, budget: float):
    """Возвращает (абсолютное отклонение, отклонение в %)."""
    abs_dev = actual - budget
    if budget == 0:
        pct_dev = None if actual == 0 else (100.0 if actual > 0 else -100.0)
    else:
        pct_dev = (abs_dev / abs(budget)) * 100.0
    return abs_dev, pct_dev


def prev_period(period: str) -> str:
    """period в формате YYYY-MM -> предыдущий месяц в том же формате."""
    year, month = map(int, period.split("-"))
    if month == 1:
        return f"{year - 1}-12"
    return f"{year}-{month - 1:02d}"


def trend_arrow(current: float, previous: float) -> str:
    if previous == 0:
        if current == 0:
            return "→"
        return "↑" if current > 0 else "↓"
    change_pct = (current - previous) / abs(previous) * 100.0
    if abs(change_pct) < 1:
        return "→"
    return "↑" if change_pct > 0 else "↓"


def shift_week(week_start: str, weeks: int) -> str:
    from datetime import datetime, timedelta

    dt = datetime.strptime(week_start, "%Y-%m-%d") + timedelta(weeks=weeks)
    return dt.strftime("%Y-%m-%d")

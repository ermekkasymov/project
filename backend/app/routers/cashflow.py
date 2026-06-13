from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from .. import auth, constants, models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/cashflow", tags=["cashflow"])

ITEM_NAMES = {item["code"]: item["name"] for item in constants.CASHFLOW_ITEMS}
ITEMS_BY_BLOCK = {
    block: [i["code"] for i in constants.CASHFLOW_ITEMS if i["block"] == block]
    for block in ("A", "B", "C", "D")
}


@router.get("/items")
def get_items():
    return constants.CASHFLOW_ITEMS


@router.get("/{value_type}", response_model=schemas.CashFlowReport)
def get_cashflow_report(value_type: str, db: Session = Depends(get_db)):
    if value_type not in ("plan", "actual"):
        raise HTTPException(status_code=400, detail="value_type должен быть 'plan' или 'actual'")

    entries = (
        db.query(models.CashFlowEntry)
        .filter(models.CashFlowEntry.value_type == value_type)
        .all()
    )
    values_by_week: dict[int, dict[str, float]] = {}
    for e in entries:
        values_by_week.setdefault(e.week_number, {})[e.line_code] = e.value

    meta_rows = db.query(models.CashFlowWeekMeta).all()
    meta_by_week = {m.week_number: m for m in meta_rows}

    weeks = []
    running_balance = 0.0
    has_deficit = False
    deficit_week = None
    deficit_amount = 0.0

    for week_number in range(1, constants.CASHFLOW_HORIZON_WEEKS + 1):
        vals = values_by_week.get(week_number, {})
        meta = meta_by_week.get(week_number)

        total_inflow = sum(vals.get(c, 0.0) for c in ITEMS_BY_BLOCK["A"])
        total_operating_outflow = sum(vals.get(c, 0.0) for c in ITEMS_BY_BLOCK["B"])
        total_capex = sum(vals.get(c, 0.0) for c in ITEMS_BY_BLOCK["C"])
        net_financial_flow = (
            vals.get("fin_credit_draw", 0.0)
            - vals.get("fin_credit_repay", 0.0)
            - vals.get("fin_interest", 0.0)
        )
        net_cash_flow = (
            total_inflow - total_operating_outflow - total_capex + net_financial_flow
        )

        if week_number == 1:
            opening_balance = meta.opening_balance if meta and meta.opening_balance is not None else 0.0
        else:
            opening_balance = running_balance
            if meta and meta.opening_balance is not None:
                opening_balance = meta.opening_balance

        closing_balance = opening_balance + net_cash_flow
        running_balance = closing_balance

        min_reserve = 0.10 * total_operating_outflow + 0.10 * total_capex
        surplus_deficit = closing_balance - min_reserve
        recommended_draw = max(0.0, -surplus_deficit)

        if surplus_deficit < 0 and not has_deficit:
            has_deficit = True
            deficit_week = week_number
            deficit_amount = recommended_draw

        weeks.append(
            schemas.CashFlowWeekRow(
                week_number=week_number,
                week_start=meta.week_start if meta else None,
                values={c: vals.get(c, 0.0) for c in ITEM_NAMES},
                total_inflow=total_inflow,
                total_operating_outflow=total_operating_outflow,
                total_capex=total_capex,
                net_financial_flow=net_financial_flow,
                net_cash_flow=net_cash_flow,
                opening_balance=opening_balance,
                closing_balance=closing_balance,
                min_reserve=min_reserve,
                surplus_deficit=surplus_deficit,
                recommended_draw=recommended_draw,
            )
        )

    alert = (
        {
            "level": "red",
            "week_number": deficit_week,
            "recommended_draw": deficit_amount,
            "message": f"Прогнозируется дефицит ликвидности на неделе {deficit_week}. "
            f"Рекомендуемая сумма привлечения КЛ: {deficit_amount:.2f} млрд ₸",
        }
        if has_deficit
        else {
            "level": "green",
            "week_number": None,
            "recommended_draw": 0.0,
            "message": "Дефицит ликвидности не прогнозируется на горизонте 13 недель",
        }
    )

    return schemas.CashFlowReport(value_type=value_type, weeks=weeks, alert=alert)


@router.post("/entries")
def upsert_entry(
    entry: schemas.CashFlowEntryIn,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_roles("treasurer")),
):
    if entry.line_code not in ITEM_NAMES:
        raise HTTPException(status_code=400, detail=f"Неизвестная статья: {entry.line_code}")
    if entry.value_type not in ("plan", "actual"):
        raise HTTPException(status_code=400, detail="value_type должен быть 'plan' или 'actual'")
    if not (1 <= entry.week_number <= constants.CASHFLOW_HORIZON_WEEKS):
        raise HTTPException(status_code=400, detail="week_number должен быть от 1 до 13")

    row = (
        db.query(models.CashFlowEntry)
        .filter(
            models.CashFlowEntry.week_number == entry.week_number,
            models.CashFlowEntry.line_code == entry.line_code,
            models.CashFlowEntry.value_type == entry.value_type,
        )
        .first()
    )
    old_value = row.value if row else None
    if row:
        row.value = entry.value
        row.updated_by = current_user.username
    else:
        row = models.CashFlowEntry(
            week_number=entry.week_number,
            line_code=entry.line_code,
            value_type=entry.value_type,
            value=entry.value,
            updated_by=current_user.username,
        )
        db.add(row)

    db.add(
        models.AuditLog(
            username=current_user.username,
            action="update" if old_value is not None else "create",
            entity="cashflow_entry",
            entity_ref=f"week{entry.week_number}/{entry.line_code}/{entry.value_type}",
            old_value=old_value,
            new_value=entry.value,
        )
    )
    db.commit()
    return {"ok": True}


@router.post("/week-meta")
def upsert_week_meta(
    meta: schemas.CashFlowWeekMetaIn,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_roles("treasurer")),
):
    if not (1 <= meta.week_number <= constants.CASHFLOW_HORIZON_WEEKS):
        raise HTTPException(status_code=400, detail="week_number должен быть от 1 до 13")

    row = (
        db.query(models.CashFlowWeekMeta)
        .filter(models.CashFlowWeekMeta.week_number == meta.week_number)
        .first()
    )
    if row:
        row.week_start = meta.week_start
        row.opening_balance = meta.opening_balance
    else:
        row = models.CashFlowWeekMeta(
            week_number=meta.week_number,
            week_start=meta.week_start,
            opening_balance=meta.opening_balance,
        )
        db.add(row)
    db.commit()
    return {"ok": True}

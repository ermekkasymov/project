from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import auth, calc, constants, models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/pnl", tags=["pnl"])

ALL_ITEMS = {item["code"]: item for item in constants.PNL_INPUT_ITEMS}
COMPUTED_NAMES = {item["code"]: item["name"] for item in constants.PNL_COMPUTED_ITEMS}
INPUT_NAMES = {item["code"]: item["name"] for item in constants.PNL_INPUT_ITEMS}
INPUT_GROUPS = {item["code"]: item["group"] for item in constants.PNL_INPUT_ITEMS}

ORDERED_CODES = sorted(
    constants.PNL_INPUT_ITEMS + constants.PNL_COMPUTED_ITEMS, key=lambda x: x["order"]
)


def _load_values(db: Session, period: str, value_type: str) -> dict:
    rows = (
        db.query(models.PnLEntry)
        .filter(models.PnLEntry.period == period, models.PnLEntry.value_type == value_type)
        .all()
    )
    return {r.line_code: r.value for r in rows}


@router.get("/{period}", response_model=schemas.PnLReport)
def get_pnl_report(period: str, db: Session = Depends(get_db)):
    budget_inputs = _load_values(db, period, "budget")
    actual_inputs = _load_values(db, period, "actual")

    budget_full = calc.compute_pnl(budget_inputs)
    actual_full = calc.compute_pnl(actual_inputs)

    prev = calc.prev_period(period)
    prev_actual_full = calc.compute_pnl(_load_values(db, prev, "actual"))

    rows = []
    for item in ORDERED_CODES:
        code = item["code"]
        name = item["name"]
        is_computed = code in COMPUTED_NAMES
        b = budget_full.get(code, 0.0)
        a = actual_full.get(code, 0.0)
        abs_dev, pct_dev = calc.deviation(a, b)
        status = constants.deviation_status(pct_dev) if pct_dev is not None else constants.STATUS_OK
        trend = calc.trend_arrow(a, prev_actual_full.get(code, 0.0))
        rows.append(
            schemas.PnLLineRow(
                code=code,
                name=name,
                group=INPUT_GROUPS.get(code),
                is_computed=is_computed,
                budget=b,
                actual=a,
                deviation_abs=abs_dev,
                deviation_pct=pct_dev,
                status=status,
                trend=trend,
            )
        )

    return schemas.PnLReport(period=period, rows=rows)


@router.post("/entries", response_model=schemas.PnLLineRow)
def upsert_entry(
    entry: schemas.PnLEntryIn,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_roles("finance_manager")),
):
    if entry.line_code not in ALL_ITEMS:
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail=f"Неизвестная статья: {entry.line_code}")
    if entry.value_type not in ("budget", "actual"):
        from fastapi import HTTPException

        raise HTTPException(status_code=400, detail="value_type должен быть 'budget' или 'actual'")

    row = (
        db.query(models.PnLEntry)
        .filter(
            models.PnLEntry.period == entry.period,
            models.PnLEntry.line_code == entry.line_code,
            models.PnLEntry.value_type == entry.value_type,
        )
        .first()
    )
    old_value = row.value if row else None
    if row:
        row.value = entry.value
        row.updated_by = current_user.username
    else:
        row = models.PnLEntry(
            period=entry.period,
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
            entity="pnl_entry",
            entity_ref=f"{entry.period}/{entry.line_code}/{entry.value_type}",
            old_value=old_value,
            new_value=entry.value,
        )
    )
    db.commit()

    return schemas.PnLLineRow(
        code=entry.line_code,
        name=INPUT_NAMES.get(entry.line_code, entry.line_code),
        group=INPUT_GROUPS.get(entry.line_code),
        is_computed=False,
        budget=0,
        actual=0,
        deviation_abs=0,
        deviation_pct=None,
        status=constants.STATUS_OK,
    )

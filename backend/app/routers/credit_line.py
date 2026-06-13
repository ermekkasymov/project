from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import auth, models, schemas
from ..database import get_db

router = APIRouter(prefix="/api/credit-line", tags=["credit-line"])


def _get_or_create(db: Session) -> models.CreditLineParams:
    row = db.query(models.CreditLineParams).first()
    if not row:
        row = models.CreditLineParams()
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


def _to_out(row: models.CreditLineParams) -> schemas.CreditLineOut:
    interest = row.avg_usage * (row.rate_kzt / 100.0)
    return schemas.CreditLineOut(
        limit_amount=row.limit_amount,
        rate_kzt=row.rate_kzt,
        rate_usd=row.rate_usd,
        avg_usage=row.avg_usage,
        debt_ebitda_current=row.debt_ebitda_current,
        debt_ebitda_threshold=row.debt_ebitda_threshold,
        coverage_current=row.coverage_current,
        coverage_threshold=row.coverage_threshold,
        interest_expense_annual=interest,
        covenant_debt_ebitda_ok=row.debt_ebitda_current <= row.debt_ebitda_threshold
        if row.debt_ebitda_threshold
        else True,
        covenant_coverage_ok=row.coverage_current >= row.coverage_threshold
        if row.coverage_threshold
        else True,
    )


@router.get("", response_model=schemas.CreditLineOut)
def get_credit_line(db: Session = Depends(get_db)):
    return _to_out(_get_or_create(db))


@router.put("", response_model=schemas.CreditLineOut)
def update_credit_line(
    data: schemas.CreditLineIn,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_roles("treasurer")),
):
    row = _get_or_create(db)
    for field, value in data.model_dump().items():
        setattr(row, field, value)
    row.updated_by = current_user.username
    db.commit()
    db.refresh(row)
    return _to_out(row)

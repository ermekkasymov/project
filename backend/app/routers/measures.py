from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import calc, constants, models, schemas
from ..database import get_db
from .pnl import INPUT_NAMES, _load_values

router = APIRouter(prefix="/api/measures", tags=["measures"])


def _matrix_action(code: str, deviation_pct, deviation_abs):
    for rule in constants.MEASURES_MATRIX:
        if rule["code"] != code:
            continue
        if rule["metric"] == "pct" and deviation_pct is not None:
            value = deviation_pct
        elif rule["metric"] == "abs":
            value = deviation_abs
        else:
            continue

        if rule["direction"] == "lt" and value < rule["threshold"]:
            return rule
        if rule["direction"] == "gt" and value > rule["threshold"]:
            return rule
    return None


@router.get("/{period}", response_model=list[schemas.MeasureCard])
def get_measures(period: str, db: Session = Depends(get_db)):
    budget_inputs = _load_values(db, period, "budget")
    actual_inputs = _load_values(db, period, "actual")

    budget_full = calc.compute_pnl(budget_inputs)
    actual_full = calc.compute_pnl(actual_inputs)

    cards = []
    for item in constants.PNL_INPUT_ITEMS:
        code = item["code"]
        b = budget_full.get(code, 0.0)
        a = actual_full.get(code, 0.0)
        abs_dev, pct_dev = calc.deviation(a, b)
        status = constants.deviation_status(pct_dev) if pct_dev is not None else constants.STATUS_OK

        matrix_rule = _matrix_action(code, pct_dev, abs_dev)

        if status in (constants.STATUS_CRITICAL, constants.STATUS_ANOMALY):
            card_type = "Срочная мера"
            if matrix_rule:
                action = matrix_rule["action"]
            else:
                action = "Срочный анализ причин отклонения и подготовка плана корректирующих мер"
        elif status == constants.STATUS_MINOR:
            card_type = "Под контролем"
            action = matrix_rule["action"] if matrix_rule else "Мониторинг динамики статьи в течение следующего периода"
        else:
            card_type = "Работает — развивать"
            action = "Поддерживать текущий уровень исполнения"

        if status == constants.STATUS_OK and not matrix_rule:
            continue  # для статей "Норма" без особых правил карточку не показываем

        owner = constants.DEFAULT_OWNERS.get(code, "CFO")
        cards.append(
            schemas.MeasureCard(
                line_code=code,
                line_name=INPUT_NAMES.get(code, code),
                card_type=card_type,
                status=status,
                deviation_pct=pct_dev,
                action=action,
                owner=owner,
                potential_effect=abs(abs_dev),
            )
        )

    return cards

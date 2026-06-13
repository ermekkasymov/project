"""Создание тестовых пользователей и демо-данных для проверки приложения."""

from . import auth, constants, models
from .database import SessionLocal


DEMO_USERS = [
    {"username": "cfo", "full_name": "Айгерим Сатпаева (CFO)", "role": "cfo", "password": "cfo123"},
    {"username": "finmanager", "full_name": "Данияр Ахметов (Фин. менеджер)", "role": "finance_manager", "password": "fin123"},
    {"username": "treasurer", "full_name": "Гульнара Касымова (Казначей)", "role": "treasurer", "password": "treas123"},
    {"username": "controller", "full_name": "Ержан Болатов (Контролёр)", "role": "controller", "password": "ctrl123"},
]

# Демо-период
PERIOD = "2025-05"

DEMO_BUDGET = {
    "revenue_internal": 120.0,
    "revenue_export": 350.0,
    "revenue_transport": 60.0,
    "revenue_other": 10.0,
    "cost_of_sales": 180.0,
    "mpt": 45.0,
    "transport_costs": 40.0,
    "personnel": 35.0,
    "repair": 15.0,
    "other_opex": 8.0,
    "depreciation": 30.0,
    "financial_income": 2.0,
    "financial_expenses": 12.0,
    "fx_diff": 0.0,
}

# Факт с отклонениями для демонстрации светофора и мер
DEMO_ACTUAL = {
    "revenue_internal": 118.0,
    "revenue_export": 315.0,       # -10% -> критично, попадает в матрицу мер (< -8%)
    "revenue_transport": 61.0,
    "revenue_other": 9.5,
    "cost_of_sales": 182.0,
    "mpt": 46.0,
    "transport_costs": 47.0,       # +17.5% -> критично, матрица мер (> +15%)
    "personnel": 38.5,              # +10% -> критично, матрица мер (> +8%)
    "repair": 15.5,
    "other_opex": 13.0,             # +62.5% -> аномалия, матрица мер (> +50%)
    "depreciation": 30.0,
    "financial_income": 1.8,
    "financial_expenses": 12.5,
    "fx_diff": -12.0,                # < -10 -> матрица мер (форвардное хеджирование)
}

# Предыдущий период (для тренда)
PREV_PERIOD = "2025-04"
DEMO_ACTUAL_PREV = {k: v * 0.97 for k, v in DEMO_ACTUAL.items()}

# Демо cash flow план (13 недель) — умеренный профицит с дефицитом на 6-й неделе
DEMO_CASHFLOW_PLAN = {
    "cf_in_internal": 28.0,
    "cf_in_export": 50.0,
    "cf_in_transport": 14.0,
    "cf_in_other": 2.0,
    "cf_out_suppliers": 40.0,
    "cf_out_payroll": 9.0,
    "cf_out_mpt": 10.0,
    "cf_out_vat": 8.0,
    "cf_out_tax": 0.0,
    "cf_out_other": 3.0,
    "capex_pipelines": 10.0,
    "capex_equipment": 6.0,
    "capex_other": 1.0,
    "fin_credit_draw": 0.0,
    "fin_credit_repay": 0.0,
    "fin_interest": 0.5,
}


def run():
    db = SessionLocal()
    try:
        if not db.query(models.User).first():
            for u in DEMO_USERS:
                db.add(
                    models.User(
                        username=u["username"],
                        full_name=u["full_name"],
                        role=u["role"],
                        hashed_password=auth.get_password_hash(u["password"]),
                    )
                )

        if not db.query(models.PnLEntry).first():
            for code, value in DEMO_BUDGET.items():
                db.add(models.PnLEntry(period=PERIOD, line_code=code, value_type="budget", value=value))
            for code, value in DEMO_ACTUAL.items():
                db.add(models.PnLEntry(period=PERIOD, line_code=code, value_type="actual", value=value))
            for code, value in DEMO_ACTUAL_PREV.items():
                db.add(models.PnLEntry(period=PREV_PERIOD, line_code=code, value_type="actual", value=value))
            # Бюджет на предыдущий период тоже нужен для расчёта (используем тот же)
            for code, value in DEMO_BUDGET.items():
                db.add(models.PnLEntry(period=PREV_PERIOD, line_code=code, value_type="budget", value=value * 0.99))

        if not db.query(models.CashFlowEntry).first():
            for week in range(1, constants.CASHFLOW_HORIZON_WEEKS + 1):
                for code, value in DEMO_CASHFLOW_PLAN.items():
                    week_value = value
                    # Неделя 6: провал поступлений по экспорту + крупный CAPEX -> дефицит
                    if week == 6 and code == "cf_in_export":
                        week_value = value * 0.2
                    if week == 6 and code == "capex_equipment":
                        week_value = value + 40.0
                    db.add(
                        models.CashFlowEntry(
                            week_number=week, line_code=code, value_type="plan", value=week_value
                        )
                    )
                    db.add(
                        models.CashFlowEntry(
                            week_number=week, line_code=code, value_type="actual", value=week_value
                        )
                    )

        if not db.query(models.CashFlowWeekMeta).first():
            db.add(models.CashFlowWeekMeta(week_number=1, week_start="2025-06-02", opening_balance=10.0))

        if not db.query(models.CreditLineParams).first():
            db.add(
                models.CreditLineParams(
                    limit_amount=100.0,
                    rate_kzt=16.5,
                    rate_usd=8.0,
                    avg_usage=20.0,
                    debt_ebitda_current=1.8,
                    debt_ebitda_threshold=2.5,
                    coverage_current=3.2,
                    coverage_threshold=2.0,
                )
            )

        db.commit()
    finally:
        db.close()

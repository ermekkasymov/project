"""Справочники: структура P&L, Cash Flow, матрица автоматических мер."""

# --- P&L: вводимые статьи (факт/бюджет вводятся вручную) ---
# group: revenue | opex | below_ebitda
PNL_INPUT_ITEMS = [
    {"code": "revenue_internal", "name": "Внутренний рынок", "group": "revenue", "order": 1},
    {"code": "revenue_export", "name": "Экспорт газа", "group": "revenue", "order": 2},
    {"code": "revenue_transport", "name": "Транспортировка", "group": "revenue", "order": 3},
    {"code": "revenue_other", "name": "Прочая выручка", "group": "revenue", "order": 4},

    {"code": "cost_of_sales", "name": "Себестоимость", "group": "opex", "order": 10},
    {"code": "mpt", "name": "НДПИ", "group": "opex", "order": 11},
    {"code": "transport_costs", "name": "Транспортные расходы", "group": "opex", "order": 12},
    {"code": "personnel", "name": "Персонал (ФОТ)", "group": "opex", "order": 13},
    {"code": "repair", "name": "Ремонт и ТО", "group": "opex", "order": 14},
    {"code": "other_opex", "name": "Прочие операционные", "group": "opex", "order": 15},

    {"code": "depreciation", "name": "Амортизация (D&A)", "group": "below_ebitda", "order": 21},
    {"code": "financial_income", "name": "Финансовые доходы", "group": "below_ebitda", "order": 22},
    {"code": "financial_expenses", "name": "Финансовые расходы", "group": "below_ebitda", "order": 23},
    {"code": "fx_diff", "name": "Курсовые разницы", "group": "below_ebitda", "order": 24},
]

# Расчётные (агрегатные) строки P&L — отображаются, но не вводятся
PNL_COMPUTED_ITEMS = [
    {"code": "total_revenue", "name": "Итого выручка", "order": 5},
    {"code": "total_opex", "name": "Итого расходы", "order": 16},
    {"code": "ebitda", "name": "EBITDA", "order": 20},
    {"code": "ebit", "name": "EBIT", "order": 25},
    {"code": "ebt", "name": "Прибыль до налогов (EBT)", "order": 26},
    {"code": "income_tax", "name": "КПН (20%)", "order": 27},
    {"code": "net_profit", "name": "Чистая прибыль", "order": 28},
]

INCOME_TAX_RATE = 0.20

# --- Cash Flow: статьи 13-недельного прогноза ---
CASHFLOW_ITEMS = [
    # Блок A — операционные поступления
    {"code": "cf_in_internal", "name": "Оплата от покупателей — внутр. рынок", "block": "A", "order": 1},
    {"code": "cf_in_export", "name": "Оплата от покупателей — экспорт", "block": "A", "order": 2},
    {"code": "cf_in_transport", "name": "Оплата от покупателей — транспорт", "block": "A", "order": 3},
    {"code": "cf_in_other", "name": "Оплата от покупателей — прочие", "block": "A", "order": 4},

    # Блок B — операционные выплаты
    {"code": "cf_out_suppliers", "name": "Поставщики", "block": "B", "order": 10},
    {"code": "cf_out_payroll", "name": "Зарплата", "block": "B", "order": 11},
    {"code": "cf_out_mpt", "name": "НДПИ", "block": "B", "order": 12},
    {"code": "cf_out_vat", "name": "НДС", "block": "B", "order": 13},
    {"code": "cf_out_tax", "name": "КПН", "block": "B", "order": 14},
    {"code": "cf_out_other", "name": "Прочие выплаты", "block": "B", "order": 15},

    # Блок C — инвестиционные выплаты (CAPEX)
    {"code": "capex_pipelines", "name": "Трубопроводы", "block": "C", "order": 20},
    {"code": "capex_equipment", "name": "Оборудование", "block": "C", "order": 21},
    {"code": "capex_other", "name": "Прочие CAPEX", "block": "C", "order": 22},

    # Блок D — финансовые потоки
    {"code": "fin_credit_draw", "name": "Привлечение кредитной линии", "block": "D", "order": 30},
    {"code": "fin_credit_repay", "name": "Погашение кредитной линии", "block": "D", "order": 31},
    {"code": "fin_interest", "name": "Проценты", "block": "D", "order": 32},
]

CASHFLOW_HORIZON_WEEKS = 13

# --- Пороги светофора (отклонение факт vs бюджет, % от бюджета) ---
STATUS_OK = "Норма"
STATUS_MINOR = "Незначительное"
STATUS_CRITICAL = "Критично"
STATUS_ANOMALY = "Аномалия"


def deviation_status(pct: float) -> str:
    """pct — отклонение в процентах (может быть отрицательным)."""
    abs_pct = abs(pct)
    if abs_pct > 50:
        return STATUS_ANOMALY
    if abs_pct > 10:
        return STATUS_CRITICAL
    if abs_pct > 5:
        return STATUS_MINOR
    return STATUS_OK


# --- Матрица автоматических мер (п. 4.3 PRD) ---
# Каждое правило: статья, условие (direction: 'lt'/'gt', порог в % или абсолютной величине),
# текст меры, тип карточки.
MEASURES_MATRIX = [
    {
        "code": "revenue_export",
        "metric": "pct",
        "direction": "lt",
        "threshold": -8,
        "action": "Bridge-анализ цена/объём; переговоры по контрактам",
        "card_type": "Срочная мера",
    },
    {
        "code": "transport_costs",
        "metric": "pct",
        "direction": "gt",
        "threshold": 15,
        "action": "Аудит контрактов с подрядчиками; ввод потолка расходов",
        "card_type": "Срочная мера",
    },
    {
        "code": "other_opex",
        "metric": "pct",
        "direction": "gt",
        "threshold": 50,
        "action": "Немедленная расшифровка; заморозка до выяснения",
        "card_type": "Срочная мера",
    },
    {
        "code": "personnel",
        "metric": "pct",
        "direction": "gt",
        "threshold": 8,
        "action": "Мораторий на найм без согласования CFO",
        "card_type": "Срочная мера",
    },
    {
        "code": "fx_diff",
        "metric": "abs",
        "direction": "lt",
        "threshold": -10,  # млрд тенге
        "action": "Форвардное хеджирование USD/KZT",
        "card_type": "Срочная мера",
    },
]

# Ответственные по умолчанию для карточек мер (по статье)
DEFAULT_OWNERS = {
    "revenue_export": "Коммерческий директор",
    "transport_costs": "Директор по транспортировке",
    "other_opex": "CFO",
    "personnel": "HR-директор",
    "fx_diff": "Казначей",
    "cash_deficit": "Казначей",
}

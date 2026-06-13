// Демо-режим без backend: повторяет логику и данные из backend/app для GitHub Pages.
import type {
  CashFlowItem,
  CashFlowReport,
  CashFlowWeekRow,
  CreditLine,
  MeasureCard,
  PnLReport,
  ScenarioResult,
} from "./types";

// --- Справочники P&L ---
interface InputItem {
  code: string;
  name: string;
  group: "revenue" | "opex" | "below_ebitda";
  order: number;
}
const PNL_INPUT_ITEMS: InputItem[] = [
  { code: "revenue_internal", name: "Внутренний рынок", group: "revenue", order: 1 },
  { code: "revenue_export", name: "Экспорт газа", group: "revenue", order: 2 },
  { code: "revenue_transport", name: "Транспортировка", group: "revenue", order: 3 },
  { code: "revenue_other", name: "Прочая выручка", group: "revenue", order: 4 },
  { code: "cost_of_sales", name: "Себестоимость", group: "opex", order: 10 },
  { code: "mpt", name: "НДПИ", group: "opex", order: 11 },
  { code: "transport_costs", name: "Транспортные расходы", group: "opex", order: 12 },
  { code: "personnel", name: "Персонал (ФОТ)", group: "opex", order: 13 },
  { code: "repair", name: "Ремонт и ТО", group: "opex", order: 14 },
  { code: "other_opex", name: "Прочие операционные", group: "opex", order: 15 },
  { code: "depreciation", name: "Амортизация (D&A)", group: "below_ebitda", order: 21 },
  { code: "financial_income", name: "Финансовые доходы", group: "below_ebitda", order: 22 },
  { code: "financial_expenses", name: "Финансовые расходы", group: "below_ebitda", order: 23 },
  { code: "fx_diff", name: "Курсовые разницы", group: "below_ebitda", order: 24 },
];
const PNL_COMPUTED_ITEMS = [
  { code: "total_revenue", name: "Итого выручка", order: 5 },
  { code: "total_opex", name: "Итого расходы", order: 16 },
  { code: "ebitda", name: "EBITDA", order: 20 },
  { code: "ebit", name: "EBIT", order: 25 },
  { code: "ebt", name: "Прибыль до налогов (EBT)", order: 26 },
  { code: "income_tax", name: "КПН (20%)", order: 27 },
  { code: "net_profit", name: "Чистая прибыль", order: 28 },
];
const COMPUTED_CODES = new Set(PNL_COMPUTED_ITEMS.map((i) => i.code));
const INCOME_TAX_RATE = 0.2;

type Values = Record<string, number>;

function computePnL(values: Values): Values {
  const v: Values = {};
  PNL_INPUT_ITEMS.forEach((i) => (v[i.code] = values[i.code] ?? 0));
  const totalRevenue = v.revenue_internal + v.revenue_export + v.revenue_transport + v.revenue_other;
  const totalOpex = v.cost_of_sales + v.mpt + v.transport_costs + v.personnel + v.repair + v.other_opex;
  const ebitda = totalRevenue - totalOpex;
  const ebit = ebitda - v.depreciation;
  const ebt = ebit + v.financial_income - v.financial_expenses + v.fx_diff;
  const incomeTax = Math.max(ebt, 0) * INCOME_TAX_RATE;
  const netProfit = ebt - incomeTax;
  return {
    ...v,
    total_revenue: totalRevenue,
    total_opex: totalOpex,
    ebitda,
    ebit,
    ebt,
    income_tax: incomeTax,
    net_profit: netProfit,
  };
}

function deviation(actual: number, budget: number): [number, number | null] {
  const absDev = actual - budget;
  let pct: number | null;
  if (budget === 0) pct = actual === 0 ? null : actual > 0 ? 100 : -100;
  else pct = (absDev / Math.abs(budget)) * 100;
  return [absDev, pct];
}

function deviationStatus(pct: number | null): string {
  if (pct === null) return "Норма";
  const a = Math.abs(pct);
  if (a > 50) return "Аномалия";
  if (a > 10) return "Критично";
  if (a > 5) return "Незначительное";
  return "Норма";
}

function trendArrow(current: number, previous: number): string {
  if (previous === 0) return current === 0 ? "→" : current > 0 ? "↑" : "↓";
  const change = ((current - previous) / Math.abs(previous)) * 100;
  if (Math.abs(change) < 1) return "→";
  return change > 0 ? "↑" : "↓";
}

// --- Демо-данные P&L (из seed.py) ---
const DEMO_BUDGET: Values = {
  revenue_internal: 120, revenue_export: 350, revenue_transport: 60, revenue_other: 10,
  cost_of_sales: 180, mpt: 45, transport_costs: 40, personnel: 35, repair: 15, other_opex: 8,
  depreciation: 30, financial_income: 2, financial_expenses: 12, fx_diff: 0,
};
const DEMO_ACTUAL: Values = {
  revenue_internal: 118, revenue_export: 315, revenue_transport: 61, revenue_other: 9.5,
  cost_of_sales: 182, mpt: 46, transport_costs: 47, personnel: 38.5, repair: 15.5, other_opex: 13,
  depreciation: 30, financial_income: 1.8, financial_expenses: 12.5, fx_diff: -12,
};
const DEMO_ACTUAL_PREV: Values = Object.fromEntries(
  Object.entries(DEMO_ACTUAL).map(([k, v]) => [k, v * 0.97])
);
const DEMO_PERIOD = "2025-05";
const PREV_PERIOD = "2025-04";

// Изменяемое состояние (для редактирования в памяти)
const pnlState: Record<string, { budget: Values; actual: Values }> = {
  [DEMO_PERIOD]: { budget: { ...DEMO_BUDGET }, actual: { ...DEMO_ACTUAL } },
  [PREV_PERIOD]: {
    budget: Object.fromEntries(Object.entries(DEMO_BUDGET).map(([k, v]) => [k, v * 0.99])),
    actual: { ...DEMO_ACTUAL_PREV },
  },
};
function ensurePeriod(period: string) {
  if (!pnlState[period]) pnlState[period] = { budget: {}, actual: {} };
}
function prevPeriod(period: string): string {
  const [y, m] = period.split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

function buildPnLReport(period: string): PnLReport {
  ensurePeriod(period);
  const budgetFull = computePnL(pnlState[period].budget);
  const actualFull = computePnL(pnlState[period].actual);
  const prev = prevPeriod(period);
  const prevActualFull = computePnL(pnlState[prev]?.actual ?? {});

  const ordered = [...PNL_INPUT_ITEMS, ...PNL_COMPUTED_ITEMS].sort((a, b) => a.order - b.order);
  const groupByCode: Record<string, string> = {};
  PNL_INPUT_ITEMS.forEach((i) => (groupByCode[i.code] = i.group));

  return {
    period,
    rows: ordered.map((item) => {
      const code = item.code;
      const isComputed = COMPUTED_CODES.has(code);
      const b = budgetFull[code] ?? 0;
      const a = actualFull[code] ?? 0;
      const [absDev, pct] = deviation(a, b);
      return {
        code,
        name: item.name,
        group: groupByCode[code] ?? null,
        is_computed: isComputed,
        budget: b,
        actual: a,
        deviation_abs: absDev,
        deviation_pct: pct,
        status: deviationStatus(pct),
        trend: trendArrow(a, prevActualFull[code] ?? 0),
      };
    }),
  };
}

// --- Меры ---
interface MatrixRule {
  code: string;
  metric: "pct" | "abs";
  direction: "lt" | "gt";
  threshold: number;
  action: string;
}
const MEASURES_MATRIX: MatrixRule[] = [
  { code: "revenue_export", metric: "pct", direction: "lt", threshold: -8, action: "Bridge-анализ цена/объём; переговоры по контрактам" },
  { code: "transport_costs", metric: "pct", direction: "gt", threshold: 15, action: "Аудит контрактов с подрядчиками; ввод потолка расходов" },
  { code: "other_opex", metric: "pct", direction: "gt", threshold: 50, action: "Немедленная расшифровка; заморозка до выяснения" },
  { code: "personnel", metric: "pct", direction: "gt", threshold: 8, action: "Мораторий на найм без согласования CFO" },
  { code: "fx_diff", metric: "abs", direction: "lt", threshold: -10, action: "Форвардное хеджирование USD/KZT" },
];
const DEFAULT_OWNERS: Record<string, string> = {
  revenue_export: "Коммерческий директор",
  transport_costs: "Директор по транспортировке",
  other_opex: "CFO",
  personnel: "HR-директор",
  fx_diff: "Казначей",
};

function matrixAction(code: string, pct: number | null, abs: number): MatrixRule | null {
  for (const rule of MEASURES_MATRIX) {
    if (rule.code !== code) continue;
    const value = rule.metric === "pct" ? pct : abs;
    if (value === null) continue;
    if (rule.direction === "lt" && value < rule.threshold) return rule;
    if (rule.direction === "gt" && value > rule.threshold) return rule;
  }
  return null;
}

function buildMeasures(period: string): MeasureCard[] {
  ensurePeriod(period);
  const budgetFull = computePnL(pnlState[period].budget);
  const actualFull = computePnL(pnlState[period].actual);
  const cards: MeasureCard[] = [];
  for (const item of PNL_INPUT_ITEMS) {
    const b = budgetFull[item.code] ?? 0;
    const a = actualFull[item.code] ?? 0;
    const [absDev, pct] = deviation(a, b);
    const status = deviationStatus(pct);
    const rule = matrixAction(item.code, pct, absDev);

    let cardType: string;
    let action: string;
    if (status === "Критично" || status === "Аномалия") {
      cardType = "Срочная мера";
      action = rule ? rule.action : "Срочный анализ причин отклонения и подготовка плана корректирующих мер";
    } else if (status === "Незначительное") {
      cardType = "Под контролем";
      action = rule ? rule.action : "Мониторинг динамики статьи в течение следующего периода";
    } else {
      cardType = "Работает — развивать";
      action = "Поддерживать текущий уровень исполнения";
    }
    if (status === "Норма" && !rule) continue;

    cards.push({
      line_code: item.code,
      line_name: item.name,
      card_type: cardType,
      status,
      deviation_pct: pct,
      action,
      owner: DEFAULT_OWNERS[item.code] ?? "CFO",
      potential_effect: Math.abs(absDev),
    });
  }
  return cards;
}

// --- Cash Flow ---
const CASHFLOW_ITEMS: CashFlowItem[] = [
  { code: "cf_in_internal", name: "Оплата от покупателей — внутр. рынок", block: "A", order: 1 },
  { code: "cf_in_export", name: "Оплата от покупателей — экспорт", block: "A", order: 2 },
  { code: "cf_in_transport", name: "Оплата от покупателей — транспорт", block: "A", order: 3 },
  { code: "cf_in_other", name: "Оплата от покупателей — прочие", block: "A", order: 4 },
  { code: "cf_out_suppliers", name: "Поставщики", block: "B", order: 10 },
  { code: "cf_out_payroll", name: "Зарплата", block: "B", order: 11 },
  { code: "cf_out_mpt", name: "НДПИ", block: "B", order: 12 },
  { code: "cf_out_vat", name: "НДС", block: "B", order: 13 },
  { code: "cf_out_tax", name: "КПН", block: "B", order: 14 },
  { code: "cf_out_other", name: "Прочие выплаты", block: "B", order: 15 },
  { code: "capex_pipelines", name: "Трубопроводы", block: "C", order: 20 },
  { code: "capex_equipment", name: "Оборудование", block: "C", order: 21 },
  { code: "capex_other", name: "Прочие CAPEX", block: "C", order: 22 },
  { code: "fin_credit_draw", name: "Привлечение кредитной линии", block: "D", order: 30 },
  { code: "fin_credit_repay", name: "Погашение кредитной линии", block: "D", order: 31 },
  { code: "fin_interest", name: "Проценты", block: "D", order: 32 },
];
const HORIZON = 13;
const DEMO_CF_PLAN: Values = {
  cf_in_internal: 28, cf_in_export: 50, cf_in_transport: 14, cf_in_other: 2,
  cf_out_suppliers: 40, cf_out_payroll: 9, cf_out_mpt: 10, cf_out_vat: 8, cf_out_tax: 0, cf_out_other: 3,
  capex_pipelines: 10, capex_equipment: 6, capex_other: 1,
  fin_credit_draw: 0, fin_credit_repay: 0, fin_interest: 0.5,
};

function buildCfState(): Record<number, Values> {
  const state: Record<number, Values> = {};
  for (let week = 1; week <= HORIZON; week++) {
    const vals: Values = { ...DEMO_CF_PLAN };
    if (week === 6) {
      vals.cf_in_export = DEMO_CF_PLAN.cf_in_export * 0.2;
      vals.capex_equipment = DEMO_CF_PLAN.capex_equipment + 40;
    }
    state[week] = vals;
  }
  return state;
}
const cfState: Record<string, Record<number, Values>> = {
  plan: buildCfState(),
  actual: buildCfState(),
};
const weekMeta: Record<number, { week_start: string | null; opening_balance: number | null }> = {
  1: { week_start: "2025-06-02", opening_balance: 10 },
};

function buildCashFlowReport(valueType: "plan" | "actual"): CashFlowReport {
  const itemsByBlock = (block: string) => CASHFLOW_ITEMS.filter((i) => i.block === block).map((i) => i.code);
  const A = itemsByBlock("A"), B = itemsByBlock("B"), C = itemsByBlock("C");

  const weeks: CashFlowWeekRow[] = [];
  let running = 0;
  let hasDeficit = false, deficitWeek: number | null = null, deficitAmount = 0;

  for (let week = 1; week <= HORIZON; week++) {
    const vals = cfState[valueType][week] ?? {};
    const meta = weekMeta[week];
    const totalInflow = A.reduce((s, c) => s + (vals[c] ?? 0), 0);
    const totalOutflow = B.reduce((s, c) => s + (vals[c] ?? 0), 0);
    const totalCapex = C.reduce((s, c) => s + (vals[c] ?? 0), 0);
    const netFin = (vals.fin_credit_draw ?? 0) - (vals.fin_credit_repay ?? 0) - (vals.fin_interest ?? 0);
    const netCf = totalInflow - totalOutflow - totalCapex + netFin;

    let opening: number;
    if (week === 1) opening = meta?.opening_balance ?? 0;
    else {
      opening = running;
      if (meta?.opening_balance != null) opening = meta.opening_balance;
    }
    const closing = opening + netCf;
    running = closing;
    const minReserve = 0.1 * totalOutflow + 0.1 * totalCapex;
    const surplus = closing - minReserve;
    const recommended = Math.max(0, -surplus);
    if (surplus < 0 && !hasDeficit) {
      hasDeficit = true;
      deficitWeek = week;
      deficitAmount = recommended;
    }

    const valuesCopy: Record<string, number> = {};
    CASHFLOW_ITEMS.forEach((i) => (valuesCopy[i.code] = vals[i.code] ?? 0));

    weeks.push({
      week_number: week,
      week_start: meta?.week_start ?? null,
      values: valuesCopy,
      total_inflow: totalInflow,
      total_operating_outflow: totalOutflow,
      total_capex: totalCapex,
      net_financial_flow: netFin,
      net_cash_flow: netCf,
      opening_balance: opening,
      closing_balance: closing,
      min_reserve: minReserve,
      surplus_deficit: surplus,
      recommended_draw: recommended,
    });
  }

  const alert = hasDeficit
    ? {
        level: "red" as const,
        week_number: deficitWeek,
        recommended_draw: deficitAmount,
        message: `Прогнозируется дефицит ликвидности на неделе ${deficitWeek}. Рекомендуемая сумма привлечения КЛ: ${deficitAmount.toFixed(2)} млрд ₸`,
      }
    : {
        level: "green" as const,
        week_number: null,
        recommended_draw: 0,
        message: "Дефицит ликвидности не прогнозируется на горизонте 13 недель",
      };

  return { value_type: valueType, weeks, alert };
}

// --- Сценарии ---
const REVENUE_CODES = PNL_INPUT_ITEMS.filter((i) => i.group === "revenue").map((i) => i.code);
function buildScenarios(period: string): ScenarioResult[] {
  ensurePeriod(period);
  const actualInputs = pnlState[period].actual;
  const baseFull = computePnL(actualInputs);
  const cfReport = buildCashFlowReport("actual");
  const last = cfReport.weeks[cfReport.weeks.length - 1];
  const liquidityBase = last.closing_balance;
  const minReserve = last.min_reserve;

  const scenarios = [
    { name: "Стресс", factor: 0.8 },
    { name: "База", factor: 1.0 },
    { name: "Оптимист", factor: 1.1 },
  ];
  return scenarios.map((s) => {
    const adjusted: Values = { ...actualInputs };
    REVENUE_CODES.forEach((c) => (adjusted[c] = (adjusted[c] ?? 0) * s.factor));
    const full = computePnL(adjusted);
    const deltaNet = full.net_profit - baseFull.net_profit;
    const liquidityEnd = liquidityBase + deltaNet;
    const surplus = liquidityEnd - minReserve;
    return {
      name: s.name,
      ebitda: full.ebitda,
      net_profit: full.net_profit,
      liquidity_end_balance: liquidityEnd,
      recommended_credit_limit: Math.max(0, -surplus),
    };
  });
}

// --- Кредитная линия ---
const creditLineState: CreditLine = {
  limit_amount: 100, rate_kzt: 16.5, rate_usd: 8, avg_usage: 20,
  debt_ebitda_current: 1.8, debt_ebitda_threshold: 2.5,
  coverage_current: 3.2, coverage_threshold: 2,
  interest_expense_annual: 0, covenant_debt_ebitda_ok: true, covenant_coverage_ok: true,
};
function computeCreditLine(): CreditLine {
  const interest = creditLineState.avg_usage * (creditLineState.rate_kzt / 100);
  return {
    ...creditLineState,
    interest_expense_annual: interest,
    covenant_debt_ebitda_ok: creditLineState.debt_ebitda_threshold
      ? creditLineState.debt_ebitda_current <= creditLineState.debt_ebitda_threshold
      : true,
    covenant_coverage_ok: creditLineState.coverage_threshold
      ? creditLineState.coverage_current >= creditLineState.coverage_threshold
      : true,
  };
}

// --- Демо-пользователи ---
const DEMO_USERS: Record<string, { password: string; full_name: string; role: string }> = {
  cfo: { password: "cfo123", full_name: "Айгерим Сатпаева (CFO)", role: "cfo" },
  finmanager: { password: "fin123", full_name: "Данияр Ахметов (Фин. менеджер)", role: "finance_manager" },
  treasurer: { password: "treas123", full_name: "Гульнара Касымова (Казначей)", role: "treasurer" },
  controller: { password: "ctrl123", full_name: "Ержан Болатов (Контролёр)", role: "controller" },
};

export function mockLogin(username: string, password: string) {
  const user = DEMO_USERS[username];
  if (!user || user.password !== password) {
    throw new Error("Неверный логин или пароль");
  }
  return Promise.resolve({
    access_token: `demo-${username}`,
    username,
    full_name: user.full_name,
    role: user.role,
  });
}

export function mockGet<T>(path: string): Promise<T> {
  let m: RegExpMatchArray | null;
  if ((m = path.match(/^\/api\/pnl\/(.+)$/))) return Promise.resolve(buildPnLReport(m[1]) as T);
  if ((m = path.match(/^\/api\/measures\/(.+)$/))) return Promise.resolve(buildMeasures(m[1]) as T);
  if (path === "/api/cashflow/items") return Promise.resolve(CASHFLOW_ITEMS as T);
  if ((m = path.match(/^\/api\/cashflow\/(plan|actual)$/)))
    return Promise.resolve(buildCashFlowReport(m[1] as "plan" | "actual") as T);
  if ((m = path.match(/^\/api\/scenarios\/(.+)$/))) return Promise.resolve(buildScenarios(m[1]) as T);
  if (path === "/api/credit-line") return Promise.resolve(computeCreditLine() as T);
  return Promise.reject(new Error(`Демо-режим: endpoint не поддерживается: ${path}`));
}

export function mockPost<T>(path: string, body: unknown): Promise<T> {
  const b = body as Record<string, number | string>;
  if (path === "/api/pnl/entries") {
    const period = String(b.period);
    ensurePeriod(period);
    const vt = b.value_type === "budget" ? "budget" : "actual";
    pnlState[period][vt][String(b.line_code)] = Number(b.value);
    return Promise.resolve({} as T);
  }
  if (path === "/api/cashflow/entries") {
    const vt = b.value_type === "plan" ? "plan" : "actual";
    const week = Number(b.week_number);
    if (!cfState[vt][week]) cfState[vt][week] = {};
    cfState[vt][week][String(b.line_code)] = Number(b.value);
    return Promise.resolve({} as T);
  }
  if (path === "/api/cashflow/week-meta") {
    weekMeta[Number(b.week_number)] = {
      week_start: (b.week_start as string) ?? null,
      opening_balance: b.opening_balance != null ? Number(b.opening_balance) : null,
    };
    return Promise.resolve({} as T);
  }
  return Promise.reject(new Error(`Демо-режим: endpoint не поддерживается: ${path}`));
}

export function mockPut<T>(path: string, body: unknown): Promise<T> {
  if (path === "/api/credit-line") {
    Object.assign(creditLineState, body);
    return Promise.resolve(computeCreditLine() as T);
  }
  return Promise.reject(new Error(`Демо-режим: endpoint не поддерживается: ${path}`));
}

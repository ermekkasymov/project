export interface PnLLineRow {
  code: string;
  name: string;
  group: string | null;
  is_computed: boolean;
  budget: number;
  actual: number;
  deviation_abs: number;
  deviation_pct: number | null;
  status: string;
  trend?: string;
}

export interface PnLReport {
  period: string;
  rows: PnLLineRow[];
}

export interface MeasureCard {
  line_code: string;
  line_name: string;
  card_type: string;
  status: string;
  deviation_pct: number | null;
  action: string;
  owner: string;
  potential_effect?: number;
}

export interface CashFlowWeekRow {
  week_number: number;
  week_start: string | null;
  values: Record<string, number>;
  total_inflow: number;
  total_operating_outflow: number;
  total_capex: number;
  net_financial_flow: number;
  net_cash_flow: number;
  opening_balance: number;
  closing_balance: number;
  min_reserve: number;
  surplus_deficit: number;
  recommended_draw: number;
}

export interface CashFlowAlert {
  level: "green" | "red";
  week_number: number | null;
  recommended_draw: number;
  message: string;
}

export interface CashFlowReport {
  value_type: string;
  weeks: CashFlowWeekRow[];
  alert: CashFlowAlert;
}

export interface CashFlowItem {
  code: string;
  name: string;
  block: "A" | "B" | "C" | "D";
  order: number;
}

export interface ScenarioResult {
  name: string;
  ebitda: number;
  net_profit: number;
  liquidity_end_balance: number;
  recommended_credit_limit: number;
}

export interface CreditLine {
  limit_amount: number;
  rate_kzt: number;
  rate_usd: number;
  avg_usage: number;
  debt_ebitda_current: number;
  debt_ebitda_threshold: number;
  coverage_current: number;
  coverage_threshold: number;
  interest_expense_annual: number;
  covenant_debt_ebitda_ok: boolean;
  covenant_coverage_ok: boolean;
}

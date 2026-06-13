// Клиентский экспорт в CSV для демо-режима (без backend).
import type { CashFlowReport, PnLReport } from "./types";

function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows
    .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(";"))
    .join("\n");
  const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export function exportPnLCsv(report: PnLReport) {
  const rows: (string | number)[][] = [
    ["Статья", "Бюджет", "Факт", "Отклонение, млрд ₸", "Отклонение, %", "Статус"],
  ];
  report.rows.forEach((r) => {
    rows.push([
      r.name,
      r.budget.toFixed(2),
      r.actual.toFixed(2),
      r.deviation_abs.toFixed(2),
      r.deviation_pct !== null ? `${r.deviation_pct.toFixed(1)}%` : "-",
      r.status,
    ]);
  });
  downloadCsv(`pnl_${report.period}.csv`, rows);
}

export function exportCashFlowCsv(report: CashFlowReport) {
  const rows: (string | number)[][] = [
    ["Неделя", "Дата", "Поступления", "Опер. выплаты", "CAPEX", "Фин. потоки", "Остаток на конец", "Дефицит/профицит", "Реком. КЛ"],
  ];
  report.weeks.forEach((w) => {
    rows.push([
      w.week_number,
      w.week_start ?? "-",
      w.total_inflow.toFixed(2),
      w.total_operating_outflow.toFixed(2),
      w.total_capex.toFixed(2),
      w.net_financial_flow.toFixed(2),
      w.closing_balance.toFixed(2),
      w.surplus_deficit.toFixed(2),
      w.recommended_draw.toFixed(2),
    ]);
  });
  rows.push([]);
  rows.push(["Алерт", report.alert.message]);
  downloadCsv(`cashflow_${report.value_type}.csv`, rows);
}

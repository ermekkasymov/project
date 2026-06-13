import { useEffect, useState } from "react";
import { api, exportUrl, DEMO_MODE } from "../lib/api";
import type { CashFlowItem, CashFlowReport } from "../lib/types";
import { formatNumber } from "../components/StatusBadge";
import { exportCashFlowCsv } from "../lib/exportClient";
import { useAuth } from "../context/AuthContext";

const BLOCK_LABELS: Record<string, string> = {
  A: "A. Операционные поступления",
  B: "B. Операционные выплаты",
  C: "C. Инвестиционные выплаты (CAPEX)",
  D: "D. Финансовые потоки",
};

export function CashFlow() {
  const { user } = useAuth();
  const canEdit = user?.role === "treasurer" || user?.role === "cfo";

  const [valueType, setValueType] = useState<"plan" | "actual">("actual");
  const [items, setItems] = useState<CashFlowItem[]>([]);
  const [report, setReport] = useState<CashFlowReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [itemsData, reportData] = await Promise.all([
        items.length ? Promise.resolve(items) : api.get<CashFlowItem[]>("/api/cashflow/items"),
        api.get<CashFlowReport>(`/api/cashflow/${valueType}`),
      ]);
      setItems(itemsData);
      setReport(reportData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valueType]);

  async function saveValue(weekNumber: number, lineCode: string, value: number) {
    try {
      await api.post("/api/cashflow/entries", {
        week_number: weekNumber,
        line_code: lineCode,
        value_type: valueType,
        value,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    }
  }

  async function saveOpeningBalance(value: number) {
    try {
      const week1 = report?.weeks[0];
      await api.post("/api/cashflow/week-meta", {
        week_number: 1,
        week_start: week1?.week_start ?? null,
        opening_balance: value,
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    }
  }

  return (
    <div>
      <h2>Cash Flow — прогноз на 13 недель</h2>
      <div className="toolbar">
        <label>
          Данные:{" "}
          <select value={valueType} onChange={(e) => setValueType(e.target.value as "plan" | "actual")}>
            <option value="actual">Факт</option>
            <option value="plan">План</option>
          </select>
        </label>
        {DEMO_MODE ? (
          <button className="btn" onClick={() => report && exportCashFlowCsv(report)}>
            Экспорт CSV
          </button>
        ) : (
          <>
            <a className="btn" href={exportUrl(`/api/export/cashflow/${valueType}.xlsx`)} target="_blank" rel="noreferrer">
              Экспорт Excel
            </a>
            <a className="btn" href={exportUrl(`/api/export/cashflow/${valueType}.pdf`)} target="_blank" rel="noreferrer">
              Экспорт PDF
            </a>
          </>
        )}
        {!canEdit && <span style={{ color: "#64748b", fontSize: 13 }}>Режим просмотра — редактирование недоступно для вашей роли</span>}
      </div>

      {error && <div className="error-text">{error}</div>}
      {loading && <p>Загрузка...</p>}

      {report && (
        <>
          <div className={`alert-banner ${report.alert.level === "red" ? "alert-red" : "alert-green"}`}>
            {report.alert.message}
          </div>

          <div style={{ overflowX: "auto" }}>
            <table>
              <thead>
                <tr>
                  <th>Статья</th>
                  {report.weeks.map((w) => (
                    <th key={w.week_number}>Неделя {w.week_number}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {(["A", "B", "C", "D"] as const).map((block) => (
                  <BlockRows
                    key={block}
                    block={block}
                    items={items.filter((i) => i.block === block)}
                    report={report}
                    canEdit={canEdit}
                    onSave={saveValue}
                  />
                ))}

                <tr className="computed-row">
                  <td>Остаток на начало недели</td>
                  {report.weeks.map((w, idx) => (
                    <td key={w.week_number}>
                      {idx === 0 && canEdit ? (
                        <input
                          className="editable"
                          type="number"
                          step="0.1"
                          defaultValue={w.opening_balance}
                          onBlur={(e) => {
                            const parsed = parseFloat(e.target.value);
                            if (!isNaN(parsed) && parsed !== w.opening_balance) saveOpeningBalance(parsed);
                          }}
                        />
                      ) : (
                        formatNumber(w.opening_balance)
                      )}
                    </td>
                  ))}
                </tr>
                <tr className="computed-row">
                  <td>Чистый денежный поток</td>
                  {report.weeks.map((w) => (
                    <td key={w.week_number}>{formatNumber(w.net_cash_flow)}</td>
                  ))}
                </tr>
                <tr className="computed-row">
                  <td>Остаток на конец недели</td>
                  {report.weeks.map((w) => (
                    <td key={w.week_number}>{formatNumber(w.closing_balance)}</td>
                  ))}
                </tr>
                <tr className="computed-row">
                  <td>Минимальный резерв ликвидности</td>
                  {report.weeks.map((w) => (
                    <td key={w.week_number}>{formatNumber(w.min_reserve)}</td>
                  ))}
                </tr>
                <tr className="computed-row">
                  <td>Дефицит / профицит</td>
                  {report.weeks.map((w) => (
                    <td key={w.week_number} style={{ color: w.surplus_deficit < 0 ? "#dc2626" : undefined }}>
                      {formatNumber(w.surplus_deficit)}
                    </td>
                  ))}
                </tr>
                <tr className="computed-row">
                  <td>Реком. привлечение КЛ</td>
                  {report.weeks.map((w) => (
                    <td key={w.week_number}>{formatNumber(w.recommended_draw)}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function BlockRows({
  block,
  items,
  report,
  canEdit,
  onSave,
}: {
  block: "A" | "B" | "C" | "D";
  items: CashFlowItem[];
  report: CashFlowReport;
  canEdit: boolean;
  onSave: (weekNumber: number, lineCode: string, value: number) => void;
}) {
  return (
    <>
      <tr className="computed-row">
        <td colSpan={report.weeks.length + 1}>{BLOCK_LABELS[block]}</td>
      </tr>
      {items.map((item) => (
        <tr key={item.code}>
          <td style={{ paddingLeft: 24 }}>{item.name}</td>
          {report.weeks.map((w) => (
            <td key={w.week_number}>
              {canEdit ? (
                <EditableCell
                  value={w.values[item.code] ?? 0}
                  onSave={(v) => onSave(w.week_number, item.code, v)}
                />
              ) : (
                formatNumber(w.values[item.code] ?? 0)
              )}
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

function EditableCell({ value, onSave }: { value: number; onSave: (value: number) => void }) {
  const [localValue, setLocalValue] = useState(String(value));

  useEffect(() => {
    setLocalValue(String(value));
  }, [value]);

  return (
    <input
      className="editable"
      type="number"
      step="0.1"
      value={localValue}
      onChange={(e) => setLocalValue(e.target.value)}
      onBlur={() => {
        const parsed = parseFloat(localValue);
        if (!isNaN(parsed) && parsed !== value) onSave(parsed);
      }}
    />
  );
}

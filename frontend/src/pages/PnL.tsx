import { useEffect, useState } from "react";
import { api, exportUrl, DEMO_MODE } from "../lib/api";
import type { PnLReport } from "../lib/types";
import { StatusBadge, formatNumber, formatPct } from "../components/StatusBadge";
import { exportPnLCsv } from "../lib/exportClient";
import { useAuth } from "../context/AuthContext";

const PERIODS = [
  "2025-01", "2025-02", "2025-03", "2025-04", "2025-05", "2025-06",
  "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12",
];

export function PnL() {
  const { user } = useAuth();
  const canEdit = user?.role === "finance_manager" || user?.role === "cfo";

  const [period, setPeriod] = useState("2025-05");
  const [report, setReport] = useState<PnLReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const data = await api.get<PnLReport>(`/api/pnl/${period}`);
      setReport(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка загрузки");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [period]);

  async function saveValue(code: string, valueType: "budget" | "actual", value: number) {
    try {
      await api.post("/api/pnl/entries", { period, line_code: code, value_type: valueType, value });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    }
  }

  return (
    <div>
      <h2>P&amp;L: Факт vs Бюджет</h2>
      <div className="toolbar">
        <label>
          Период:{" "}
          <select value={period} onChange={(e) => setPeriod(e.target.value)}>
            {PERIODS.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </label>
        {DEMO_MODE ? (
          <button className="btn" onClick={() => report && exportPnLCsv(report)}>
            Экспорт CSV
          </button>
        ) : (
          <>
            <a className="btn" href={exportUrl(`/api/export/pnl/${period}.xlsx`)} target="_blank" rel="noreferrer">
              Экспорт Excel
            </a>
            <a className="btn" href={exportUrl(`/api/export/pnl/${period}.pdf`)} target="_blank" rel="noreferrer">
              Экспорт PDF
            </a>
          </>
        )}
        {!canEdit && <span style={{ color: "#64748b", fontSize: 13 }}>Режим просмотра — редактирование недоступно для вашей роли</span>}
      </div>

      {error && <div className="error-text">{error}</div>}
      {loading && <p>Загрузка...</p>}

      {report && (
        <table>
          <thead>
            <tr>
              <th>Статья</th>
              <th>Бюджет</th>
              <th>Факт</th>
              <th>Отклонение, млрд ₸</th>
              <th>Отклонение, %</th>
              <th>Статус</th>
              <th>Тренд</th>
            </tr>
          </thead>
          <tbody>
            {report.rows.map((row) => (
              <tr
                key={row.code}
                className={row.is_computed ? "computed-row" : `group-${row.group ?? ""}`}
              >
                <td>{row.name}</td>
                <td>
                  {canEdit && !row.is_computed ? (
                    <EditableCell value={row.budget} onSave={(v) => saveValue(row.code, "budget", v)} />
                  ) : (
                    formatNumber(row.budget)
                  )}
                </td>
                <td>
                  {canEdit && !row.is_computed ? (
                    <EditableCell value={row.actual} onSave={(v) => saveValue(row.code, "actual", v)} />
                  ) : (
                    formatNumber(row.actual)
                  )}
                </td>
                <td>{formatNumber(row.deviation_abs)}</td>
                <td>{formatPct(row.deviation_pct)}</td>
                <td>
                  <StatusBadge status={row.status} />
                </td>
                <td style={{ textAlign: "center" }}>{row.trend}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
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

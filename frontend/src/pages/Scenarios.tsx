import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { ScenarioResult } from "../lib/types";
import { formatNumber } from "../components/StatusBadge";

const PERIODS = [
  "2025-01", "2025-02", "2025-03", "2025-04", "2025-05", "2025-06",
  "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12",
];

const SCENARIO_DESC: Record<string, string> = {
  "Стресс": "Выручка −20%, расходы без изменений",
  "База": "Текущие фактические данные",
  "Оптимист": "Выручка +10%, расходы без изменений",
};

export function Scenarios() {
  const [period, setPeriod] = useState("2025-05");
  const [results, setResults] = useState<ScenarioResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<ScenarioResult[]>(`/api/scenarios/${period}`)
      .then(setResults)
      .catch((err) => setError(err instanceof Error ? err.message : "Ошибка загрузки"))
      .finally(() => setLoading(false));
  }, [period]);

  return (
    <div>
      <h2>Сценарный анализ</h2>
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
      </div>

      {error && <div className="error-text">{error}</div>}
      {loading && <p>Загрузка...</p>}

      <div className="scenario-grid">
        {results.map((r) => (
          <div className="scenario-card" key={r.name}>
            <h3>{r.name}</h3>
            <p style={{ color: "#64748b", fontSize: 13, marginTop: -8, marginBottom: 12 }}>
              {SCENARIO_DESC[r.name]}
            </p>
            <dl>
              <dt>EBITDA, млрд ₸</dt>
              <dd>{formatNumber(r.ebitda)}</dd>
              <dt>Чистая прибыль, млрд ₸</dt>
              <dd>{formatNumber(r.net_profit)}</dd>
              <dt>Остаток ликвидности на конец периода, млрд ₸</dt>
              <dd>{formatNumber(r.liquidity_end_balance)}</dd>
              <dt>Рекомендуемый лимит КЛ, млрд ₸</dt>
              <dd>{formatNumber(r.recommended_credit_limit)}</dd>
            </dl>
          </div>
        ))}
      </div>
    </div>
  );
}

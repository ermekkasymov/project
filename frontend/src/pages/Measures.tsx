import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { MeasureCard } from "../lib/types";
import { formatNumber, formatPct } from "../components/StatusBadge";

const PERIODS = [
  "2025-01", "2025-02", "2025-03", "2025-04", "2025-05", "2025-06",
  "2025-07", "2025-08", "2025-09", "2025-10", "2025-11", "2025-12",
];

const CARD_CLASS: Record<string, string> = {
  "Срочная мера": "urgent",
  "Под контролем": "controlled",
  "Работает — развивать": "good",
};

export function Measures() {
  const [period, setPeriod] = useState("2025-05");
  const [cards, setCards] = useState<MeasureCard[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setLoading(true);
    setError(null);
    api
      .get<MeasureCard[]>(`/api/measures/${period}`)
      .then(setCards)
      .catch((err) => setError(err instanceof Error ? err.message : "Ошибка загрузки"))
      .finally(() => setLoading(false));
  }, [period]);

  const urgent = cards.filter((c) => c.card_type === "Срочная мера");
  const controlled = cards.filter((c) => c.card_type === "Под контролем");
  const good = cards.filter((c) => c.card_type === "Работает — развивать");

  return (
    <div>
      <h2>Меры при отклонениях</h2>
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

      {!loading && cards.length === 0 && <p>Отклонений, требующих мер, не найдено.</p>}

      {urgent.length > 0 && (
        <>
          <h3>Срочные меры</h3>
          <CardGrid cards={urgent} />
        </>
      )}
      {controlled.length > 0 && (
        <>
          <h3>Под контролем</h3>
          <CardGrid cards={controlled} />
        </>
      )}
      {good.length > 0 && (
        <>
          <h3>Работает — развивать</h3>
          <CardGrid cards={good} />
        </>
      )}
    </div>
  );
}

function CardGrid({ cards }: { cards: MeasureCard[] }) {
  return (
    <div className="cards" style={{ marginBottom: 20 }}>
      {cards.map((c) => (
        <div className={`card ${CARD_CLASS[c.card_type] ?? ""}`} key={c.line_code}>
          <div className="card-type">{c.card_type}</div>
          <h4>{c.line_name}</h4>
          <p>Отклонение: {formatPct(c.deviation_pct)}</p>
          <p>Мера: {c.action}</p>
          <p>Ответственный: {c.owner}</p>
          {c.potential_effect !== undefined && (
            <p>Потенциальный эффект: {formatNumber(c.potential_effect)} млрд ₸</p>
          )}
        </div>
      ))}
    </div>
  );
}

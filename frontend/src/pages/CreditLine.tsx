import { useEffect, useState } from "react";
import { api } from "../lib/api";
import type { CreditLine as CreditLineType } from "../lib/types";
import { formatNumber } from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";

const FIELDS: { key: keyof CreditLineType; label: string; suffix: string }[] = [
  { key: "limit_amount", label: "Лимит КЛ", suffix: "млрд ₸" },
  { key: "rate_kzt", label: "Ставка KZT (база НБК + спред)", suffix: "%" },
  { key: "rate_usd", label: "Ставка USD (SOFR + спред)", suffix: "%" },
  { key: "avg_usage", label: "Среднее использование", suffix: "млрд ₸" },
  { key: "debt_ebitda_current", label: "Долг/EBITDA — текущее", suffix: "x" },
  { key: "debt_ebitda_threshold", label: "Долг/EBITDA — порог", suffix: "x" },
  { key: "coverage_current", label: "Покрытие % — текущее", suffix: "x" },
  { key: "coverage_threshold", label: "Покрытие % — порог", suffix: "x" },
];

export function CreditLine() {
  const { user } = useAuth();
  const canEdit = user?.role === "treasurer" || user?.role === "cfo";

  const [data, setData] = useState<CreditLineType | null>(null);
  const [form, setForm] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  function load() {
    setLoading(true);
    setError(null);
    api
      .get<CreditLineType>("/api/credit-line")
      .then((d) => {
        setData(d);
        const f: Record<string, string> = {};
        FIELDS.forEach(({ key }) => (f[key] = String(d[key])));
        setForm(f);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Ошибка загрузки"))
      .finally(() => setLoading(false));
  }

  useEffect(load, []);

  async function onSave() {
    setSaving(true);
    setError(null);
    setMessage(null);
    try {
      const payload: Record<string, number> = {};
      FIELDS.forEach(({ key }) => (payload[key] = parseFloat(form[key]) || 0));
      const updated = await api.put<CreditLineType>("/api/credit-line", payload);
      setData(updated);
      setMessage("Сохранено");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Ошибка сохранения");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h2>Кредитная линия</h2>
      {error && <div className="error-text">{error}</div>}
      {loading && <p>Загрузка...</p>}

      {data && (
        <>
          <div className="form-grid" style={{ marginBottom: 20 }}>
            {FIELDS.map(({ key, label, suffix }) => (
              <div className="form-field" key={key}>
                <label>
                  {label} ({suffix})
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={form[key] ?? ""}
                  disabled={!canEdit}
                  onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
                />
              </div>
            ))}
          </div>

          {canEdit && (
            <button className="btn btn-primary" onClick={onSave} disabled={saving}>
              {saving ? "Сохранение..." : "Сохранить"}
            </button>
          )}
          {message && <span style={{ marginLeft: 12, color: "#16a34a" }}>{message}</span>}

          <h3 style={{ marginTop: 28 }}>Расчёт стоимости и ковенанты</h3>
          <table style={{ maxWidth: 500 }}>
            <tbody>
              <tr>
                <td>Процентные расходы (годовые), млрд ₸</td>
                <td>{formatNumber(data.interest_expense_annual)}</td>
              </tr>
              <tr>
                <td>Ковенант Долг/EBITDA</td>
                <td className={`covenant-status ${data.covenant_debt_ebitda_ok ? "covenant-ok" : "covenant-fail"}`}>
                  {data.covenant_debt_ebitda_ok ? "Соблюдён" : "Нарушен"}
                </td>
              </tr>
              <tr>
                <td>Ковенант Покрытие %</td>
                <td className={`covenant-status ${data.covenant_coverage_ok ? "covenant-ok" : "covenant-fail"}`}>
                  {data.covenant_coverage_ok ? "Соблюдён" : "Нарушен"}
                </td>
              </tr>
            </tbody>
          </table>
        </>
      )}
    </div>
  );
}

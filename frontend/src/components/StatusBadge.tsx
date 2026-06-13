const STATUS_CLASS: Record<string, string> = {
  "Норма": "status-ok",
  "Незначительное": "status-minor",
  "Критично": "status-critical",
  "Аномалия": "status-anomaly",
};

export function StatusBadge({ status }: { status: string }) {
  const cls = STATUS_CLASS[status] || "status-ok";
  return <span className={`status-badge ${cls}`}>{status}</span>;
}

export function formatNumber(value: number, digits = 1): string {
  return value.toLocaleString("ru-RU", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function formatPct(value: number | null, digits = 1): string {
  if (value === null) return "—";
  return `${value > 0 ? "+" : ""}${value.toFixed(digits)}%`;
}

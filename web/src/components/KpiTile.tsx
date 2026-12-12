import type { ReactNode } from "react";
import { useCountUp } from "../hooks/useCountUp";

interface Props {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  tone?: "neutral" | "good" | "warn" | "alert";
  /** When given, the value counts up to this number, formatted with `format`. */
  count?: { to: number | null | undefined; format: (n: number) => string };
}

function CountValue({ to, format }: NonNullable<Props["count"]>) {
  const v = useCountUp(to ?? 0);
  return <>{to == null ? "–" : format(v)}</>;
}

export default function KpiTile({ label, value, hint, tone = "neutral", count }: Props) {
  return (
    <div className={`kpi kpi-${tone}`}>
      <div className="kpi-label">{label}</div>
      <div className="kpi-value">{count ? <CountValue {...count} /> : value}</div>
      {hint && <div className="kpi-hint">{hint}</div>}
    </div>
  );
}

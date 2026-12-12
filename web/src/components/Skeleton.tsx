import type { CSSProperties } from "react";

export default function Skeleton({ width = "100%", height = 14, style }: { width?: number | string; height?: number; style?: CSSProperties }) {
  return <span className="skeleton" aria-hidden="true" style={{ width, height, ...style }} />;
}

export function SkeletonRows({ rows = 4, height = 22 }: { rows?: number; height?: number }) {
  return (
    <div style={{ display: "grid", gap: 12 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} height={height} width={`${92 - i * 9}%`} />)}
    </div>
  );
}

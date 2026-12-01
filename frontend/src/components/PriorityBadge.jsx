import React from "react";

const TIER_STYLES = {
  Critical: "bg-rose-50 text-rose-700 border-rose-200",
  High: "bg-orange-50 text-orange-700 border-orange-200",
  Medium: "bg-amber-50 text-amber-800 border-amber-200",
  Low: "bg-slate-100 text-slate-700 border-slate-200",
};

export default function PriorityBadge({ tier, score }) {
  const badgeStyle = TIER_STYLES[tier] || TIER_STYLES.Low;
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle}`}
    >
      <span>{tier || "N/A"}</span>
      {score !== undefined && score !== null && (
        <span className="opacity-80">({score})</span>
      )}
    </span>
  );
}

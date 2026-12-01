import React from "react";

const STATUS_STYLES = {
  Pending: "bg-amber-50 text-amber-800 border-amber-200",
  "Under Investigation": "bg-sky-50 text-sky-800 border-sky-200",
  Resolved: "bg-emerald-50 text-emerald-800 border-emerald-200",
};

export default function StatusBadge({ status }) {
  const badgeStyle =
    STATUS_STYLES[status] || "bg-slate-100 text-slate-700 border-slate-200";
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${badgeStyle}`}
    >
      {status}
    </span>
  );
}

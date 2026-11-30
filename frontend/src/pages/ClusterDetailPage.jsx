import React, { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, AlertTriangle, MapPin, Printer } from "lucide-react";
import { api } from "../api";
import PriorityBadge from "../components/PriorityBadge";
import StatusBadge from "../components/StatusBadge";
import LoadingSpinner from "../components/LoadingSpinner";

export default function ClusterDetailPage({ lang }) {
  const { clusterId } = useParams();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    setLoading(true);
    api
      .getClusterDetail(clusterId)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [clusterId]);

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12">
        <LoadingSpinner message="Loading cluster root-cause analysis..." />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-12 space-y-3">
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          {error || "Cluster not found."}
        </div>
        <Link to="/admin" className="text-sm font-semibold text-indigo-600">
          &larr; Back to Admin Dashboard
        </Link>
      </div>
    );
  }

  const { cluster, complaints, evidence } = data;
  const b = cluster.priority_breakdown || {};

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Admin Dashboard
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 print:hidden"
        >
          <Printer className="w-3.5 h-3.5" />
          Print / Export Report
        </button>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-slate-500">
                {cluster.cluster_id}
              </span>
              <PriorityBadge
                tier={cluster.priority_tier}
                score={cluster.priority_score}
              />
            </div>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-900">
              {cluster.locality} —{" "}
              <span className="capitalize">{cluster.category}</span> Cluster
            </h1>
            <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 text-indigo-500" />
              {cluster.zone} • Window: {cluster.date_range_start} to{" "}
              {cluster.date_range_end} ({cluster.duration_days} days)
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="rounded-xl bg-slate-50 px-4 py-2 border border-slate-200">
              <div className="text-lg font-extrabold text-slate-900">
                {cluster.complaint_count}
              </div>
              <div className="text-[11px] text-slate-500">Reports</div>
            </div>
            <div className="rounded-xl bg-emerald-50 px-4 py-2 border border-emerald-200">
              <div className="text-lg font-extrabold text-emerald-700">
                {cluster.independent_user_count}
              </div>
              <div className="text-[11px] text-emerald-700">Independent</div>
            </div>
            <div className="rounded-xl bg-purple-50 px-4 py-2 border border-purple-200">
              <div className="text-lg font-extrabold text-purple-700">
                {cluster.repeat_same_user_count}
              </div>
              <div className="text-[11px] text-purple-700">Same-User Repeats</div>
            </div>
          </div>
        </div>

        {/* Priority Formula Breakdown */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2">
          <div className="text-xs font-bold text-slate-800">
            Transparent Priority Score Breakdown ({cluster.priority_score}/100)
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
            <div className="bg-white rounded-lg p-2.5 border border-slate-200">
              <div className="text-slate-400">Severity (30)</div>
              <div className="font-bold text-slate-900">{b.severity}</div>
            </div>
            <div className="bg-white rounded-lg p-2.5 border border-slate-200">
              <div className="text-slate-400">Independent Users (25)</div>
              <div className="font-bold text-slate-900">{b.independent_users}</div>
            </div>
            <div className="bg-white rounded-lg p-2.5 border border-slate-200">
              <div className="text-slate-400">Duration (20)</div>
              <div className="font-bold text-slate-900">{b.duration}</div>
            </div>
            <div className="bg-white rounded-lg p-2.5 border border-slate-200">
              <div className="text-slate-400">Geo Spread (15)</div>
              <div className="font-bold text-slate-900">{b.geographic_spread}</div>
            </div>
            <div className="bg-white rounded-lg p-2.5 border border-slate-200">
              <div className="text-slate-400">Evidence (10)</div>
              <div className="font-bold text-slate-900">{b.evidence}</div>
            </div>
          </div>
          <p className="text-xs text-slate-600">
            {lang === "hi"
              ? cluster.priority_explanation_hi
              : cluster.priority_explanation_en}
          </p>
        </div>
      </div>

      {/* Root-Cause Hypotheses */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-600" />
          Possible Root Causes (Unverified AI Hypotheses)
        </h2>
        <div className="grid md:grid-cols-2 gap-4">
          {(cluster.root_cause_hypotheses || []).map((h) => (
            <div
              key={h.hypothesis_id}
              className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2 text-xs"
            >
              <div className="font-bold text-amber-900 uppercase text-[11px]">
                Unverified Hypothesis • {h.confidence}
              </div>
              <div className="text-sm font-bold text-slate-900">
                {lang === "hi" ? h.title_hi : h.title}
              </div>
              <p className="text-slate-700">{h.evidence_summary}</p>
              <p className="italic text-amber-900">
                {lang === "hi" ? h.disclaimer_hi : h.disclaimer}
              </p>
              <ul className="list-disc pl-4 space-y-0.5 text-slate-700 pt-1">
                {(lang === "hi" ? h.verification_steps_hi : h.verification_steps).map(
                  (step, idx) => (
                    <li key={idx}>{step}</li>
                  )
                )}
              </ul>
            </div>
          ))}
        </div>
      </div>

      {/* Member Complaints */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 font-bold text-base text-slate-900">
          Member Complaints ({complaints.length})
        </div>
        <div className="divide-y divide-slate-100">
          {complaints.map((c) => (
            <div
              key={c.complaint_code}
              className="px-6 py-4 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50"
            >
              <div>
                <div className="flex items-center gap-2">
                  <Link
                    to={`/complaints/${c.complaint_code}`}
                    className="font-mono text-xs font-bold text-indigo-600 hover:underline"
                  >
                    {c.complaint_code}
                  </Link>
                  <StatusBadge status={c.status} />
                  <span className="text-xs text-slate-400">{c.incident_date}</span>
                </div>
                <div className="font-semibold text-sm text-slate-900 mt-1">
                  {c.title}
                </div>
                <div className="text-xs text-slate-500">
                  {c.citizen_name} • {c.landmark || c.locality}
                </div>
              </div>
              <Link
                to={`/complaints/${c.complaint_code}`}
                className="text-xs font-semibold text-indigo-600 hover:underline"
              >
                Inspect &rarr;
              </Link>
            </div>
          ))}
        </div>
      </div>

      {/* Evidence */}
      {(evidence?.items || []).length > 0 && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900">
            Related Evidence ({evidence.mode})
          </h2>
          <p className="text-xs text-slate-500">{evidence.disclaimer}</p>
          <div className="grid md:grid-cols-2 gap-3">
            {evidence.items.map((ev) => (
              <div
                key={ev.evidence_id}
                className="rounded-xl border border-slate-200 p-4 text-xs space-y-1"
              >
                <span className="inline-block px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-semibold text-[10px]">
                  {ev.is_synthetic_demo ? "Synthetic Demo Data" : "Live RSS"}
                </span>
                <div className="font-bold text-slate-900 text-sm">
                  {lang === "hi" ? ev.title_hi : ev.title}
                </div>
                <p className="text-slate-600">
                  {lang === "hi" ? ev.summary_hi : ev.summary}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

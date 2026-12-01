import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Search, Clock, ArrowRight, AlertCircle } from "lucide-react";
import { api } from "../api";
import { TRANSLATIONS } from "../i18n";
import StatusBadge from "../components/StatusBadge";
import PriorityBadge from "../components/PriorityBadge";

const SAMPLE_CODES = ["GRV-2026-1001", "GRV-2026-1003", "GRV-2026-1009", "GRV-2026-1016"];

export default function TrackComplaintPage({ lang }) {
  const t = TRANSLATIONS[lang].track;
  const [searchParams] = useSearchParams();
  const [queryId, setQueryId] = useState(searchParams.get("id") || "");
  const [detail, setDetail] = useState(null);
  const [recentList, setRecentList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .listComplaints({ include_demo: true })
      .then((rows) => setRecentList(rows.slice(0, 12)))
      .catch(() => {});
  }, []);

  const lookupComplaint = async (codeToFind) => {
    const normalizedCode = (codeToFind || queryId).trim().toUpperCase();
    if (!normalizedCode) return;
    setQueryId(normalizedCode);
    setLoading(true);
    setError("");
    try {
      const data = await api.getComplaintDetail(normalizedCode);
      setDetail(data);
    } catch (err) {
      setDetail(null);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const idParam = searchParams.get("id");
    if (idParam) {
      lookupComplaint(idParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    lookupComplaint(queryId);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
          {t.title}
        </h1>
        <p className="mt-2 text-sm text-slate-600">{t.subtitle}</p>

        <form onSubmit={handleSearchSubmit} className="mt-5 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
            <input
              type="text"
              value={queryId}
              onChange={(e) => setQueryId(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 text-sm font-semibold transition"
          >
            {loading ? "Searching..." : t.searchBtn}
          </button>
        </form>

        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-slate-600">
          <span>{t.sampleLabel}</span>
          {SAMPLE_CODES.map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => lookupComplaint(code)}
              className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-indigo-50 hover:text-indigo-700 font-mono font-semibold transition"
            >
              {code}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-2 text-sm text-rose-800">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {detail && (
        <div className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 space-y-6">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono text-sm font-bold text-indigo-700">
                  {detail.complaint_code}
                </span>
                <StatusBadge status={detail.status} />
                <PriorityBadge
                  tier={detail.priority_tier}
                  score={detail.priority_score}
                />
                {detail.is_demo && (
                  <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    Synthetic Demo Record
                  </span>
                )}
              </div>
              <h2 className="mt-2 text-xl font-bold text-slate-900">
                {detail.title}
              </h2>
              <p className="mt-1 text-sm text-slate-600">{detail.description}</p>
              <div className="mt-2 text-xs text-slate-500">
                Locality: <b>{detail.locality}</b> ({detail.landmark || detail.zone}) •
                Category: <b className="capitalize">{detail.category}</b> • Date:{" "}
                <b>{detail.incident_date}</b>
              </div>
            </div>

            <Link
              to={`/complaints/${detail.complaint_code}`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-4 py-2 text-xs font-semibold"
            >
              Full AI & Root-Cause Details
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Status History Timeline */}
          <div>
            <h3 className="text-sm font-bold text-slate-800 mb-3 flex items-center gap-1.5">
              <Clock className="w-4 h-4 text-indigo-600" />
              Status Timeline
            </h3>
            <div className="space-y-3 border-l-2 border-indigo-200 pl-4">
              {(detail.status_logs || []).map((log) => (
                <div key={log.id} className="text-sm">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={log.status} />
                    <span className="text-xs text-slate-400">
                      {new Date(log.created_at).toLocaleString()} • {log.updated_by}
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{log.note}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Bilingual Citizen Instructions */}
          <div className="grid sm:grid-cols-2 gap-4 pt-2">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <div className="text-xs font-bold text-slate-700 mb-1.5">
                Citizen Guidance (English)
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                {(detail.instructions?.en || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <div className="text-xs font-bold text-slate-700 mb-1.5">
                नागरिक निर्देश (हिन्दी)
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                {(detail.instructions?.hi || []).map((item, idx) => (
                  <li key={idx}>{item}</li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      )}

      {/* Recent Submissions Table */}
      <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h2 className="text-base font-bold text-slate-900">
            {lang === "hi"
              ? "हाल ही में दर्ज शिकायतें (त्वरित जांच)"
              : "Recent Database Complaints (Click ID to Track)"}
          </h2>
          <Link
            to="/submit"
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
          >
            + New Complaint
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
              <tr>
                <th className="px-4 py-3">ID</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Locality</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentList.map((c) => (
                <tr key={c.complaint_code} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-mono text-xs font-bold">
                    <button
                      type="button"
                      onClick={() => lookup(c.complaint_code)}
                      className="text-indigo-600 hover:underline"
                    >
                      {c.complaint_code}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-slate-800 max-w-xs truncate">
                    {c.title}
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">{c.locality}</td>
                  <td className="px-4 py-3 capitalize text-xs text-slate-600">
                    {c.category}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={c.status} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

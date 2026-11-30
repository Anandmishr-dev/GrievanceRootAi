import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
} from "recharts";
import {
  RefreshCw,
  AlertTriangle,
  Layers,
  Users,
  CheckCircle2,
  Clock,
  FileSearch,
  MapPin,
  CopyCheck,
  Newspaper,
  Search,
  ExternalLink,
} from "lucide-react";
import { api } from "../api";
import { TRANSLATIONS } from "../i18n";
import BhopalMap from "../components/BhopalMap";
import PriorityBadge from "../components/PriorityBadge";
import StatusBadge from "../components/StatusBadge";
import LoadingSpinner from "../components/LoadingSpinner";

export default function AdminDashboardPage({ lang }) {
  const t = TRANSLATIONS[lang].admin;
  const navigate = useNavigate();

  const [includeDemo, setIncludeDemo] = useState(true);
  const [dashboard, setDashboard] = useState(null);
  const [complaints, setComplaints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeTab, setActiveTab] = useState("overview");

  // Filters for complaints table
  const [filters, setFilters] = useState({
    category: "all",
    locality: "all",
    status: "all",
    search: "",
  });
  const [updatingCode, setUpdatingCode] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [dashData, listData] = await Promise.all([
        api.getDashboard(includeDemo),
        api.listComplaints({
          ...filters,
          include_demo: includeDemo,
        }),
      ]);
      setDashboard(dashData);
      setComplaints(listData);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [includeDemo, filters]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleStatusChange = async (code, newStatus) => {
    setUpdatingCode(code);
    try {
      await api.updateComplaintStatus(code, {
        status: newStatus,
        admin_notes: `Status changed to ${newStatus} from Admin Dashboard.`,
        updated_by: "Bhopal Municipal Admin",
      });
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setUpdatingCode("");
    }
  };

  const handleResetDemo = async () => {
    setLoading(true);
    try {
      await api.resetDemoData();
      await loadData();
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  };

  const summary = dashboard?.summary || {};
  const clusters = dashboard?.priority_rankings || [];
  const pairs = dashboard?.duplicate_and_similar_pairs || [];
  const evidence = dashboard?.evidence || { items: [] };

  const localityOptions = (dashboard?.top_localities || []).map((l) => l.locality);
  const categoryOptions = (dashboard?.category_breakdown || []).map((c) => c.category);

  if (loading && !dashboard) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <LoadingSpinner
          message={
            lang === "hi"
              ? "एडमिन डैशबोर्ड और AI क्लस्टर विश्लेषण लोड हो रहा है..."
              : "Loading Admin Dashboard & AI cluster intelligence..."
          }
        />
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-slate-600">{t.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {includeDemo && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 border border-amber-300 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-800">
              DEMO DATA ACTIVE
            </span>
          )}
          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={includeDemo}
              onChange={(e) => setIncludeDemo(e.target.checked)}
              className="rounded text-indigo-600"
            />
            <span>{t.includeDemo}</span>
          </label>

          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
            {t.resetDemo}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Total Complaints</span>
            <Layers className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary.total_complaints ?? "—"}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {summary.citizen_submitted_records ?? 0} citizen + {summary.demo_records ?? 0} demo
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Pending</span>
            <Clock className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-amber-600">
            {summary.pending_complaints ?? "—"}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Awaiting inspection</div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Investigating</span>
            <FileSearch className="w-4 h-4 text-sky-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-sky-600">
            {summary.under_investigation_complaints ?? "—"}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Field teams active</div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Resolved</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-emerald-600">
            {summary.resolved_complaints ?? "—"}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Verified closed</div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Hotspot Clusters</span>
            <MapPin className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-slate-900">
            {summary.active_clusters ?? "—"}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Geo + category groups</div>
        </div>

        <div className="rounded-2xl bg-white border border-slate-200 p-4 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Duplicate Signals</span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-2xl font-extrabold text-indigo-700">
            {summary.independent_corroboration_links ?? 0}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {summary.repeat_same_user_flags ?? 0} same-user repeats excluded
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: "overview", label: "Charts & Hotspot Map" },
          { id: "priorities", label: `Priority & Root Causes (${clusters.length})` },
          { id: "duplicates", label: `Similar & Duplicates (${pairs.length})` },
          { id: "complaints", label: `Manage Complaints (${complaints.length})` },
          { id: "evidence", label: `External Evidence (${evidence.items?.length || 0})` },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2 rounded-xl text-sm font-semibold transition ${
              activeTab === tab.id
                ? "bg-indigo-600 text-white shadow-sm"
                : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* TAB 1: OVERVIEW CHARTS & MAP */}
      {activeTab === "overview" && (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            {/* Category Chart */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Complaints by Category
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dashboard?.category_breakdown || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="label_en" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Most Affected Localities */}
            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900 mb-4">
                Most Affected Bhopal Localities
              </h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={(dashboard?.top_localities || []).slice(0, 7)}
                    layout="vertical"
                    margin={{ left: 20 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                    <YAxis
                      type="category"
                      dataKey="locality"
                      width={130}
                      tick={{ fontSize: 11 }}
                    />
                    <Tooltip />
                    <Bar dataKey="unresolved" stackId="a" fill="#f59e0b" name="Unresolved" />
                    <Bar dataKey="resolved" stackId="a" fill="#10b981" name="Resolved" />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Geographic Hotspot Map + Time Trend */}
          <div className="grid lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 rounded-2xl bg-white border border-slate-200 p-5 shadow-sm">
              <div className="flex items-center justify-between flex-wrap gap-2 mb-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Bhopal Geographic Grievance Hotspots (OpenStreetMap)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Circle size reflects complaint concentration; color reflects priority tier (Red = Critical, Orange = High).
                  </p>
                </div>
              </div>
              <BhopalMap
                hotspots={dashboard?.hotspots || []}
                complaints={complaints}
                onSelectCluster={(cid) => navigate(`/clusters/${cid}`)}
              />
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm flex flex-col">
              <h2 className="text-base font-bold text-slate-900 mb-2">
                Daily Complaint Trend
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Temporal clustering window across incident dates.
              </p>
              <div className="flex-1 min-h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={dashboard?.daily_trend || []}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis dataKey="date" tick={{ fontSize: 10 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Area
                      type="monotone"
                      dataKey="complaints"
                      stroke="#4f46e5"
                      fill="#e0e7ff"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRIORITY RANKINGS & ROOT-CAUSE HYPOTHESES */}
      {activeTab === "priorities" && (
        <div className="space-y-5">
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-sm text-amber-900">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <strong>Transparency Notice:</strong> Root-cause statements below are{" "}
              <strong>unverified AI hypotheses</strong> synthesized from complaint patterns and local context.
              Municipal officers must perform the suggested field verification checks before confirming root causes.
            </div>
          </div>

          <div className="space-y-4">
            {clusters.map((cl, idx) => (
              <div
                key={cl.cluster_id}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-900 text-white">
                        Rank #{idx + 1}
                      </span>
                      <span className="font-mono text-xs text-slate-500">
                        {cl.cluster_id}
                      </span>
                      <PriorityBadge tier={cl.priority_tier} score={cl.priority_score} />
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-slate-900">
                      {cl.locality} — <span className="capitalize">{cl.category}</span>
                    </h3>
                    <p className="text-xs text-slate-500">
                      {cl.zone} • {cl.complaint_count} total reports •{" "}
                      <b>{cl.independent_user_count} independent citizens</b>{" "}
                      ({cl.repeat_same_user_count} repeat by same citizen excluded) • Window:{" "}
                      {cl.date_range_start} to {cl.date_range_end}
                    </p>
                  </div>

                  <Link
                    to={`/clusters/${cl.cluster_id}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3.5 py-2 text-xs font-semibold"
                  >
                    Inspect Cluster & Complaints
                    <ExternalLink className="w-3.5 h-3.5" />
                  </Link>
                </div>

                {/* Priority Score Explanation */}
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700">
                  <b>AI Priority Explanation: </b>
                  {lang === "hi"
                    ? cl.priority_explanation_hi
                    : cl.priority_explanation_en}
                </div>

                {/* Root-cause hypotheses */}
                <div className="grid md:grid-cols-2 gap-3">
                  {(cl.root_cause_hypotheses || []).map((hyp) => (
                    <div
                      key={hyp.hypothesis_id}
                      className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <span className="text-[11px] font-bold uppercase tracking-wide text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                          Unverified Hypothesis
                        </span>
                        <span className="text-[11px] text-slate-500">{hyp.confidence}</span>
                      </div>
                      <div className="font-bold text-sm text-slate-900">
                        {lang === "hi" ? hyp.title_hi : hyp.title}
                      </div>
                      <p className="text-xs text-slate-600">{hyp.evidence_summary}</p>
                      <p className="text-[11px] text-amber-900 italic">
                        {lang === "hi" ? hyp.disclaimer_hi : hyp.disclaimer}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SIMILAR & DUPLICATE DETECTION */}
      {activeTab === "duplicates" && (
        <div className="space-y-4">
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 text-sm text-indigo-900 flex items-start gap-2.5">
            <CopyCheck className="w-5 h-5 text-indigo-600 shrink-0 mt-0.5" />
            <div>
              <strong>Duplicate vs. Independent Corroboration Logic:</strong> Our AI compares
              bilingual (English + Hindi) semantic vectors across complaints and cross-checks
              anonymized <code>citizen_hash</code> values. Same-citizen repeats are flagged so they
              don’t distort priority scores, while independent citizen matches raise cluster urgency.
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {pairs.map((p) => (
              <div
                key={p.pair_id}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      p.match_type === "repeat_same_user"
                        ? "bg-purple-50 text-purple-800 border-purple-200"
                        : "bg-emerald-50 text-emerald-800 border-emerald-200"
                    }`}
                  >
                    {p.match_type === "repeat_same_user"
                      ? "Repeat by Same Citizen"
                      : "Independent Citizen Corroboration"}
                  </span>
                  <span className="text-xs font-bold text-slate-700">
                    {p.similarity_percent}% Semantic Match • {p.distance_km} km
                  </span>
                </div>

                <div className="text-xs space-y-1.5 pt-1">
                  <div>
                    <Link
                      to={`/complaints/${p.complaint_a}`}
                      className="font-mono font-bold text-indigo-600 hover:underline"
                    >
                      {p.complaint_a}
                    </Link>{" "}
                    — <span className="text-slate-800">{p.title_a}</span>
                  </div>
                  <div>
                    <Link
                      to={`/complaints/${p.complaint_b}`}
                      className="font-mono font-bold text-indigo-600 hover:underline"
                    >
                      {p.complaint_b}
                    </Link>{" "}
                    — <span className="text-slate-800">{p.title_b}</span>
                  </div>
                </div>

                <p className="text-xs text-slate-600 pt-1">
                  {lang === "hi" ? p.reason_hi : p.reason_en}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: COMPLAINTS TABLE & LIVE STATUS MANAGEMENT */}
      {activeTab === "complaints" && (
        <div className="space-y-4">
          <div className="rounded-2xl bg-white border border-slate-200 p-4 flex flex-wrap gap-3 items-center">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                placeholder="Search ID, title, locality, citizen..."
                className="w-full rounded-xl border border-slate-300 pl-9 pr-3 py-2 text-sm"
              />
            </div>

            <select
              value={filters.category}
              onChange={(e) => setFilters({ ...filters, category: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Categories</option>
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <select
              value={filters.locality}
              onChange={(e) => setFilters({ ...filters, locality: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Localities</option>
              {localityOptions.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>

            <select
              value={filters.status}
              onChange={(e) => setFilters({ ...filters, status: e.target.value })}
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                  <tr>
                    <th className="px-4 py-3">ID & Date</th>
                    <th className="px-4 py-3">Grievance</th>
                    <th className="px-4 py-3">Locality</th>
                    <th className="px-4 py-3">Category / AI</th>
                    <th className="px-4 py-3">Priority</th>
                    <th className="px-4 py-3">Update Status</th>
                    <th className="px-4 py-3">Analyze</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {complaints.map((c) => (
                    <tr key={c.complaint_code} className="hover:bg-slate-50/70">
                      <td className="px-4 py-3 align-top">
                        <Link
                          to={`/complaints/${c.complaint_code}`}
                          className="font-mono text-xs font-bold text-indigo-600 hover:underline"
                        >
                          {c.complaint_code}
                        </Link>
                        <div className="text-[11px] text-slate-400">{c.incident_date}</div>
                        {c.is_demo && (
                          <span className="inline-block mt-1 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                            Demo
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 align-top max-w-xs">
                        <div className="font-semibold text-slate-900 line-clamp-2">
                          {c.title}
                        </div>
                        <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                          {c.citizen_name} • {c.similar_count} similar
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top text-xs text-slate-700">
                        <div className="font-medium">{c.locality}</div>
                        <div className="text-slate-400">{c.landmark}</div>
                      </td>
                      <td className="px-4 py-3 align-top text-xs">
                        <div className="capitalize font-semibold text-slate-800">
                          {c.category}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          AI: {c.ai_predicted_category} ({Math.round(c.ai_confidence * 100)}%)
                        </div>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <PriorityBadge tier={c.priority_tier} score={c.priority_score} />
                      </td>
                      <td className="px-4 py-3 align-top">
                        <select
                          disabled={updatingCode === c.complaint_code}
                          value={c.status}
                          onChange={(e) =>
                            handleStatusChange(c.complaint_code, e.target.value)
                          }
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Under Investigation">Under Investigation</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 align-top">
                        <Link
                          to={`/complaints/${c.complaint_code}`}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          Details
                          <ExternalLink className="w-3 h-3" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: EXTERNAL EVIDENCE MODULE */}
      {activeTab === "evidence" && (
        <div className="space-y-4">
          <div className="rounded-xl bg-slate-900 text-slate-100 p-4 text-sm flex items-start gap-3">
            <Newspaper className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            <div>
              <div className="font-bold">
                External Evidence Mode: {evidence.mode || "synthetic_demo_only"}
              </div>
              <p className="text-xs text-slate-300 mt-1">
                {lang === "hi" ? evidence.disclaimer_hi : evidence.disclaimer}
              </p>
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-4">
            {(evidence.items || []).map((item) => (
              <div
                key={item.evidence_id}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <span
                    className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                      item.is_synthetic_demo
                        ? "bg-amber-100 text-amber-900"
                        : "bg-emerald-100 text-emerald-900"
                    }`}
                  >
                    {item.is_synthetic_demo ? "Synthetic Demo Data" : "Live Public Feed"}
                  </span>
                  <span className="text-xs text-slate-500">
                    {item.locality} • {item.published_date}
                  </span>
                </div>
                <h3 className="font-bold text-sm text-slate-900">
                  {lang === "hi" ? item.title_hi : item.title}
                </h3>
                <p className="text-xs text-slate-600">
                  {lang === "hi" ? item.summary_hi : item.summary}
                </p>
                <div className="text-[11px] text-slate-400">
                  Source: {item.source_label}
                </div>
                {item.url && (
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Open Source <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

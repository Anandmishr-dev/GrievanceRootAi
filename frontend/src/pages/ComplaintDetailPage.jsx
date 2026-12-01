import React, { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Brain,
  AlertTriangle,
  Clock,
  CheckCircle2,
  MapPin,
} from "lucide-react";
import { api } from "../api";
import StatusBadge from "../components/StatusBadge";
import PriorityBadge from "../components/PriorityBadge";

export default function ComplaintDetailPage({ lang }) {
  const { complaintCode } = useParams();
  const [detail, setDetail] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [newStatus, setNewStatus] = useState("Pending");
  const [adminNotes, setAdminNotes] = useState("");
  const [saving, setSaving] = useState(false);

  const loadComplaintDetail = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await api.getComplaintDetail(complaintCode);
      setDetail(data);
      setNewStatus(data.status);
      setAdminNotes(data.admin_notes || "");
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [complaintCode]);

  useEffect(() => {
    loadComplaintDetail();
  }, [loadComplaintDetail]);

  const handleSaveStatus = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await api.updateComplaintStatus(complaintCode, {
        status: newStatus,
        admin_notes: adminNotes,
        updated_by: "Municipal Officer",
      });
      setDetail(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 text-sm text-slate-500">
        Loading complaint intelligence...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-12 space-y-4">
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-800">
          {error || "Complaint not found."}
        </div>
        <Link to="/admin" className="text-sm font-semibold text-indigo-600">
          &larr; Back to Admin Dashboard
        </Link>
      </div>
    );
  }

  const ai = detail.ai_classification_detail || {};
  const cluster = detail.cluster_summary;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <Link
          to="/admin"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-indigo-600 hover:text-indigo-800"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Admin Dashboard
        </Link>
        {detail.cluster_id && (
          <Link
            to={`/clusters/${detail.cluster_id}`}
            className="text-xs font-semibold bg-indigo-50 text-indigo-700 px-3 py-1.5 rounded-lg hover:bg-indigo-100"
          >
            View Cluster {detail.cluster_id} &rarr;
          </Link>
        )}
      </div>

      {/* Main Grievance Card */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-sm font-bold text-indigo-700">
            {detail.complaint_code}
          </span>
          <StatusBadge status={detail.status} />
          <PriorityBadge tier={detail.priority_tier} score={detail.priority_score} />
          {detail.is_demo && (
            <span className="text-xs px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-medium">
              Synthetic Bhopal Demo
            </span>
          )}
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900">
          {detail.title}
        </h1>
        <p className="text-sm text-slate-700 leading-relaxed">{detail.description}</p>

        <div className="grid sm:grid-cols-4 gap-3 pt-2 text-xs text-slate-600">
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-slate-400">Locality & Zone</div>
            <div className="font-semibold text-slate-800 mt-0.5">
              {detail.locality} ({detail.zone})
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-slate-400">Landmark</div>
            <div className="font-semibold text-slate-800 mt-0.5">
              {detail.landmark || "—"}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-slate-400">Incident Date</div>
            <div className="font-semibold text-slate-800 mt-0.5">
              {detail.incident_date}
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <div className="text-slate-400">Coordinates (Geocoded)</div>
            <div className="font-semibold text-slate-800 mt-0.5 flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 text-indigo-500" />
              {detail.latitude}, {detail.longitude}
            </div>
          </div>
        </div>
      </div>

      {/* AI Classification & Admin Status Action */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-3">
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <Brain className="w-4 h-4 text-indigo-600" />
            AI Classification Explanation
          </h2>
          <div className="text-xs text-slate-600">
            User Selected Category: <b className="capitalize">{detail.category}</b> • AI
            Predicted: <b className="capitalize">{ai.predicted_category}</b> (
            {Math.round((ai.confidence || 0) * 100)}% confidence)
          </div>
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-3.5 text-xs text-indigo-950 space-y-1.5">
            <p>
              <b>EN:</b> {ai.explanation_en}
            </p>
            <p>
              <b>HI:</b> {ai.explanation_hi}
            </p>
          </div>
          {cluster && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs text-slate-700">
              <b>Priority Score Breakdown: </b>
              {lang === "hi"
                ? cluster.priority_explanation_hi
                : cluster.priority_explanation_en}
            </div>
          )}
        </div>

        <form
          onSubmit={handleSaveStatus}
          className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Update Resolution Status
          </h2>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Status
            </label>
            <select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="Pending">Pending</option>
              <option value="Under Investigation">Under Investigation</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">
              Inspection / Officer Notes
            </label>
            <textarea
              rows={3}
              value={adminNotes}
              onChange={(e) => setAdminNotes(e.target.value)}
              placeholder="Add field verification findings or action taken..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 text-sm font-semibold"
          >
            {saving ? "Saving..." : "Save Status Update"}
          </button>
        </form>
      </div>

      {/* Similar & Duplicate Matches */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-3">
        <h2 className="text-base font-bold text-slate-900">
          Similar & Duplicate Complaints ({detail.similar_complaints?.length || 0})
        </h2>
        {(detail.similar_complaints || []).length === 0 ? (
          <p className="text-sm text-slate-500">
            No strong semantic duplicates found for this complaint yet.
          </p>
        ) : (
          <div className="grid md:grid-cols-2 gap-3">
            {detail.similar_complaints.map((m) => (
              <div
                key={m.complaint_code}
                className="rounded-xl border border-slate-200 p-4 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    to={`/complaints/${m.complaint_code}`}
                    className="font-mono font-bold text-indigo-600 hover:underline"
                  >
                    {m.complaint_code}
                  </Link>
                  <span
                    className={`px-2 py-0.5 rounded-full font-semibold ${
                      m.match_type === "repeat_same_user"
                        ? "bg-purple-100 text-purple-800"
                        : m.match_type === "independent_corroboration"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {m.match_type === "repeat_same_user"
                      ? "Repeat (Same Citizen)"
                      : m.match_type === "independent_corroboration"
                      ? "Independent Citizen"
                      : "Related Pattern"}
                  </span>
                </div>
                <div className="font-semibold text-slate-900">{m.title}</div>
                <div className="text-slate-500">
                  {m.locality} • {m.similarity_percent}% similarity • {m.distance_km} km
                </div>
                <p className="text-slate-600">
                  {lang === "hi" ? m.reason_hi : m.reason_en}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Root-Cause Hypotheses from Cluster */}
      {cluster && (
        <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              Possible Root Causes (Unverified Hypotheses)
            </h2>
            <span className="text-xs text-slate-500">Cluster: {cluster.cluster_id}</span>
          </div>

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
                <div className="pt-1">
                  <div className="font-semibold text-slate-800">
                    Recommended Verification Steps:
                  </div>
                  <ul className="list-disc pl-4 mt-1 space-y-0.5 text-slate-600">
                    {(lang === "hi" ? h.verification_steps_hi : h.verification_steps).map(
                      (s, i) => (
                        <li key={i}>{s}</li>
                      )
                    )}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Status Timeline */}
      <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900 mb-3 flex items-center gap-2">
          <Clock className="w-4 h-4 text-indigo-600" />
          Audit & Status History
        </h2>
        <div className="space-y-3 border-l-2 border-indigo-200 pl-4">
          {(detail.status_logs || []).map((log) => (
            <div key={log.id} className="text-xs">
              <div className="flex items-center gap-2">
                <StatusBadge status={log.status} />
                <span className="text-slate-400">
                  {new Date(log.created_at).toLocaleString()} • {log.updated_by}
                </span>
              </div>
              <p className="mt-1 text-slate-600">{log.note}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

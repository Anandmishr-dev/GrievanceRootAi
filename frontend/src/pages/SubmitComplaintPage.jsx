import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  Sparkles,
  Send,
  CheckCircle2,
  Copy,
  AlertCircle,
  ArrowRight,
  Info,
} from "lucide-react";
import { api } from "../api";
import { CATEGORY_LABELS, TRANSLATIONS } from "../i18n";

const DEFAULT_CATEGORIES = [
  "water",
  "roads",
  "electricity",
  "sanitation",
  "drainage",
  "public safety",
  "other",
];

export default function SubmitComplaintPage({ lang, setLang }) {
  const t = TRANSLATIONS[lang].submit;
  const [localities, setLocalities] = useState([]);
  const [form, setForm] = useState({
    language: lang,
    category: "water",
    title: "",
    description: "",
    locality: "Kolar Road",
    landmark: "",
    incident_date: new Date().toISOString().slice(0, 10),
    citizen_name: "",
    citizen_contact: "",
  });

  const [preview, setPreview] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [created, setCreated] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setForm((prev) => ({ ...prev, language: lang }));
  }, [lang]);

  useEffect(() => {
    api
      .getMeta()
      .then((meta) => setLocalities(meta.localities || []))
      .catch(() => {});
  }, []);

  const handlePreviewAI = async () => {
    if (!form.description.trim() || form.description.trim().length < 5) {
      setError("Please enter a short description first to preview AI classification.");
      return;
    }
    setError("");
    try {
      const res = await api.previewClassification({
        title: form.title,
        description: form.description,
        user_category: form.category,
      });
      setPreview(res);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleFillDemo = () => {
    setError("");
    setPreview(null);
    if (lang === "hi") {
      setForm((prev) => ({
        ...prev,
        language: "hi",
        category: "water",
        title: "कोलार रोड सेक्टर B में 3 दिनों से गंदा और बदबूदार पानी आ रहा है",
        description:
          "पिछले तीन दिनों से सुबह नल में मटमैला और बदबूदार पानी आ रहा है। नर्मदा पाइपलाइन के पास सीवेज रिसाव की आशंका है। बच्चों और बुजुर्गों को पीने के पानी की भारी समस्या हो रही है।",
        locality: "Kolar Road",
        landmark: "Banjari Mandir Lane",
        citizen_name: "Demo Evaluator (Hindi)",
        citizen_contact: "evaluator-hi@demo.local",
      }));
    } else {
      setForm((prev) => ({
        ...prev,
        language: "en",
        category: "water",
        title: "Muddy and foul-smelling tap water in Kolar Road for 3 days",
        description:
          "Morning tap water supply near Banjari Mandir Lane has been muddy with a strong sewage odor for the past 3 days. Multiple households suspect pipeline cross-contamination near the main valve.",
        locality: "Kolar Road",
        landmark: "Banjari Mandir Lane",
        citizen_name: "Demo Evaluator",
        citizen_contact: "evaluator@demo.local",
      }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await api.createComplaint({
        ...form,
        citizen_name: form.citizen_name.trim() || "Anonymous Citizen",
      });
      setCreated(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const copyId = () => {
    if (!created?.complaint_code) return;
    navigator.clipboard?.writeText(created.complaint_code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (created) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="rounded-2xl bg-white border border-emerald-200 shadow-sm p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <div className="h-10 w-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div className="flex-1">
              <h1 className="text-xl font-bold text-slate-900">
                {form.language === "hi"
                  ? "शिकायत सफलतापूर्वक दर्ज हो गई!"
                  : "Complaint Registered & Analyzed!"}
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                {form.language === "hi"
                  ? "अपनी शिकायत की स्थिति देखने के लिए इस विशिष्ट आईडी को सुरक्षित रखें:"
                  : "Save your unique Complaint ID to track progress anytime:"}
              </p>

              <div className="mt-4 flex flex-wrap items-center gap-3">
                <span className="px-4 py-2 rounded-xl bg-slate-900 text-white font-mono text-lg font-bold tracking-wide">
                  {created.complaint_code}
                </span>
                <button
                  type="button"
                  onClick={copyId}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {copied ? "Copied!" : "Copy ID"}
                </button>
              </div>
            </div>
          </div>

          {/* AI Triage Result */}
          <div className="mt-6 rounded-xl bg-indigo-50/70 border border-indigo-200 p-4 space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                AI Triage Analysis
              </span>
              <span className="text-xs font-semibold text-indigo-900">
                Predicted: {created.ai_predicted_category} (
                {Math.round((created.ai_confidence || 0) * 100)}% confidence)
              </span>
            </div>
            <p className="text-sm text-slate-700">{created.ai_explanation}</p>
            <div className="text-xs text-slate-600 pt-1">
              Cluster: <b>{created.cluster_id}</b> • Priority Score:{" "}
              <b>
                {created.priority_score}/100 ({created.priority_tier})
              </b>{" "}
              • Similar Reports Found: <b>{created.similar_count}</b>
            </div>
          </div>

          {/* Bilingual Citizen Instructions */}
          <div className="mt-5 grid sm:grid-cols-2 gap-4">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <div className="text-xs font-bold text-slate-700 mb-2">
                Next Steps (English)
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                {(created.instructions?.en || []).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-4">
              <div className="text-xs font-bold text-slate-700 mb-2">
                अगले कदम (हिन्दी)
              </div>
              <ul className="list-disc pl-4 space-y-1 text-xs text-slate-600">
                {(created.instructions?.hi || []).map((line, i) => (
                  <li key={i}>{line}</li>
                ))}
              </ul>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              to={`/complaints/${created.complaint_code}`}
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2.5 text-sm font-semibold"
            >
              View Full AI Analysis
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 px-4 py-2.5 text-sm font-semibold"
            >
              View in Admin Dashboard
            </Link>
            <button
              type="button"
              onClick={() => {
                setCreated(null);
                setPreview(null);
                setForm((f) => ({ ...f, title: "", description: "", landmark: "" }));
              }}
              className="inline-flex items-center gap-2 rounded-xl text-sm font-semibold text-indigo-600 hover:text-indigo-800 px-3 py-2"
            >
              Submit Another Complaint
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-10">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
            {t.title}
          </h1>
          <p className="mt-2 text-sm text-slate-600">{t.subtitle}</p>
        </div>
        <button
          type="button"
          onClick={handleFillDemo}
          className="inline-flex items-center gap-1.5 self-start rounded-xl border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 px-3.5 py-2 text-xs font-semibold transition shrink-0"
        >
          <Sparkles className="w-3.5 h-3.5" />
          {lang === "hi" ? "डेमो शिकायत भरें" : "Try Demo Complaint"}
        </button>
      </div>

      {error && (
        <div className="mb-5 rounded-xl bg-rose-50 border border-rose-200 p-4 flex items-center gap-2.5 text-sm text-rose-800">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6"
      >
        <div className="grid sm:grid-cols-2 gap-5">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.languageLabel}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { code: "en", label: "English" },
                { code: "hi", label: "हिन्दी (Hindi)" },
              ].map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => {
                    setForm({ ...form, language: opt.code });
                    setLang(opt.code);
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-sm font-semibold transition ${
                    form.language === opt.code
                      ? "bg-indigo-600 text-white border-indigo-600"
                      : "bg-white text-slate-700 border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.categoryLabel}
            </label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {DEFAULT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat]?.[lang] || cat}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">
            {t.titleLabel}
          </label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder={t.titlePlaceholder}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2 mb-1.5">
            <label className="block text-sm font-semibold text-slate-700">
              {t.descLabel} *
            </label>
            <button
              type="button"
              onClick={handlePreviewAI}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              <Sparkles className="w-3.5 h-3.5" />
              {t.aiPreviewBtn}
            </button>
          </div>
          <textarea
            required
            minLength={10}
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder={t.descPlaceholder}
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {preview && (
          <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 text-sm">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <span className="font-bold text-indigo-900">
                AI Suggested Category: {preview.predicted_category} (
                {Math.round(preview.confidence * 100)}%)
              </span>
              {preview.predicted_category !== form.category && (
                <button
                  type="button"
                  onClick={() =>
                    setForm({ ...form, category: preview.predicted_category })
                  }
                  className="text-xs font-semibold bg-indigo-600 text-white px-2.5 py-1 rounded-lg"
                >
                  Apply "{preview.predicted_category}"
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-indigo-800">
              {form.language === "hi"
                ? preview.explanation_hi
                : preview.explanation_en}
            </p>
          </div>
        )}

        <div className="grid sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.localityLabel} *
            </label>
            <select
              value={form.locality}
              onChange={(e) => setForm({ ...form, locality: e.target.value })}
              className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              {(localities.length
                ? localities.map((l) => l.name)
                : [
                    "Kolar Road",
                    "MP Nagar",
                    "Arera Colony",
                    "Old Bhopal (Chowk Bazaar)",
                    "Jahangirabad",
                    "Shahpura",
                    "Habibganj (Rani Kamalapati)",
                    "TT Nagar",
                    "Bairagarh (Sant Hirdaram Nagar)",
                    "Ayodhya Nagar",
                    "Govindpura",
                    "Saket Nagar",
                  ]
              ).map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.landmarkLabel}
            </label>
            <input
              type="text"
              value={form.landmark}
              onChange={(e) => setForm({ ...form, landmark: e.target.value })}
              placeholder={t.landmarkPlaceholder}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.dateLabel} *
            </label>
            <input
              type="date"
              required
              value={form.incident_date}
              onChange={(e) =>
                setForm({ ...form, incident_date: e.target.value })
              }
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.nameLabel}
            </label>
            <input
              type="text"
              value={form.citizen_name}
              onChange={(e) =>
                setForm({ ...form, citizen_name: e.target.value })
              }
              placeholder="e.g., Ananya Sharma"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1.5">
              {t.contactLabel}
            </label>
            <input
              type="text"
              value={form.citizen_contact}
              onChange={(e) =>
                setForm({ ...form, citizen_contact: e.target.value })
              }
              placeholder="e.g., 98260xxxxx or email"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            <p className="mt-1 text-[11px] text-slate-500 flex items-start gap-1">
              <Info className="w-3.5 h-3.5 shrink-0 mt-0.5 text-slate-400" />
              <span>{t.contactHelp}</span>
            </p>
          </div>
        </div>

        <div className="pt-2">
          <button
            type="submit"
            disabled={submitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white px-6 py-3 text-sm font-semibold shadow-sm transition"
          >
            <Send className="w-4 h-4" />
            {submitting ? t.submitting : t.submitBtn}
          </button>
        </div>
      </form>
    </div>
  );
}

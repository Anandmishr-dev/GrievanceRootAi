import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  Brain,
  FileText,
  MapPin,
  Search,
  ShieldAlert,
  Users,
  CheckCircle2,
} from "lucide-react";
import { api } from "../api";
import { TRANSLATIONS } from "../i18n";
import PriorityBadge from "../components/PriorityBadge";

export default function LandingPage({ lang }) {
  const t = TRANSLATIONS[lang];
  const [dashboard, setDashboard] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .getDashboard(true)
      .then(setDashboard)
      .catch((err) => setError(err.message));
  }, []);

  const summary = dashboard?.summary;
  const topClusters = dashboard?.priority_rankings?.slice(0, 3) || [];

  return (
    <div className="space-y-12 pb-16">
      {/* Hero */}
      <section className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 border border-indigo-400/30 px-3.5 py-1 text-xs font-semibold text-indigo-200 mb-5">
              <Brain className="w-3.5 h-3.5" />
              {t.hero.badge}
            </span>
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight">
              {t.hero.title}
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-300 leading-relaxed">
              {t.hero.subtitle}
            </p>

            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/submit"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 hover:bg-indigo-400 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-950/50 transition"
              >
                <FileText className="w-4 h-4" />
                {t.hero.ctaSubmit}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/admin"
                className="inline-flex items-center gap-2 rounded-xl bg-white text-slate-900 hover:bg-slate-100 px-5 py-3 text-sm font-semibold transition"
              >
                <MapPin className="w-4 h-4 text-indigo-600" />
                {t.hero.ctaAdmin}
              </Link>
              <Link
                to="/track"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-600 bg-slate-800/70 hover:bg-slate-800 px-5 py-3 text-sm font-semibold text-slate-100 transition"
              >
                <Search className="w-4 h-4" />
                {t.hero.ctaTrack}
              </Link>
            </div>
          </div>

          {/* Live DB Snapshot */}
          <div className="mt-12 grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <div className="text-xs text-slate-400">
                {lang === "hi" ? "कुल दर्ज शिकायतें" : "Total Complaints in DB"}
              </div>
              <div className="mt-1 text-2xl font-bold">
                {summary ? summary.total_complaints : "—"}
              </div>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <div className="text-xs text-slate-400">
                {lang === "hi" ? "सक्रिय क्लस्टर" : "Active AI Clusters"}
              </div>
              <div className="mt-1 text-2xl font-bold text-indigo-300">
                {summary ? summary.active_clusters : "—"}
              </div>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <div className="text-xs text-slate-400">
                {lang === "hi" ? "स्वतंत्र पुष्टि लिंक" : "Independent Corroborations"}
              </div>
              <div className="mt-1 text-2xl font-bold text-amber-300">
                {summary ? summary.independent_corroboration_links : "—"}
              </div>
            </div>
            <div className="rounded-2xl bg-white/5 border border-white/10 p-4">
              <div className="text-xs text-slate-400">
                {lang === "hi" ? "निस्तारित शिकायतें" : "Resolved Complaints"}
              </div>
              <div className="mt-1 text-2xl font-bold text-emerald-300">
                {summary ? summary.resolved_complaints : "—"}
              </div>
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-xl bg-rose-500/20 border border-rose-400/40 px-4 py-3 text-sm text-rose-100">
              Backend connection notice: {error}
            </div>
          )}
        </div>
      </section>

      {/* Core Capabilities */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid md:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <div className="h-10 w-10 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center mb-4">
              <Users className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {lang === "hi"
                ? "दोहराव बनाम स्वतंत्र पुष्टि"
                : "Duplicate vs. Independent Citizens"}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {lang === "hi"
                ? "AI एक ही नागरिक की दोहराई गई शिकायत को अलग चिह्नित करता है ताकि प्राथमिकता स्कोर केवल वास्तविक स्वतंत्र नागरिकों के आधार पर बढ़े।"
                : "Semantic TF-IDF + bilingual Hindi/English concept matching flags same-user repeat submissions separately from independent citizen corroboration."}
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <div className="h-10 w-10 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center mb-4">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {lang === "hi"
                ? "पारदर्शी संभावित मूल कारण"
                : "Unverified Root-Cause Hypotheses"}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {lang === "hi"
                ? "प्रत्येक मूल-कारण परिकल्पना के साथ प्रमाण और फील्ड जांच के चरण दिखाए जाते हैं — किसी अनुमान को तथ्य नहीं माना जाता।"
                : "Every root-cause card is explicitly marked as an unverified AI hypothesis with supporting complaint IDs and field inspection steps."}
            </p>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
            <div className="h-10 w-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-4">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              {lang === "hi"
                ? "द्विभाषी (हिंदी + अंग्रेज़ी) पोर्टल"
                : "Bilingual Citizen Portal & Tracking"}
            </h2>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {lang === "hi"
                ? "नागरिक बिना लॉगिन के हिंदी या अंग्रेज़ी में शिकायत दर्ज कर सकते हैं और अपनी विशिष्ट आईडी से स्थिति ट्रैक कर सकते हैं।"
                : "Publicly accessible without mandatory login. Citizens receive a unique GRV ID and localized Hindi/English next-step instructions."}
            </p>
          </div>
        </div>
      </section>

      {/* Live Priority Clusters Preview */}
      {topClusters.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {lang === "hi"
                  ? "शीर्ष प्राथमिकता वाले भोपाल हॉटस्पॉट"
                  : "Top Live Priority Clusters (Bhopal DB)"}
              </h2>
              <p className="text-sm text-slate-500">
                {lang === "hi"
                  ? "गंभीरता, स्वतंत्र नागरिकों की संख्या, लंबित अवधि और फैलाव के आधार पर गणना।"
                  : "Ranked dynamically by severity, independent citizens affected, duration, geographic spread, and evidence."}
              </p>
            </div>
            <Link
              to="/admin"
              className="text-sm font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
            >
              {lang === "hi" ? "पूरा डैशबोर्ड" : "Open Full Dashboard"}
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid md:grid-cols-3 gap-5">
            {topClusters.map((cl) => (
              <Link
                key={cl.cluster_id}
                to={`/clusters/${cl.cluster_id}`}
                className="rounded-2xl bg-white border border-slate-200 p-5 shadow-sm hover:border-indigo-300 hover:shadow transition block"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                    {cl.category}
                  </span>
                  <PriorityBadge tier={cl.priority_tier} score={cl.priority_score} />
                </div>
                <h3 className="mt-2 text-base font-bold text-slate-900">
                  {cl.locality}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {cl.complaint_count} complaints • {cl.independent_user_count} independent citizens
                </p>
                {cl.root_cause_hypotheses?.[0] && (
                  <div className="mt-3 rounded-lg bg-amber-50/70 border border-amber-200/80 p-2.5 text-xs text-amber-900">
                    <span className="font-semibold">Hypothesis (Unverified): </span>
                    {lang === "hi"
                      ? cl.root_cause_hypotheses[0].title_hi
                      : cl.root_cause_hypotheses[0].title}
                  </div>
                )}
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

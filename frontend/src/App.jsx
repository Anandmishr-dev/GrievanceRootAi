import React, { useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import Navbar from "./components/Navbar";
import ErrorBoundary from "./components/ErrorBoundary";
import LandingPage from "./pages/LandingPage";
import SubmitComplaintPage from "./pages/SubmitComplaintPage";
import TrackComplaintPage from "./pages/TrackComplaintPage";
import AdminDashboardPage from "./pages/AdminDashboardPage";
import ComplaintDetailPage from "./pages/ComplaintDetailPage";
import ClusterDetailPage from "./pages/ClusterDetailPage";

export default function App() {
  const [lang, setLang] = useState("en");

  return (
    <ErrorBoundary>
    <BrowserRouter>
      <div className="min-h-screen flex flex-col bg-slate-50">
        <Navbar lang={lang} setLang={setLang} />
        <main className="flex-1">
          <Routes>
            <Route path="/" element={<LandingPage lang={lang} />} />
            <Route
              path="/submit"
              element={<SubmitComplaintPage lang={lang} setLang={setLang} />}
            />
            <Route path="/track" element={<TrackComplaintPage lang={lang} />} />
            <Route path="/admin" element={<AdminDashboardPage lang={lang} />} />
            <Route
              path="/complaints/:complaintCode"
              element={<ComplaintDetailPage lang={lang} />}
            />
            <Route
              path="/clusters/:clusterId"
              element={<ClusterDetailPage lang={lang} />}
            />
          </Routes>
        </main>
        <footer className="border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500 px-4">
          GrievanceRoot AI — Bilingual Civic Grievance Intelligence Platform (Open-Source Stack: React, Vite, FastAPI, Leaflet, Recharts)
        </footer>
      </div>
    </BrowserRouter>
    </ErrorBoundary>
  );
}

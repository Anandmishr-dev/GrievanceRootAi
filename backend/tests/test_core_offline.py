import hashlib
import os
import sqlite3
import sys
import tempfile
import unittest
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(BACKEND_DIR))

from app.ai_engine import (  # noqa: E402
    analyze_similar_and_duplicates,
    build_citizen_instructions,
    build_clusters,
    classify_complaint,
)
from app.evidence import search_evidence  # noqa: E402
from app.locations import resolve_bhopal_location  # noqa: E402


def make_citizen_hash(identifier: str) -> str:
    clean = (identifier or "anonymous").strip().lower()
    return hashlib.sha256(f"grv-bhopal-salt:{clean}".encode("utf-8")).hexdigest()[:16]


class TestGrievanceRootCoreWorkflow(unittest.TestCase):
    def setUp(self):
        self.db_fd, self.db_path = tempfile.mkstemp(suffix=".db")
        self.conn = sqlite3.connect(self.db_path)
        self.conn.row_factory = sqlite3.Row
        self.conn.executescript(
            """
            CREATE TABLE complaints (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_code TEXT UNIQUE NOT NULL,
                citizen_name TEXT NOT NULL,
                citizen_hash TEXT NOT NULL,
                language TEXT NOT NULL,
                category TEXT NOT NULL,
                ai_predicted_category TEXT NOT NULL,
                ai_confidence REAL NOT NULL,
                ai_explanation TEXT NOT NULL,
                title TEXT NOT NULL,
                description TEXT NOT NULL,
                locality TEXT NOT NULL,
                landmark TEXT NOT NULL,
                zone TEXT NOT NULL,
                latitude REAL NOT NULL,
                longitude REAL NOT NULL,
                incident_date TEXT NOT NULL,
                status TEXT NOT NULL,
                admin_notes TEXT NOT NULL DEFAULT '',
                is_demo INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE complaint_status_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                complaint_id INTEGER NOT NULL,
                status TEXT NOT NULL,
                note TEXT NOT NULL,
                updated_by TEXT NOT NULL,
                FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
            );
            """
        )

    def tearDown(self):
        self.conn.close()
        os.close(self.db_fd)
        if os.path.exists(self.db_path):
            os.remove(self.db_path)

    def _insert_complaint(
        self,
        code: str,
        citizen_id: str,
        language: str,
        category: str,
        title: str,
        description: str,
        locality: str,
        landmark: str,
        incident_date: date,
        status: str = "Pending",
        is_demo: bool = False,
    ) -> int:
        loc = resolve_bhopal_location(locality, landmark)
        ai = classify_complaint(description=description, title=title, user_category=category)
        cur = self.conn.cursor()
        cur.execute(
            """
            INSERT INTO complaints (
                complaint_code, citizen_name, citizen_hash, language, category,
                ai_predicted_category, ai_confidence, ai_explanation, title, description,
                locality, landmark, zone, latitude, longitude, incident_date, status, is_demo
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                code,
                "Test Citizen",
                make_citizen_hash(citizen_id),
                language,
                category,
                ai["predicted_category"],
                ai["confidence"],
                ai["explanation_hi"] if language == "hi" else ai["explanation_en"],
                title,
                description,
                loc["locality"],
                landmark,
                loc["zone"],
                loc["latitude"],
                loc["longitude"],
                str(incident_date),
                status,
                1 if is_demo else 0,
            ),
        )
        cid = cur.lastrowid
        cur.execute(
            "INSERT INTO complaint_status_logs (complaint_id, status, note, updated_by) VALUES (?, ?, ?, ?)",
            (cid, status, "Created in test", "Citizen Portal"),
        )
        self.conn.commit()
        return cid

    def _fetch_all_dicts(self):
        rows = self.conn.execute("SELECT * FROM complaints ORDER BY id ASC").fetchall()
        return [dict(r) for r in rows]

    def test_end_to_end_bilingual_classification_duplicates_clustering_and_root_causes(self):
        today = datetime.now(timezone.utc).date()

        # 1. Citizen A (English) submits Kolar Road water contamination complaint
        self._insert_complaint(
            code="GRV-2026-2001",
            citizen_id="citizen-alpha",
            language="en",
            category="water",
            title="Muddy drinking water with foul odor in Kolar Road",
            description="Tap water supply has been muddy yellow with sewage smell for 4 days near Sarvadharam Sector B.",
            locality="Kolar Road",
            landmark="Sarvadharam Sector B Gate",
            incident_date=today - timedelta(days=5),
        )

        # 2. Citizen A repeats the same complaint (same citizen_hash!)
        self._insert_complaint(
            code="GRV-2026-2002",
            citizen_id="citizen-alpha",
            language="en",
            category="water",
            title="Repeat: Still getting muddy tap water in Kolar Road",
            description="Same Sarvadharam Sector B tap water is still muddy with foul smell today.",
            locality="Kolar Road",
            landmark="Sarvadharam Sector B Gate",
            incident_date=today - timedelta(days=2),
        )

        # 3. Independent Citizen B submits in HINDI (cross-lingual semantic match!)
        self._insert_complaint(
            code="GRV-2026-2003",
            citizen_id="citizen-beta",
            language="hi",
            category="water",
            title="कोलार रोड में गंदा और बदबूदार पानी आ रहा है",
            description="कोलार रोड सेक्टर बी में नल से मटमैला और बदबूदार पानी आ रहा है। पाइपलाइन रिसाव की आशंका है।",
            locality="कोलार रोड",
            landmark="Lalita Nagar Stop",
            incident_date=today - timedelta(days=1),
        )

        # 4. Separate MP Nagar road potholes complaint
        self._insert_complaint(
            code="GRV-2026-2004",
            citizen_id="citizen-gamma",
            language="en",
            category="roads",
            title="Deep potholes on MP Nagar Zone 2 main road",
            description="Waterlogged craters and broken asphalt near Zone 2 coaching hub causing skids.",
            locality="MP Nagar",
            landmark="Zone 2 Coaching Lane",
            incident_date=today - timedelta(days=3),
        )

        records = self._fetch_all_dicts()
        self.assertEqual(len(records), 4)

        # Verify Hindi complaint classified as water and geocoded to canonical "Kolar Road"
        hindi_rec = next(r for r in records if r["complaint_code"] == "GRV-2026-2003")
        self.assertEqual(hindi_rec["ai_predicted_category"], "water")
        self.assertEqual(hindi_rec["locality"], "Kolar Road")

        # Verify duplicate vs independent user distinction
        per_matches, pairs = analyze_similar_and_duplicates(records)
        kolar_matches_for_2001 = per_matches[records[0]["id"]]
        match_types_by_code = {m["complaint_code"]: m["match_type"] for m in kolar_matches_for_2001}
        self.assertEqual(match_types_by_code.get("GRV-2026-2002"), "repeat_same_user")
        self.assertEqual(match_types_by_code.get("GRV-2026-2003"), "independent_corroboration")

        # Verify clusters, priority ranking, and unverified root-cause hypotheses
        clusters, _ = build_clusters(records)
        kolar_cluster = next(cl for cl in clusters if cl["locality"] == "Kolar Road")
        self.assertEqual(kolar_cluster["complaint_count"], 3)
        self.assertEqual(kolar_cluster["independent_user_count"], 2)  # 3 complaints, 2 unique citizens
        self.assertEqual(kolar_cluster["repeat_same_user_count"], 1)
        self.assertGreater(kolar_cluster["priority_score"], 50)
        self.assertFalse(kolar_cluster["root_cause_hypotheses"][0]["is_verified"])

        # Verify bilingual citizen instructions
        instr = build_citizen_instructions("water", "Pending", "GRV-2026-2003")
        self.assertGreaterEqual(len(instr["en"]), 2)
        self.assertGreaterEqual(len(instr["hi"]), 2)

        # Verify synthetic evidence transparency
        ev = search_evidence(locality="Kolar Road", category="water")
        self.assertEqual(ev["mode"], "synthetic_demo_only")
        self.assertTrue(all(item["is_synthetic_demo"] for item in ev["items"]))
        self.assertTrue(all(item["url"] is None for item in ev["items"]))

    def test_full_42_bhopal_demo_dataset_analytics(self):
        from app.seed import _build_demo_records

        anchor = datetime.now(timezone.utc).date()
        demo_recs = _build_demo_records(anchor)
        self.assertEqual(len(demo_recs), 42)

        for rec in demo_recs:
            self._insert_complaint(
                code=rec["code"],
                citizen_id=rec["citizen_id"],
                language=rec["lang"],
                category=rec["category"],
                title=rec["title"],
                description=rec["description"],
                locality=rec["locality"],
                landmark=rec["landmark"],
                incident_date=anchor - timedelta(days=rec["days_ago"]),
                status=rec["status"],
                is_demo=True,
            )

        records = self._fetch_all_dicts()
        self.assertEqual(len(records), 42)

        clusters, _ = build_clusters(records)
        self.assertGreaterEqual(len(clusters), 10)

        kolar_water = next(
            cl for cl in clusters if cl["locality"] == "Kolar Road" and cl["category"] == "water"
        )
        self.assertEqual(kolar_water["complaint_count"], 7)
        self.assertEqual(kolar_water["independent_user_count"], 6)
        self.assertEqual(kolar_water["repeat_same_user_count"], 1)

        _, pairs = analyze_similar_and_duplicates(records)
        match_types = {p["match_type"] for p in pairs}
        self.assertIn("repeat_same_user", match_types)
        self.assertIn("independent_corroboration", match_types)

        for cl in clusters:
            for hyp in cl["root_cause_hypotheses"]:
                self.assertFalse(hyp["is_verified"])


if __name__ == "__main__":
    unittest.main(verbosity=2)

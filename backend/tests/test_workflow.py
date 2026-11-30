import os
import tempfile
from datetime import date

# Use an isolated temporary SQLite DB for automated tests
TEST_DB = os.path.join(tempfile.gettempdir(), "grievanceroot_test.db")
if os.path.exists(TEST_DB):
    os.remove(TEST_DB)
os.environ["DATABASE_URL"] = f"sqlite:///{TEST_DB.replace(os.sep, '/')}"
os.environ["SEED_DEMO_DATA"] = "true"
os.environ["ENABLE_LIVE_EVIDENCE"] = "false"

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402


def test_full_grievance_workflow():
    with TestClient(app) as client:
        # 1. Health check
        health = client.get("/health")
        assert health.status_code == 200
        hdata = health.json()
        assert hdata["status"] == "ok"
        assert hdata["total_complaints"] >= 40

        # 2. Dashboard reflects actual DB records
        dash = client.get("/api/dashboard")
        assert dash.status_code == 200
        ddata = dash.json()
        assert ddata["summary"]["total_complaints"] >= 40
        assert len(ddata["priority_rankings"]) > 0
        assert len(ddata["hotspots"]) > 0
        assert len(ddata["duplicate_and_similar_pairs"]) > 0
        assert ddata["evidence"]["mode"] == "synthetic_demo_only"

        # Verify unverified hypothesis disclaimer exists
        first_cluster = ddata["priority_rankings"][0]
        assert len(first_cluster["root_cause_hypotheses"]) > 0
        assert first_cluster["root_cause_hypotheses"][0]["is_verified"] is False

        # 3. Submit new Hindi citizen complaint & verify classification + instructions
        hindi_payload = {
            "citizen_name": "Test Citizen Hindi",
            "citizen_contact": "9826011122",
            "language": "hi",
            "category": "water",
            "title": "कोलार रोड में नर्मदा पाइपलाइन रिसाव और गंदा पानी",
            "description": "पिछले तीन दिनों से कोलार रोड सेक्टर बी में नल से मटमैला और बदबूदार पानी आ रहा है।",
            "locality": "Kolar Road",
            "landmark": "Sarvadharam Sector B Gate",
            "incident_date": str(date.today()),
        }
        res_hi = client.post("/api/complaints", json=hindi_payload)
        assert res_hi.status_code == 201
        created_hi = res_hi.json()
        assert created_hi["complaint_code"].startswith("GRV-")
        assert created_hi["ai_predicted_category"] == "water"
        assert len(created_hi["instructions"]["hi"]) >= 2
        assert len(created_hi["instructions"]["en"]) >= 2
        assert len(created_hi["similar_complaints"]) >= 1

        # 4. Submit same-user repeat vs independent user complaint
        repeat_payload = {
            **hindi_payload,
            "title": "कोलार रोड सेक्टर बी में फिर से गंदा पानी",
            "description": "उसी स्थान पर आज भी मटमैला और बदबूदार पानी आ रहा है।",
        }
        res_rep = client.post("/api/complaints", json=repeat_payload)
        assert res_rep.status_code == 201
        rep_detail = res_rep.json()
        match_types = {m["match_type"] for m in rep_detail["similar_complaints"]}
        assert "repeat_same_user" in match_types
        assert "independent_corroboration" in match_types

        # 5. Track complaint by unique ID and update status via Admin endpoint
        code = created_hi["complaint_code"]
        track = client.get(f"/api/complaints/{code}")
        assert track.status_code == 200
        assert track.json()["status"] == "Pending"

        upd = client.patch(
            f"/api/complaints/{code}/status",
            json={
                "status": "Under Investigation",
                "admin_notes": "Field team dispatched for chlorine test.",
                "updated_by": "Evaluator Test",
            },
        )
        assert upd.status_code == 200
        assert upd.json()["status"] == "Under Investigation"
        assert len(upd.json()["status_logs"]) == 2

        # 6. Cluster detail endpoint
        cluster_id = created_hi["cluster_id"]
        cl_res = client.get(f"/api/clusters/{cluster_id}")
        assert cl_res.status_code == 200
        assert code in cl_res.json()["cluster"]["complaint_codes"]

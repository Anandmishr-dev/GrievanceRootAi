const envBase = import.meta.env.VITE_API_BASE_URL?.trim();
export const API_BASE_URL =
  envBase && envBase.length > 0
    ? envBase.replace(/\/+$/, "")
    : import.meta.env.DEV
    ? "http://localhost:8000"
    : "";

async function request(path, options = {}) {
  if (!API_BASE_URL) {
    throw new Error(
      "VITE_API_BASE_URL is not configured. Set it in your Vercel / environment variables to point to your FastAPI backend."
    );
  }

  const url = `${API_BASE_URL}${path}`;
  const res = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail)) {
        message = data.detail.map((d) => d.msg || JSON.stringify(d)).join("; ");
      }
    } catch {
      // keep default status message
    }
    throw new Error(message);
  }

  return res.json();
}

export const api = {
  getHealth: () => request("/health"),
  getMeta: () => request("/api/meta"),
  getDashboard: (includeDemo = true) =>
    request(`/api/dashboard?include_demo=${includeDemo ? "true" : "false"}`),
  listComplaints: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "" && v !== "all") {
        query.set(k, String(v));
      }
    });
    if (params.include_demo === false) {
      query.set("include_demo", "false");
    }
    const qs = query.toString();
    return request(`/api/complaints${qs ? `?${qs}` : ""}`);
  },
  createComplaint: (payload) =>
    request("/api/complaints", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  previewClassification: (payload) =>
    request("/api/complaints/classify-preview", {
      method: "POST",
      body: JSON.stringify(payload),
    }),
  getComplaintDetail: (code) =>
    request(`/api/complaints/${encodeURIComponent(code.trim().toUpperCase())}`),
  updateComplaintStatus: (code, payload) =>
    request(`/api/complaints/${encodeURIComponent(code.trim().toUpperCase())}/status`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    }),
  getClusterDetail: (clusterId) =>
    request(`/api/clusters/${encodeURIComponent(clusterId)}`),
  getEvidence: (locality, category) => {
    const q = new URLSearchParams();
    if (locality) q.set("locality", locality);
    if (category) q.set("category", category);
    return request(`/api/evidence?${q.toString()}`);
  },
  resetDemoData: () =>
    request("/api/demo/reset", {
      method: "POST",
    }),
};

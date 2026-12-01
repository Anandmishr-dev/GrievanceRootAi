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
  const response = await fetch(url, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });

  if (!response.ok) {
    let message = `Request failed (${response.status})`;
    try {
      const data = await response.json();
      if (typeof data.detail === "string") {
        message = data.detail;
      } else if (Array.isArray(data.detail)) {
        message = data.detail
          .map((detailItem) => detailItem.msg || JSON.stringify(detailItem))
          .join("; ");
      }
    } catch {
      // Keep default HTTP status message when error body is not JSON
    }
    throw new Error(message);
  }

  return response.json();
}

export const api = {
  getHealth: () => request("/health"),
  getMeta: () => request("/api/meta"),
  getDashboard: (includeDemo = true) =>
    request(`/api/dashboard?include_demo=${includeDemo ? "true" : "false"}`),
  listComplaints: (params = {}) => {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "" && value !== "all") {
        query.set(key, String(value));
      }
    });
    if (params.include_demo === false) {
      query.set("include_demo", "false");
    }
    const queryString = query.toString();
    return request(`/api/complaints${queryString ? `?${queryString}` : ""}`);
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
    const queryParams = new URLSearchParams();
    if (locality) queryParams.set("locality", locality);
    if (category) queryParams.set("category", category);
    return request(`/api/evidence?${queryParams.toString()}`);
  },
  resetDemoData: () =>
    request("/api/demo/reset", {
      method: "POST",
    }),
};

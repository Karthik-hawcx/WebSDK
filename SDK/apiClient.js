// Lightweight fetch wrapper for the v1 auth flow endpoints
// Exposes: APIClient with start, selectMethod, sendEvent

export class APIClient {
  constructor({ baseUrl, relyingParty, projectId, apiKey, defaultHeaders } = {}) {
    if (!baseUrl) throw new Error("baseUrl is required");
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.relyingParty = relyingParty || ""; // e.g. https://example.com
    this.projectId = projectId || undefined; // if gateway requires X-Project-ID
    this.apiKey = apiKey || undefined; // if gateway/API requires API key header
    this.defaultHeaders = Object.assign(
      { "Content-Type": "application/json" },
      defaultHeaders || {}
    );
  }

  _headers() {
    const headers = { ...this.defaultHeaders };
    if (this.relyingParty) headers["X-Relying-Party"] = this.relyingParty;
    if (this.projectId) headers["X-Project-ID"] = this.projectId;
    if (this.apiKey) headers["X-API-Key"] = this.apiKey;
    return headers;
  }

  async _post(path, body) {
    const res = await fetch(`${this.baseUrl}${path}`, {
      method: "POST",
      headers: this._headers(),
      body: JSON.stringify(body || {}),
      credentials: "include",
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const err = new Error(data?.detail || `HTTP ${res.status}`);
      err.status = res.status;
      err.body = data;
      throw err;
    }
    return data;
  }

  // POST /auth/start
  async start({ flow_type, context }) {
    return this._post(`/v1/auth/start`, { flow_type, context });
  }

  // POST /auth/method
  async selectMethod({ session_id, method, context }) {
    return this._post(`/v1/auth/method`, { session_id, method, context: context || {} });
  }

  // POST /auth/event
  async sendEvent({ session_id, event_type, data, context }) {
    return this._post(`/v1/auth/event`, { session_id, event_type, data: data || {}, context: context || {} });
  }
}

export default APIClient;



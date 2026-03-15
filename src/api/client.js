function buildQuery(params = {}) {
  const search = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== "" && value !== "全部") {
      search.set(key, value);
    }
  });
  const query = search.toString();
  return query ? `?${query}` : "";
}

async function request(path, options = {}) {
  const response = await fetch(path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
    ...options,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.message || "请求失败。");
  }
  return data;
}

export const apiClient = {
  health() {
    return request("/api/health");
  },
  adminLogin(payload) {
    return request("/api/admin/login", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  fetchRules(filters = {}) {
    return request(`/api/rules${buildQuery(filters)}`);
  },
  fetchRule(id) {
    return request(`/api/rules/${id}`);
  },
  createRule(payload) {
    return request("/api/rules", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateRule(id, payload) {
    return request(`/api/rules/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteRule(id) {
    return request(`/api/rules/${id}`, {
      method: "DELETE",
    });
  },
  uploadKnowledgeAttachment(payload) {
    return request("/api/knowledge-attachments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  fetchKnowledgeDocs(filters = {}) {
    return request(`/api/knowledge-docs${buildQuery(filters)}`);
  },
  fetchKnowledgeDoc(id) {
    return request(`/api/knowledge-docs/${id}`);
  },
  createKnowledgeDoc(payload) {
    return request("/api/knowledge-docs", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateKnowledgeDoc(id, payload) {
    return request(`/api/knowledge-docs/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteKnowledgeDoc(id) {
    return request(`/api/knowledge-docs/${id}`, {
      method: "DELETE",
    });
  },
  fetchModelChannels(filters = {}) {
    return request(`/api/model-channels${buildQuery(filters)}`);
  },
  createModelChannel(payload) {
    return request("/api/model-channels", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateModelChannel(id, payload) {
    return request(`/api/model-channels/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  testModelChannel(id, payload = {}) {
    return request(`/api/model-channels/${id}/test`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  deleteModelChannel(id) {
    return request(`/api/model-channels/${id}`, {
      method: "DELETE",
    });
  },
  fetchModelRuntimeSettings() {
    return request("/api/model-runtime-settings");
  },
  updateModelRuntimeSettings(payload) {
    return request("/api/model-runtime-settings", {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  verifyModelRuntimeChat(payload = {}) {
    return request("/api/model-runtime-settings/verify-chat", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  fetchAgentDeployments(filters = {}) {
    return request(`/api/agent-deployments${buildQuery(filters)}`);
  },
  createAgentDeployment(payload) {
    return request("/api/agent-deployments", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateAgentDeployment(id, payload) {
    return request(`/api/agent-deployments/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteAgentDeployment(id) {
    return request(`/api/agent-deployments/${id}`, {
      method: "DELETE",
    });
  },
  fetchAuditLogs(filters = {}) {
    return request(`/api/audit-logs${buildQuery(filters)}`);
  },
  updateAuditLog(id, payload) {
    return request(`/api/audit-logs/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  fetchRiskItems(filters = {}) {
    return request(`/api/risk-items${buildQuery(filters)}`);
  },
  createRiskItem(payload) {
    return request("/api/risk-items", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateRiskItem(id, payload) {
    return request(`/api/risk-items/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteRiskItem(id) {
    return request(`/api/risk-items/${id}`, {
      method: "DELETE",
    });
  },
  fetchIntegrations(filters = {}) {
    return request(`/api/integrations${buildQuery(filters)}`);
  },
  createIntegration(payload) {
    return request("/api/integrations", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },
  updateIntegration(id, payload) {
    return request(`/api/integrations/${id}`, {
      method: "PUT",
      body: JSON.stringify(payload),
    });
  },
  deleteIntegration(id) {
    return request(`/api/integrations/${id}`, {
      method: "DELETE",
    });
  },
};

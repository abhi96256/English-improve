const API_BASE = '/api';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(options.headers || {}),
    },
    ...options,
  });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const err = await res.json();
      if (err.detail) message = err.detail;
    } catch {
      // ignore
    }
    throw new Error(message);
  }
  return res.json();
}

export const api = {
  // Documents
  listDocuments: () => request('/documents'),
  uploadDocument: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return request('/documents/upload', { method: 'POST', body: fd });
  },
  getDocument: (id) => request(`/documents/${id}`),
  getDocumentPage: (id, page) => request(`/documents/${id}/page/${page}`),
  updateProgress: (id, data) =>
    request(`/documents/${id}/progress`, { method: 'PATCH', body: JSON.stringify(data) }),
  addBookmark: (id, data) =>
    request(`/documents/${id}/bookmarks`, { method: 'POST', body: JSON.stringify(data) }),
  deleteBookmark: (id, bookmarkId) =>
    request(`/documents/${id}/bookmarks/${bookmarkId}`, { method: 'DELETE' }),
  addHighlight: (id, data) =>
    request(`/documents/${id}/highlights`, { method: 'POST', body: JSON.stringify(data) }),
  deleteHighlight: (id, highlightId) =>
    request(`/documents/${id}/highlights/${highlightId}`, { method: 'DELETE' }),
  searchDocument: (id, q) => request(`/documents/${id}/search?q=${encodeURIComponent(q)}`),
  deleteDocument: (id) => request(`/documents/${id}`, { method: 'DELETE' }),

  // Dictionary
  lookupWord: (word, context = '') =>
    request(
      `/dictionary/${encodeURIComponent(word)}${context ? `?context=${encodeURIComponent(context)}` : ''}`
    ),

  // TTS
  synthesizeTTS: (text, accent = 'us', speed = 1.0) =>
    request('/tts', { method: 'POST', body: JSON.stringify({ text, accent, speed }) }),

  // Vocabulary
  listVocabulary: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set('status', params.status);
    if (params.q) qs.set('q', params.q);
    const query = qs.toString() ? `?${qs.toString()}` : '';
    return request(`/vocabulary${query}`);
  },
  getDailyRevision: (limit = 15) => request(`/vocabulary/revision?limit=${limit}`),
  addVocabulary: (data) =>
    request('/vocabulary', { method: 'POST', body: JSON.stringify(data) }),
  updateVocabulary: (id, data) =>
    request(`/vocabulary/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  deleteVocabulary: (id) => request(`/vocabulary/${id}`, { method: 'DELETE' }),

  // Progress
  getDashboardProgress: () => request('/progress/dashboard'),
  logReadingTime: (documentId, secondsRead) =>
    request('/progress/reading-time', {
      method: 'POST',
      body: JSON.stringify({ document_id: documentId, seconds_read: secondsRead }),
    }),
  logSpeakingAttempt: (data) =>
    request('/progress/speaking', { method: 'POST', body: JSON.stringify(data) }),

  // Settings
  getSettings: () => request('/settings'),
  updateSettings: (data) =>
    request('/settings', { method: 'PATCH', body: JSON.stringify(data) }),

  // AI Conversation
  getConversationScenarios: () => request('/conversation/scenarios'),
  getRandomPrompt: () => request('/conversation/random-prompt'),
  getWordHelp: (q) => request(`/conversation/word-help?q=${encodeURIComponent(q)}`),
  sendConversationTurn: (data) =>
    request('/conversation/turn', { method: 'POST', body: JSON.stringify(data) }),
};

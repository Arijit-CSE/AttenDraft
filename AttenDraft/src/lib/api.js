// Thin fetch wrapper for the AttenDraft ASP.NET API.
// Error bodies vary by controller: { message }, a bare JSON string, ProblemDetails (errors{}), or empty (404/403).
const API_URL = (import.meta.env.VITE_API_URL || '').replace(/^http:\/\/(?!localhost(?=:|\/|$)|127\.0\.0\.1(?=:|\/|$))/i, 'https://');
const BASE = import.meta.env.DEV ? '' : API_URL.replace(/\/$/, '');
const KEY = 'attendraft.session';

export const getSession = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || null; } catch { return null; } };
export const setSession = (s) => (s ? sessionStorage.setItem(KEY, JSON.stringify(s)) : sessionStorage.removeItem(KEY));

export class ApiError extends Error {
  constructor(status, message, fieldErrors = {}) { super(message); this.status = status; this.fieldErrors = fieldErrors; }
}

const FALLBACK = {
  400: 'The request was not accepted. Please check the details and try again.',
  401: 'Your session has ended. Please sign in again.',
  403: 'You do not have permission to do that.',
  404: 'We could not find what you were looking for.',
  409: 'That conflicts with existing data.',
  429: 'Too many attempts. Please wait a moment and try again.',
};

async function toError(res) {
  let body = null;
  const text = await res.text().catch(() => '');
  if (text) { try { body = JSON.parse(text); } catch { body = text; } }
  const fieldErrors = {};
  let message = '';
  if (typeof body === 'string') message = body;
  else if (body && typeof body === 'object') {
    if (body.errors) for (const [k, v] of Object.entries(body.errors)) fieldErrors[k.replace(/^\$\./, '').replace(/^./, (c) => c.toLowerCase())] = Array.isArray(v) ? v[0] : String(v);
    message = body.message || (Object.keys(fieldErrors).length ? Object.values(fieldErrors)[0] : '') || body.title || '';
  }
  if (!message) message = FALLBACK[res.status] || (res.status >= 500 ? 'Something went wrong on our side. Please try again.' : 'Request failed.');
  return new ApiError(res.status, message, fieldErrors);
}

async function request(method, path, { body, form, auth = true, blob = false } = {}) {
  const headers = {}; const s = getSession();
  if (auth && s?.token) headers.Authorization = `Bearer ${s.token}`;
  let payload;
  if (form) payload = form; else if (body !== undefined) { headers['Content-Type'] = 'application/json'; payload = JSON.stringify(body); }
  let res;
  try { res = await fetch(BASE + path, { method, headers, body: payload }); }
  catch { throw new ApiError(0, 'Cannot reach the server. Check your connection and that the API is running.'); }
  if (!res.ok) {
    if (res.status === 401 && auth && s?.token) window.dispatchEvent(new CustomEvent('attendraft:unauthorized'));
    throw await toError(res);
  }
  if (blob) return { blob: await res.blob(), name: /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(res.headers.get('content-disposition') || '')?.[1] };
  if (res.status === 204) return null;
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

export const qs = (o = {}) => {
  const p = new URLSearchParams();
  Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString(); return s ? `?${s}` : '';
};

export const api = {
  get: (p, o) => request('GET', p, o),
  post: (p, body, o) => request('POST', p, { body, ...o }),
  put: (p, body, o) => request('PUT', p, { body, ...o }),
  del: (p, o) => request('DELETE', p, o),
  form: (method, p, form) => request(method, p, { form }),
  // Authenticated file download (Excel / PDF): the browser cannot attach the bearer header to a plain link.
  async download(path, fallbackName) {
    const { blob, name } = await request('GET', path, { blob: true });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: name || fallbackName });
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
  },
  // Open a PDF in a new tab. The tab is opened synchronously so popup blockers allow it.
  async openPdf(path) {
    const w = window.open('', '_blank');
    try {
      const { blob } = await request('GET', path, { blob: true });
      const url = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
      if (w) w.location.href = url; else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (e) { w?.close(); throw e; }
  },
};

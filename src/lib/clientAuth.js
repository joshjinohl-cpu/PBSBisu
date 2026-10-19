"use client";

export function authHeaders(headers = {}) {
  if (typeof window === "undefined") return headers;
  const token = window.localStorage.getItem("token");
  return token ? { ...headers, Authorization: `Bearer ${token}` } : headers;
}

// Attach the application session only to this application's API, never external services.
export function appFetch(input, init = {}) {
  if (typeof window === 'undefined') return fetch(input, init);
  const url = new URL(typeof input === 'string' ? input : input.url, window.location.origin);
  if (url.origin !== window.location.origin || !url.pathname.startsWith('/api/')) return fetch(input, init);
  const headers = new Headers(init.headers);
  const token = window.localStorage.getItem('token');
  if (token && !headers.has('Authorization')) headers.set('Authorization', `Bearer ${token}`);
  return fetch(input, { ...init, headers });
}

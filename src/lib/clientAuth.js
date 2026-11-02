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
  if (token) headers.set('Authorization', `Bearer ${token}`);
  const request = input instanceof Request ? new Request(input, { ...init, headers }) : input;
  return fetch(request, { ...init, headers }).then(response => {
    if (response.status === 401) {
      for (const key of ['token', 'user', 'userRole', 'user_id']) window.localStorage.removeItem(key);
      if (window.location.pathname.startsWith('/dashboard')) window.location.replace('/signin');
    }
    return response;
  });
}

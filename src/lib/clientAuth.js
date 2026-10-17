"use client";

export function authHeaders(headers = {}) {
  if (typeof window === "undefined") return headers;
  const token = window.localStorage.getItem("token");
  return token ? { ...headers, Authorization: `Bearer ${token}` } : headers;
}

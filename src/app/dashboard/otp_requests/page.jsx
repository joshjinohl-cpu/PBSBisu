"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  Eye,
  FilterX,
  History,
  RefreshCcw,
  Search,
  ShieldAlert,
  Users,
} from "lucide-react";
import { appFetch, authHeaders } from "@/lib/clientAuth";
import "./otp_requests.styles.css";

const REQUEST_EXPIRY_MS = 24 * 60 * 60 * 1000;

const PASSWORD_CHARACTERS = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function createTemporaryPassword() {
  const randomValues = new Uint8Array(12);
  window.crypto.getRandomValues(randomValues);
  return Array.from(randomValues, value => PASSWORD_CHARACTERS[value % PASSWORD_CHARACTERS.length]).join("");
}

function formatDate(value) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
}

function normalizeStatus(request) {
  if (request.status === "Pending" && new Date(request.requested_at).getTime() + REQUEST_EXPIRY_MS <= Date.now()) {
    return "Expired";
  }
  return request.status;
}

function getUniqueUserRequests(requests) {
  const users = new Map();
  for (const request of requests) {
    const key = String(request.user_id);
    const existing = users.get(key);
    if (!existing) {
      users.set(key, { ...request, records: [request] });
    } else {
      existing.records.push(request);
      if (new Date(request.requested_at).getTime() > new Date(existing.requested_at).getTime()) {
        Object.assign(existing, request, { records: existing.records });
      }
    }
  }

  return Array.from(users.values(), user => ({
    ...user,
    status: normalizeStatus(user),
    attempt_count: user.records.length,
    records: user.records.sort((a, b) => new Date(a.requested_at) - new Date(b.requested_at)),
  }));
}

export default function OtpRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("latest");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [resolving, setResolving] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    try {
      const response = await appFetch("/api/admin/otp-requests", { headers: authHeaders() });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to fetch password reset requests.");
      if (!Array.isArray(data)) throw new Error("The password reset request response was invalid.");
      setRequests(data);
    } catch (error) {
      console.error("Error fetching password reset requests:", error);
      setErrorMessage(error.message || "Failed to load password reset requests.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  const uniqueRequests = useMemo(() => getUniqueUserRequests(requests), [requests]);
  const filteredRequests = useMemo(() => {
    const search = searchTerm.trim().toLowerCase();
    return uniqueRequests
      .filter(request => !statusFilter || request.status === statusFilter)
      .filter(request => !search || request.email.toLowerCase().includes(search))
      .sort((a, b) => {
        const difference = new Date(b.requested_at).getTime() - new Date(a.requested_at).getTime();
        return sortOrder === "latest" ? difference : -difference;
      });
  }, [uniqueRequests, searchTerm, statusFilter, sortOrder]);

  const stats = useMemo(() => ({
    total: uniqueRequests.length,
    pending: uniqueRequests.filter(request => request.status === "Pending").length,
    resolved: uniqueRequests.filter(request => request.status === "Resolved").length,
    expired: uniqueRequests.filter(request => request.status === "Expired").length,
  }), [uniqueRequests]);

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("");
    setSortOrder("latest");
  };

  const handleView = (request) => {
    setSelectedRequest(request);
    setNewPassword(createTemporaryPassword());
    setErrorMessage("");
  };

  const handleResolve = async () => {
    if (!selectedRequest || newPassword.length < 8) {
      setErrorMessage("Temporary password must be at least 8 characters.");
      return;
    }

    setResolving(true);
    setErrorMessage("");
    setSuccessMessage("");
    try {
      const response = await appFetch("/api/admin/resolve-otp", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ requestId: selectedRequest.id, newPassword }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || "Failed to resolve password reset request.");
      setSuccessMessage(data.message || "Password reset request resolved.");
      setSelectedRequest(null);
      await fetchRequests();
    } catch (error) {
      console.error("Error resolving password reset request:", error);
      setErrorMessage(error.message || "Failed to process the password reset request.");
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="otp-section">
      <header className="otp-header">
        <div>
          <h2 className="otp-title">Password Reset Requests</h2>
          <p className="otp-subtitle">Review and manage user password reset requests.</p>
        </div>
        <button className="refresh-btn" onClick={fetchRequests} disabled={loading}>
          <RefreshCcw size={16} className={loading ? "spin" : ""} />
          Refresh
        </button>
      </header>

      {errorMessage && (
        <div className="otp-notice otp-notice-error" role="alert">
          <ShieldAlert size={18} />
          <span>{errorMessage}</span>
          <button type="button" aria-label="Dismiss error" onClick={() => setErrorMessage("")}>×</button>
        </div>
      )}
      {successMessage && (
        <div className="otp-notice otp-notice-success" role="status">
          <CheckCircle2 size={18} />
          <span>{successMessage}</span>
          <button type="button" aria-label="Dismiss notification" onClick={() => setSuccessMessage("")}>×</button>
        </div>
      )}

      <section className="otp-stats" aria-label="Password reset request statistics">
        <article className="otp-stat-card">
          <span className="otp-stat-icon"><Users size={19} /></span>
          <div><p>Total Unique Users</p><strong>{stats.total}</strong></div>
        </article>
        <article className="otp-stat-card">
          <span className="otp-stat-icon otp-stat-pending"><Clock3 size={19} /></span>
          <div><p>Pending Requests</p><strong>{stats.pending}</strong></div>
        </article>
        <article className="otp-stat-card">
          <span className="otp-stat-icon otp-stat-resolved"><CheckCircle2 size={19} /></span>
          <div><p>Resolved Requests</p><strong>{stats.resolved}</strong></div>
        </article>
        <article className="otp-stat-card">
          <span className="otp-stat-icon otp-stat-expired"><History size={19} /></span>
          <div><p>Expired Requests</p><strong>{stats.expired}</strong></div>
        </article>
      </section>

      <section className="otp-toolbar" aria-label="Search and filter requests">
        <label className="otp-search">
          <Search size={18} aria-hidden="true" />
          <input
            type="search"
            placeholder="Search email address..."
            value={searchTerm}
            onChange={event => setSearchTerm(event.target.value)}
          />
        </label>
        <label className="otp-select-label">
          <span>Status</span>
          <select value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option value="Pending">Pending</option>
            <option value="Resolved">Resolved</option>
            <option value="Expired">Expired</option>
          </select>
        </label>
        <label className="otp-select-label">
          <span>Sort by</span>
          <select value={sortOrder} onChange={event => setSortOrder(event.target.value)}>
            <option value="latest">Latest request</option>
            <option value="oldest">Oldest request</option>
          </select>
        </label>
        <button
          className="otp-reset-filters"
          onClick={resetFilters}
          disabled={!searchTerm && !statusFilter && sortOrder === "latest"}
        >
          <FilterX size={16} />
          Reset filters
        </button>
      </section>

      <section className="otp-table-card">
        <div className="otp-table-heading">
          <div>
            <h3>Requests</h3>
            <span>{filteredRequests.length} shown · {uniqueRequests.length} unique users</span>
          </div>
        </div>
        <div className="otp-table-wrap">
          <table className="otp-table">
            <thead>
              <tr>
                <th>Email Address</th>
                <th>Last Requested</th>
                <th>Attempts*</th>
                <th>Status</th>
                <th className="otp-actions-column">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && requests.length === 0 ? (
                <tr><td colSpan={5} className="otp-empty"><RefreshCcw size={21} className="spin" />Loading requests...</td></tr>
              ) : filteredRequests.length ? filteredRequests.map(request => (
                <tr key={request.user_id}>
                  <td className="otp-email">{request.email}</td>
                  <td>{formatDate(request.requested_at)}</td>
                  <td><span className="otp-attempt-count">{request.attempt_count}</span></td>
                  <td><span className={`otp-status otp-status-${request.status.toLowerCase()}`}>{request.status}</span></td>
                  <td className="otp-actions-column">
                    <button className="otp-view-button" onClick={() => handleView(request)}>
                      <Eye size={16} /> View Details
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="otp-empty">
                    {requests.length ? "No requests match your search or filters." : "There are no password reset requests yet."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <p className="otp-data-note">*Attempts count the request records currently returned by the existing API. Repeated updates to one record are not available in its data.</p>
      </section>

      {selectedRequest && (
        <div
          className="otp-modal-overlay"
          onClick={event => event.target === event.currentTarget && !resolving && setSelectedRequest(null)}
        >
          <section className="otp-modal" role="dialog" aria-modal="true" aria-labelledby="otp-modal-title">
            <div className="otp-modal-header">
              <div>
                <h3 id="otp-modal-title">Password Reset Details</h3>
                <p>User information and request records currently available.</p>
              </div>
              <button className="otp-modal-x" onClick={() => !resolving && setSelectedRequest(null)} aria-label="Close details">×</button>
            </div>

            <div className="otp-detail-grid">
              <div><span>Email address</span><strong>{selectedRequest.email}</strong></div>
              <div><span>User ID</span><strong>{selectedRequest.user_id}</strong></div>
              <div>
                <span>Current request status</span>
                <strong><span className={`otp-status otp-status-${selectedRequest.status.toLowerCase()}`}>{selectedRequest.status}</span></strong>
              </div>
              <div><span>Attempts*</span><strong>{selectedRequest.attempt_count}</strong></div>
              <div><span>Last requested</span><strong>{formatDate(selectedRequest.requested_at)}</strong></div>
            </div>

            <div className="otp-history">
              <h4><History size={17} /> Available Request Records</h4>
              {selectedRequest.records.length ? (
                <ol>
                  {selectedRequest.records.map((record, index) => (
                    <React.Fragment key={record.id}>
                      <li>
                        <span className="otp-history-dot" />
                        <div>
                          <strong>{index === 0 ? "Request submitted" : "Another request record"}</strong>
                          <time dateTime={record.requested_at}>{formatDate(record.requested_at)}</time>
                        </div>
                      </li>
                      {record.resolved_at && (
                        <li>
                          <span className="otp-history-dot otp-history-dot-resolved" />
                          <div>
                            <strong>Password reset resolved</strong>
                            <time dateTime={record.resolved_at}>{formatDate(record.resolved_at)}</time>
                          </div>
                        </li>
                      )}
                    </React.Fragment>
                  ))}
                </ol>
              ) : <p className="otp-history-empty">No request records are available.</p>}
              <p className="otp-history-note">The existing API does not include an audit log, so this timeline only shows request records and resolution dates it returns.</p>
            </div>

            {selectedRequest.status === "Pending" && (
              <div className="otp-issue-password">
                <label htmlFor="temporary-password">Set Temporary Password</label>
                <input
                  id="temporary-password"
                  type="text"
                  value={newPassword}
                  onChange={event => setNewPassword(event.target.value)}
                  minLength={8}
                  autoComplete="new-password"
                />
              </div>
            )}

            <div className="otp-modal-actions">
              <button className="otp-close-button" onClick={() => setSelectedRequest(null)} disabled={resolving}>Close</button>
              {selectedRequest.status === "Pending" && (
                <button className="otp-resolve-button" onClick={handleResolve} disabled={resolving}>
                  {resolving ? "Processing..." : "Send Email & Resolve"}
                </button>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

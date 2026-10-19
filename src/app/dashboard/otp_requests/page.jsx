"use client";
import { appFetch } from "@/lib/clientAuth";

import React, { useState, useEffect } from "react";
import { Search, RefreshCcw, Eye } from "lucide-react";
import { authHeaders } from "@/lib/clientAuth";
import "./otp_requests.styles.css";

export default function OtpRequestsPage() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [resolving, setResolving] = useState(false);

  const fetchRequests = async () => {
    setLoading(true);
    try {
      const res = await appFetch("/api/admin/otp-requests", { headers: authHeaders() });
      if (res.ok) {
        const data = await res.json();
        setRequests(data);
      } else {
        console.error("Failed to fetch OTP requests");
      }
    } catch (error) {
      console.error("Error fetching requests:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRequests();
  }, []);

  const filteredRequests = requests.filter(req => 
    req.email.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleView = (req) => {
    setSelectedRequest(req);
    // Generate a random 8 character string for convenience
    setNewPassword(Math.random().toString(36).slice(-8)); 
    setIsModalOpen(true);
  };

  const handleResolve = async () => {
    if (!newPassword) {
      alert("Please provide a new password.");
      return;
    }
    setResolving(true);
    try {
      const res = await appFetch("/api/admin/resolve-otp", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          requestId: selectedRequest.id,
          newPassword: newPassword,
        }),
      });
      
      const data = await res.json();
      
      if (res.ok) {
        alert("Success: " + data.message);
        setRequests(requests.map(r => 
          r.id === selectedRequest.id ? { ...r, status: "Resolved" } : r
        ));
        setIsModalOpen(false);
      } else {
        alert("Error: " + data.message);
      }
    } catch (error) {
      console.error(error);
      alert("Failed to process request. Check console for details.");
    } finally {
      setResolving(false);
    }
  };

  return (
    <div className="otp-section">
      <div className="otp-header">
        <div>
          <h2 className="otp-title">
            Password Reset Requests
            <span className="count-pill">{filteredRequests.length}</span>
          </h2>
          <p className="otp-subtitle">Review password reset requests and issue temporary passwords.</p>
        </div>
        <button className="refresh-btn" onClick={fetchRequests} disabled={loading}>
          <RefreshCcw size={16} className={loading ? "spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="otp-controls">
        <div className="search-box">
          <Search size={18} />
          <input 
            type="text" 
            placeholder="Search email address..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
      </div>

      <div className="table-card">
        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: "var(--color-text-muted)" }}>
            <RefreshCcw size={24} className="spin" style={{ margin: '0 auto 1rem', display: 'block', color: "var(--color-purple)" }} />
            <p>Loading requests...</p>
          </div>
        ) : (
          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Email Address</th>
                  <th>Requested At</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredRequests.length > 0 ? (
                  filteredRequests.map(req => (
                    <tr key={req.id}>
                      <td style={{ fontWeight: 500 }}>{req.email}</td>
                      <td style={{ color: "var(--color-text-muted)" }}>
                        {new Date(req.requested_at).toLocaleString(undefined, {
                          year: 'numeric', month: 'short', day: 'numeric',
                          hour: '2-digit', minute: '2-digit'
                        })}
                      </td>
                      <td>
                        <span className={`status-badge ${req.status === 'Pending' ? 'status-pending' : 'status-resolved'}`}>
                          {req.status}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <button 
                          className="btn-view"
                          onClick={() => handleView(req)}
                        >
                          <Eye size={16} /> View
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} className="empty-row">
                      No OTP requests found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {isModalOpen && selectedRequest && (
        <div className="modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="modal-box" onClick={e => e.stopPropagation()}>
            <h3 className="modal-title">Password Reset Request</h3>
            <p className="modal-subtitle">Review password recovery request information.</p>
            
            <div className="modal-detail-row">
              <span className="modal-detail-label">Email Address</span>
              <span className="modal-detail-value">{selectedRequest.email}</span>
            </div>
            
            <div className="modal-detail-row">
              <span className="modal-detail-label">Requested At</span>
              <span className="modal-detail-value">
                {new Date(selectedRequest.requested_at).toLocaleString()}
              </span>
            </div>
            
            <div className="modal-detail-row">
              <span className="modal-detail-label">Status</span>
              <span className="modal-detail-value">
                <span className={`status-badge ${selectedRequest.status === 'Pending' ? 'status-pending' : 'status-resolved'}`}>
                  {selectedRequest.status}
                </span>
              </span>
            </div>

            <div className="modal-detail-row" style={{ flexDirection: 'column', alignItems: 'flex-start', borderBottom: 'none' }}>
              <span className="modal-detail-label" style={{ marginBottom: '0.5rem' }}>Set Temporary Password</span>
              {selectedRequest.status === 'Pending' ? (
                <input 
                  type="text" 
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  style={{ 
                    width: '100%', padding: '0.75rem', borderRadius: '0.5rem', 
                    border: "1px solid var(--color-border)", fontFamily: 'monospace', fontSize: '1.1rem'
                  }}
                  placeholder="Type new password here..."
                />
              ) : (
                <span className="modal-detail-value" style={{ fontFamily: 'monospace', fontSize: '1.1rem', letterSpacing: '0.1em' }}>
                  ••••••••
                </span>
              )}
            </div>

            <div className="modal-actions">
              <button className="btn-close" onClick={() => setIsModalOpen(false)} disabled={resolving}>
                Close
              </button>
              {selectedRequest.status === 'Pending' && (
                <button className="btn-resolve" onClick={handleResolve} disabled={resolving}>
                  {resolving ? "Processing..." : "Send Email & Resolve"}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

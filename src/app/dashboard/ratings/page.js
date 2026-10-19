"use client";
import { appFetch } from "@/lib/clientAuth";

import { authHeaders } from "@/lib/clientAuth";
import React, { useEffect, useState } from "react";
import { Star, Search, Filter, RefreshCcw } from "lucide-react";
import { encodeOrderId } from "@/lib/hashOrderId";
import "./ratings.styles.css";

export default function RatingsPage() {
  const [ratings, setRatings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [starFilter, setStarFilter] = useState("all");

  useEffect(() => {
    fetchRatings();
  }, []);

  const fetchRatings = async () => {
    setLoading(true);
    try {
      const res = await appFetch("/api/ratings?admin=true", { headers: authHeaders() });
      if (!res.ok) throw new Error("Failed to fetch ratings");
      const data = await res.json();
      setRatings(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // Filter ratings by search (customer name/order id) and star count
  const filteredRatings = ratings.filter((r) => {
    const searchLow = searchQuery.toLowerCase();
    const customerName = r.users 
      ? [r.users.fname, r.users.lname].filter(Boolean).join(" ").toLowerCase()
      : "";
    const displayId = encodeOrderId((r.order_id || r.service_inquiry_id || 0).toString()).toLowerCase();

    const matchesSearch = customerName.includes(searchLow) || displayId.includes(searchLow);
    const matchesStar = starFilter === "all" || r.stars === parseInt(starFilter, 10);

    return matchesSearch && matchesStar;
  });

  return (
    <div className="ratings-layout">
      <div className="ratings-header">
        <div className="ratings-title-group">
          <h2>Customer Ratings</h2>
          <p className="ratings-subtitle">Review and manage feedback provided by your customers.</p>
        </div>
        <div className="ratings-controls">
          <div className="ratings-search">
            <Search size={18} />
            <input 
              type="text" 
              placeholder="Search by customer or order #..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>
          <div className="ratings-filter">
            <Filter size={18} />
            <select value={starFilter} onChange={(e) => setStarFilter(e.target.value)}>
              <option value="all">All Stars</option>
              <option value="5">5 Stars</option>
              <option value="4">4 Stars</option>
              <option value="3">3 Stars</option>
              <option value="2">2 Stars</option>
              <option value="1">1 Star</option>
            </select>
          </div>
          <button className="ratings-btn-refresh" onClick={fetchRatings}>
            <RefreshCcw size={16} />Refresh
          </button>
        </div>
      </div>

      <div className="ratings-card">
        {loading ? (
          <div className="ratings-empty">
            <div className="loading-spinner" /> 
            <p style={{ marginTop: '16px' }}>Loading feedback...</p>
          </div>
        ) : filteredRatings.length > 0 ? (
          <div className="ratings-table-wrap">
            <table className="ratings-table">
              <thead>
                <tr>
                  <th>Reference</th>
                  <th>Customer</th>
                  <th>Rating</th>
                  <th>Comment</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {filteredRatings.map((rating) => {
                  const customerName = rating.users 
                    ? [rating.users.fname, rating.users.lname].filter(Boolean).join(" ")
                    : "Unknown";
                  const displayId = encodeOrderId((rating.order_id || rating.service_inquiry_id || rating.id).toString());
                  
                  return (
                    <tr key={rating.id}>
                      <td><span className="rating-id-badge">{displayId}</span></td>
                      <td className="rating-customer-name">{customerName}</td>
                      <td>
                        <div className="rating-stars">
                          {[1, 2, 3, 4, 5].map(s => (
                            <Star 
                              key={s} 
                              size={14} 
                              fill={s <= rating.stars ? "currentColor" : "none"} 
                              color={s <= rating.stars ? "#f59e0b" : "#cbd5e1"} 
                            />
                          ))}
                        </div>
                      </td>
                      <td className="rating-comment" style={{ color: rating.comment ? "var(--color-text)" : "var(--color-text-muted)" }}>
                        {rating.comment || <em>No comment provided</em>}
                      </td>
                      <td style={{ color: "var(--color-text-muted)" }}>{new Date(rating.created_at).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ratings-empty">
            <Star size={40} style={{ opacity: 0.2, margin: '0 auto 10px', color: "var(--color-text-muted)" }} />
            <p>No ratings match your filter.</p>
          </div>
        )}
      </div>
    </div>
  );
}

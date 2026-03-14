"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { 
  Bell, Calendar, X, ChevronRight, Clock, 
  Package, CalendarCheck, Send, Info, Megaphone 
} from "lucide-react";
import "./announcements.styles.css";

const TYPE_CONFIG = {
  product_availability: {
    icon: X,
    label: "Sold Out",
    color: "#ef4444",
    bg: "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)",
  },
  harvest_update: {
    icon: Calendar,
    label: "Harvest Update",
    color: "#10b981",
    bg: "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)",
  },
  reservation_open: {
    icon: Bell,
    label: "Pre-order Open",
    color: "#f59e0b",
    bg: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
  },
  general: {
    icon: Megaphone,
    label: "Announcement",
    color: "#6366f1",
    bg: "linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)",
  },
};

export default function AnnouncementsBanner() {
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState([]);
  
  // Reservation States
  const [showModal, setShowModal] = useState(false);
  const [selectedAnn, setSelectedAnn] = useState(null);
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      const { data, error } = await supabase
        .from("announcements")
        .select("*")
        .eq("status", "active")
        .order("created_at", { ascending: false })
        .limit(6);

      if (error) throw error;

      // Fetch reservation counts for each announcement
      const annWithCounts = await Promise.all((data || []).map(async (ann) => {
        const { data: resData, error: resError } = await supabase
          .from("reservations")
          .select("quantity")
          .eq("announcement_id", ann.announcement_id);
        
        const totalReserved = (resData || []).reduce((sum, r) => sum + (r.quantity || 0), 0);
        return { ...ann, totalReserved };
      }));

      setAnnouncements(annWithCounts);
    } catch (err) {
      console.error("Failed to fetch announcements:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReserveSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    const userStr = localStorage.getItem("user");
    if (!userStr) {
      alert("Mangyaring mag-sign in muna para makapag-reserve.");
      setSubmitting(false);
      return;
    }

    const user = JSON.parse(userStr);
    const userId = user.user_id || user.id;

    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: userId,
          announcement_id: selectedAnn.announcement_id,
          product_id: selectedAnn.product_id,
          quantity: parseInt(qty),
          pickup_date: selectedAnn.available_date,
        })
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Failed to submit reservation.");
      }

      alert("Reservation submitted! Hintayin ang approval sa iyong dashboard.");
      setShowModal(false);
      setQty(1);
      fetchAnnouncements(); // Refresh counts
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const visible = announcements.filter((a) => !dismissed.includes(a.announcement_id));
  if (loading || visible.length === 0) return null;

  return (
    <section className="ann-section">
      <div className="ann-container">
        {/* Header katulad ng nasa screenshot mo */}
        <div className="ann-header">
          <div className="ann-header-left">
            <div className="ann-header-icon-wrap"><Bell size={20} /></div>
            <div>
              <h2 className="ann-header-title">Latest Updates</h2>
              <p className="ann-header-sub">Stay updated with harvest schedules and product availability</p>
            </div>
          </div>
        </div>

        <div className="ann-grid">
          {visible.map((item) => {
            const config = TYPE_CONFIG[item.announcement_type] || TYPE_CONFIG.general;
            const IconComp = config.icon;

            return (
              <div key={item.announcement_id} className="ann-card">
                <div className="ann-card-top">
                  <div className="ann-card-icon" style={{ background: config.bg, color: config.color }}><IconComp size={18} /></div>
                  <span className="ann-card-type" style={{ color: config.color }}>{config.label}</span>
                </div>

                <h3 className="ann-card-title">{item.title}</h3>
                <p className="ann-card-msg">{item.message}</p>

                <div className="ann-card-meta">
                  {item.available_date && (
                    <div className="ann-meta-item ann-badge-harvest">
                      <Calendar size={13} />
                      <span>Harvest: {new Date(item.available_date).toLocaleDateString("en-PH", { month: "short", day: "numeric" })}</span>
                    </div>
                  )}
                  {item.max_reservation_limit && (
                    <div className="ann-item-progress-wrap">
                      <div className="ann-progress-top">
                        <span className="ann-remaining-text">
                          {Math.max(0, item.max_reservation_limit - (item.totalReserved || 0))}kg left
                        </span>
                        <span className="ann-percent-text">
                          {Math.round(((item.totalReserved || 0) / item.max_reservation_limit) * 100)}% reserved
                        </span>
                      </div>
                      <div className="ann-progress-bar">
                        <div 
                          className="ann-progress-fill" 
                          style={{ width: `${Math.min(100, ((item.totalReserved || 0) / item.max_reservation_limit) * 100)}%` }}
                        />
                      </div>
                    </div>
                  )}
                  {item.preorder_deadline && (
                    <div className="ann-meta-item ann-badge-deadline">
                      <Clock size={13} />
                      <span>{new Date() > new Date(item.preorder_deadline) ? "Pre-order Closed" : `Deadline: ${new Date(item.preorder_deadline).toLocaleDateString()}`}</span>
                    </div>
                  )}
                </div>

                {item.is_reservation_enabled && (
                  <button 
                    className="ann-reserve-btn"
                    disabled={
                      (item.max_reservation_limit && (item.totalReserved || 0) >= item.max_reservation_limit) ||
                      (item.preorder_deadline && new Date() > new Date(item.preorder_deadline))
                    }
                    onClick={() => {
                      setSelectedAnn(item);
                      setShowModal(true);
                    }}
                  >
                    <CalendarCheck size={14} /> 
                    {(item.max_reservation_limit && (item.totalReserved || 0) >= item.max_reservation_limit) 
                      ? "Fully Reserved" 
                      : (item.preorder_deadline && new Date() > new Date(item.preorder_deadline))
                        ? "Deadline Passed"
                        : "Reserve Now"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* --- Reservation Modal Pop-up --- */}
      {showModal && selectedAnn && (
        <div className="res-modal-overlay" onClick={() => setShowModal(false)}>
          <div className="res-modal" onClick={(e) => e.stopPropagation()}>
            <div className="res-modal-header">
              <h3>Reserve {selectedAnn.title}</h3>
              <button onClick={() => setShowModal(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleReserveSubmit} className="res-modal-body">
              <div className="res-info-box">
                <Info size={16} />
                <div>
                  <p>Pickup Date: <strong>{new Date(selectedAnn.available_date).toLocaleDateString()}</strong></p>
                  {selectedAnn.preorder_deadline && (
                    <p style={{ fontSize: '0.8rem', marginTop: '4px' }}>
                      Deadline: <span style={{ color: '#ef4444' }}>{new Date(selectedAnn.preorder_deadline).toLocaleString()}</span>
                    </p>
                  )}
                </div>
              </div>
              
              <div className="res-field">
                <label>Ilang kilo ang iyong kukunin?</label>
                <input 
                  type="number" 
                  min="1" 
                  max={selectedAnn.estimated_stock}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  required
                />
              </div>

              <button type="submit" className="res-submit-btn" disabled={submitting}>
                {submitting ? "Submitting..." : <><Send size={16} /> Confirm Reservation</>}
              </button>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
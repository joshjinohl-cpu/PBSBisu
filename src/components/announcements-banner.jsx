"use client";
import { appFetch } from "@/lib/clientAuth";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { authHeaders } from "@/lib/clientAuth";
import { 
  Bell, Calendar, X, Clock,
  CalendarCheck, Send, Info
} from "lucide-react";
import "./announcements.styles.css";
import { useModal } from "@/context/ModalContext";
import { ANNOUNCEMENT_TYPE_CONFIG } from "@/lib/announcementTypeConfig";
import { notifyProductStockUpdated } from "@/lib/productStockEvents";

export default function AnnouncementsBanner() {
  const { showModal } = useModal();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [dismissed, setDismissed] = useState([]);

  // Reservation modal states
  const [isResModalOpen, setIsResModalOpen] = useState(false);
  const [selectedAnn, setSelectedAnn] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      // Trigger auto-archive before fetching to remove old/out-of-stock announcements
      if (['admin','staff'].includes(JSON.parse(localStorage.getItem('user') || '{}').role)) await appFetch("/api/announcements/auto-archive");

      // Fetch active announcements with their linked product stock details
      const { data, error } = await supabase
        .from("announcements")
        .select(`
          *,
          products (
            product_id,
            product_name,
            stock_quantity,
            is_deleted
          )
        `)
        .eq("is_deleted", false)
        .order("created_at", { ascending: false })
        .limit(6);

      if (error) throw error;

      // Announcements display current inventory only when fish availability is published.
      setAnnouncements(data || []);
    } catch (err) {
      console.error("Failed to fetch announcements:", err.message);
    } finally {
      setLoading(false);
    }
  };

  // Open reservation modal and set selected announcement and product
  const handleReserveClick = (item) => {
    setSelectedAnn(item);
    setSelectedProduct(item.products);
    setIsResModalOpen(true);
  };

  // Handle reservation form submission
  const handleReserveSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);

    // Check if user is logged in
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      showModal({
        title: "Sign in Required",
        message: "Please sign in first to make a reservation.",
        type: "warning",
        onConfirm: () => {
          localStorage.setItem("pending_reservation", JSON.stringify({
            product_id: selectedAnn.product_id,
            quantity: parseInt(qty),
            pickup_date: selectedAnn.available_date,
            title: selectedAnn.title
          }));
          window.location.href = "/signin";
        }
      });
      setSubmitting(false);
      return;
    }

    const user = JSON.parse(userStr);
    const userId = user.user_id || user.id;

    try {
      // Send reservation request to API using product_id only (no announcement_id)
      const res = await appFetch("/api/reservations", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          user_id: userId,
          product_id: selectedAnn.product_id,
          quantity: parseInt(qty),
          pickup_date: selectedAnn.available_date,
        })
      });

      const result = await res.json();

      if (!res.ok) {
        throw new Error(result.error || "Failed to submit reservation.");
      }

      showModal({
        title: "Reservation Submitted!",
        message: "Wait for approval in your dashboard.",
        type: "success"
      });
      setIsResModalOpen(false);
      setQty(1);

      // Refresh announcements to update stock counts
      notifyProductStockUpdated(selectedAnn.product_id);
      fetchAnnouncements();
    } catch (err) {
      showModal({
        title: "Submission Error",
        message: err.message,
        type: "error"
      });
    } finally {
      setSubmitting(false);
    }
  };

  // Filter out dismissed announcements
  const visible = announcements.filter((a) => !dismissed.includes(a.announcement_id));
  if (loading || visible.length === 0) return null;

  return (
    <section className="ann-section">
      <div className="ann-container">
        {/* Section Header */}
        <div className="ann-header">
          <div className="ann-header-left">
            <div className="ann-header-icon-wrap"><Bell size={20} /></div>
            <div>
              <h2 className="ann-header-title">Latest Updates</h2>
              <p className="ann-header-sub">
                Stay updated with harvest schedules and product availability
              </p>
            </div>
          </div>
        </div>

        {/* Announcement Cards Grid */}
        <div className="ann-grid">
          {visible.map((item) => {
            const config = ANNOUNCEMENT_TYPE_CONFIG[item.announcement_type] || ANNOUNCEMENT_TYPE_CONFIG.general;
            const IconComp = config.icon;
            // Calculate stock values from product (not from announcement)
            const remainingStock = item.products?.stock_quantity || 0;
            const percentReserved = 0; // Not used

            // Check if deadline has passed
            const isDeadlinePassed = item.preorder_deadline && 
              new Date() > new Date(item.preorder_deadline);

            return (
              <div 
                key={item.announcement_id} 
                className="ann-card"
                style={{ cursor: (item.is_reservation_enabled && remainingStock > 0 && !isDeadlinePassed) ? "pointer" : "default" }}
                onClick={() => {
                  if (item.is_reservation_enabled && remainingStock > 0 && !isDeadlinePassed) {
                    handleReserveClick(item);
                  }
                }}
              >
                {/* Card Type Icon and Label */}
                <div className="ann-card-top">
                  <div 
                    className="ann-card-icon" 
                    style={{ background: config.bg, color: config.color }}
                  >
                    <IconComp size={18} />
                  </div>
                  <span className="ann-card-type" style={{ color: config.color }}>
                    {config.label}
                  </span>
                </div>

                {/* Card Title and Message */}
                <h3 className="ann-card-title">{item.title}</h3>
                <p className="ann-card-msg">{item.message}</p>

                <div className="ann-card-meta">
                  {/* Harvest/Available Date */}
                  {item.available_date && (
                    <div className="ann-meta-item ann-badge-harvest">
                      <Calendar size={13} />
                      <span>
                        Harvest: {new Date(item.available_date).toLocaleDateString("en-PH", { 
                          month: "short", day: "numeric" 
                        })}
                      </span>
                    </div>
                  )}

                  {/* Stock Progress Bar based on product stock */}
                  {remainingStock > 0 && (
                    <div className="ann-item-progress-wrap">
                      <div className="ann-progress-top">
                        <span className="ann-remaining-text">{remainingStock}kg available</span>
                      </div>
                    </div>
                  )}

                  {/* Pre-order Deadline */}
                  {item.preorder_deadline && (
                    <div className="ann-meta-item ann-badge-deadline">
                      <Clock size={13} />
                      <span>
                        {isDeadlinePassed
                          ? "Pre-order Closed"
                          : `Deadline: ${new Date(item.preorder_deadline).toLocaleDateString()}`}
                      </span>
                    </div>
                  )}
                </div>

                {/* Reserve Button - shown only if reservation is enabled */}
                {item.is_reservation_enabled && (
                  <button
                    className="ann-reserve-btn"
                    disabled={remainingStock <= 0 || isDeadlinePassed}
                    onClick={() => handleReserveClick(item)}
                  >
                    <CalendarCheck size={14} />
                    {remainingStock <= 0
                      ? "Fully Reserved"
                      : isDeadlinePassed
                        ? "Deadline Passed"
                        : "Reserve Now"}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Reservation Modal */}
      {isResModalOpen && selectedAnn && (
        <div className="res-modal-overlay" onClick={() => setIsResModalOpen(false)}>
          <div className="res-modal premium-modal" onClick={(e) => e.stopPropagation()}>
            {/* Modal Header */}
            <div className="res-modal-header">
              <div className="modal-header-info">
                <div className="modal-icon-badge">
                  <CalendarCheck size={20} />
                </div>
                <div>
                  <h3>Reserve {selectedAnn.title}</h3>
                  <p className="modal-subtitle">Secure your harvest reservation</p>
                </div>
              </div>
              <button className="modal-close-icon" onClick={() => setIsResModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            {/* Modal Form */}
            <form onSubmit={handleReserveSubmit} className="res-modal-body">
              {/* Reservation Info Box */}
              <div className="res-info-pill-container">
                <div className="res-info-pill">
                  <Calendar size={14} />
                  <span>Pickup: <strong>{new Date(selectedAnn.available_date).toLocaleDateString()}</strong></span>
                </div>
                {selectedProduct && (
                  <div className="res-info-pill stock">
                    <Info size={14} />
                    <span>Stock: <strong>{selectedProduct.stock_quantity}kg</strong></span>
                  </div>
                )}
              </div>

              {selectedAnn.preorder_deadline && (
                <div className="res-deadline-box">
                  <Clock size={14} />
                  <span>Deadline: <strong>{new Date(selectedAnn.preorder_deadline).toLocaleString()}</strong></span>
                </div>
              )}

              {/* Quantity Input */}
              <div className="res-field-group">
                <div className="res-field-header">
                  <label>Quantity (kg)</label>
                  <span className="res-field-limit">Max {selectedProduct?.stock_quantity || 999}kg</span>
                </div>
                <div className="res-input-wrapper">
                  <input
                    type="number"
                    min="1"
                    max={selectedProduct?.stock_quantity || 999}
                    value={qty}
                    onChange={(e) => setQty(e.target.value)}
                    required
                    placeholder="Enter amount..."
                  />
                  <div className="input-unit">KG</div>
                </div>
              </div>

              {/* Submit Button */}
              <button type="submit" className="res-submit-btn-premium" disabled={submitting}>
                {submitting ? (
                  <div className="loader-inner">Submitting...</div>
                ) : (
                  <><Send size={18} /> Confirm Reservation</>
                )}
              </button>
              
              <p className="res-disclaimer">
                By confirming, you agree to pick up your order on the specified date.
              </p>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

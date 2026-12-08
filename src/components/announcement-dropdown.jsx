"use client";
import { appFetch } from "@/lib/clientAuth";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { supabase } from "@/lib/supabase";
import { authHeaders } from "@/lib/clientAuth";
import { 
  Bell, Calendar, X, Clock,
  CalendarCheck, Send, Info, Package
} from "lucide-react";
import "./announcements.styles.css";
import { useModal } from "@/context/ModalContext";
import { ANNOUNCEMENT_TYPE_CONFIG } from "@/lib/announcementTypeConfig";
import { notifyProductStockUpdated } from "@/lib/productStockEvents";

export default function AnnouncementDropdown({ onClose }) {
  const { showModal } = useModal();
  const [announcements, setAnnouncements] = useState([]);
  const [loading, setLoading] = useState(true);

  // Reservation modal states
  const [isResModalOpen, setIsResModalOpen] = useState(false);
  const [selectedAnn, setSelectedAnn] = useState(null);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [qty, setQty] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [reservationError, setReservationError] = useState("");
  const portalTarget = typeof document === "undefined" ? null : document.body;

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const fetchAnnouncements = async () => {
    try {
      if (['admin','staff'].includes(JSON.parse(localStorage.getItem('user') || '{}').role)) await appFetch("/api/announcements/auto-archive");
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
        .order("created_at", { ascending: false });

      if (error) throw error;

      let filteredData = data || [];
      const userStr = localStorage.getItem("user");
      
      if (userStr) {
        const user = JSON.parse(userStr);
        const role = String(user.role || user.role_name || "").toLowerCase();
        
        filteredData = filteredData.filter(ann => {
          if (!ann.target_audience || ann.target_audience === "all") return true;
          
          // Admins and Staff see everything
          if (role === "admin" || role === "staff") return true;
          
          // Student logic
          if (ann.target_audience === "student") {
            return role === "student";
          }
          
          // External/Faculty logic
          if (ann.target_audience === "external") {
            return role === "faculty" || role === "external" || role === "external_customer" || role === "customer";
          }
          
          return false;
        });
      } else {
        // Guests only see 'all' announcements
        filteredData = filteredData.filter(ann => !ann.target_audience || ann.target_audience === "all");
      }

      setAnnouncements(filteredData.slice(0, 5));
    } catch (err) {
      console.error("Failed to fetch announcements:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleReserveClick = (item) => {
    setSelectedAnn(item);
    setSelectedProduct(item.products);
    setQty(1);
    setReservationError("");
    setIsResModalOpen(true);
  };

  const handleReserveSubmit = async (e) => {
    e.preventDefault();
    setReservationError("");
    setSubmitting(true);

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
            pickup_date: null,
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
      const res = await appFetch("/api/reservations", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          user_id: userId,
          product_id: selectedAnn.product_id,
          quantity: parseInt(qty),
          pickup_date: null,
        })
      });

      const result = await res.json();
      if (!res.ok) throw new Error(result.error || "Failed to submit reservation.");

      showModal({
        title: "Reservation Submitted!",
        message: "Wait for approval in your dashboard.",
        type: "success"
      });
      setIsResModalOpen(false);
      setQty(1);
      notifyProductStockUpdated(selectedAnn.product_id);
      fetchAnnouncements();
    } catch (err) {
      setReservationError(err.message || "Failed to submit reservation. Please try again.");
      showModal({
        title: "Submission Error",
        message: err.message,
        type: "error"
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return portalTarget
      ? createPortal(
          <div className="ann-modal-overlay" style={{ zIndex: 10000 }}>
            <div className="ann-modal-panel ann-dropdown-loading">Loading updates...</div>
          </div>,
          portalTarget
        )
      : null;
  }

  if (!portalTarget) return null;

  return createPortal(
    <div className="ann-modal-overlay" onClick={onClose} style={{ zIndex: 10000 }}>
      <div className="ann-modal-panel" onClick={(e) => e.stopPropagation()}>
      <div className="ann-dropdown-header">
        <h3 className="ann-dropdown-title">Latest Updates</h3>
        <button className="ann-dropdown-close" onClick={onClose}>
          <X size={16} />
        </button>
      </div>

      <div className="ann-dropdown-content">
        {announcements.length === 0 ? (
          <div className="ann-dropdown-empty">No new announcements</div>
        ) : (
          announcements.map((item) => {
            const config = ANNOUNCEMENT_TYPE_CONFIG[item.announcement_type] || ANNOUNCEMENT_TYPE_CONFIG.general;
            const IconComp = config.icon;
            const stock = item.products?.stock_quantity || 0;
            const isDeadlinePassed = item.preorder_deadline && new Date() > new Date(item.preorder_deadline);
            const formattedDeadline = item.preorder_deadline
              ? new Date(item.preorder_deadline).toLocaleString("en-PH", {
                  timeZone: "Asia/Manila",
                  year: "numeric",
                  month: "short",
                  day: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })
              : "No deadline";

            return (
              <div 
                key={item.announcement_id} 
                className="ann-dropdown-item"
                style={{ cursor: (item.is_reservation_enabled && !((item.product_id && stock <= 0) || isDeadlinePassed)) ? "pointer" : "default" }}
                onClick={() => {
                  if (item.is_reservation_enabled && !((item.product_id && stock <= 0) || isDeadlinePassed)) {
                    if (item.service_id) {
                      window.location.href = "/dashboard/catalog";
                    } else {
                      handleReserveClick(item);
                    }
                  }
                }}
              >
                <div className="ann-dropdown-item-top">
                  <div className="ann-dropdown-icon" style={{ background: config.bg, color: config.color }}>
                    <IconComp size={14} />
                  </div>
                  <span className="ann-dropdown-type" style={{ color: config.color }}>{config.label}</span>
                </div>
                <h4 className="ann-dropdown-item-title">{item.title}</h4>
                <p className="ann-dropdown-item-msg">{item.message}</p>

                {(item.products?.product_name || item.preorder_deadline || item.is_reservation_enabled) && (
                  <div className="ann-dropdown-details">
                    {item.products?.product_name && (
                      <div className="ann-dropdown-detail">
                        <Package size={12} />
                        <span>Product: <strong>{item.products.product_name}</strong></span>
                      </div>
                    )}
                    {(item.is_reservation_enabled || item.preorder_deadline) && (
                      <div className={`ann-dropdown-detail${isDeadlinePassed ? " is-closed" : ""}`}>
                        <Clock size={12} />
                        <span>Pre-order deadline: <strong>{isDeadlinePassed ? "Closed - " : ""}{formattedDeadline}</strong></span>
                      </div>
                    )}
                  </div>
                )}
                
                <div className="ann-dropdown-meta">
                  {item.available_date && (
                    <div className="ann-dropdown-meta-item">
                      <Calendar size={12} />
                      <span>{new Date(item.available_date).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span>
                    </div>
                  )}
                  {item.product_id && stock > 0 && <span className="ann-dropdown-stock">{stock}kg left</span>}
                </div>

                {item.is_reservation_enabled && (
                  <button 
                    className="ann-dropdown-reserve-btn"
                    disabled={(item.product_id && stock <= 0) || isDeadlinePassed}
                    onClick={() => {
                      if (item.service_id) {
                        window.location.href = "/dashboard/catalog"; // Redirect to catalog for services
                      } else {
                        handleReserveClick(item);
                      }
                    }}
                  >
                    <CalendarCheck size={13} />
                    {item.product_id && stock <= 0 ? "Sold Out" : isDeadlinePassed ? "Closed" : (item.service_id ? "Inquire Service" : "Reserve Now")}
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>

      {isResModalOpen && selectedAnn && (
        <div className="res-modal-overlay" style={{ zIndex: 10000 }} onClick={() => setIsResModalOpen(false)}>
          <div className="res-modal premium-modal" onClick={(e) => e.stopPropagation()}>
            <div className="res-modal-header">
              <div className="modal-header-info">
                <div className="modal-icon-badge"><CalendarCheck size={20} /></div>
                <div>
                  <h3>Reserve {selectedAnn.title}</h3>
                  <p className="modal-subtitle">Secure your harvest reservation</p>
                </div>
              </div>
              <button className="modal-close-icon" onClick={() => setIsResModalOpen(false)}><X size={18} /></button>
            </div>

            <form onSubmit={handleReserveSubmit} className="res-modal-body">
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

              <div className="res-field-group">
                <label>Quantity (kg)</label>
                <div className="res-input-wrapper">
                  <input
                    type="number" min="1" max={selectedProduct?.stock_quantity || 999}
                    value={qty} onChange={(e) => setQty(e.target.value)} required
                  />
                  <div className="input-unit">KG</div>
                </div>
              </div>

              {reservationError && (
                <p className="res-submit-error" role="alert">{reservationError}</p>
              )}

              <button type="submit" className="res-submit-btn-premium" disabled={submitting} aria-busy={submitting}>
                {submitting ? "Submitting..." : <><Send size={18} /> Confirm Reservation</>}
              </button>
            </form>
          </div>
        </div>
      )}
      </div>
    </div>,
    portalTarget
  );
}

"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { 
  Package, Calendar, Clock, 
  CheckCircle, XCircle, AlertCircle,
  CreditCard, MapPin, ShoppingBag
} from "lucide-react";
import "./reservation.styles.css"; // keep your existing CSS

// Helper function to get status pill style
const getStatusClass = (status) => {
  switch (status?.toLowerCase()) {
    case "approved": return "status-approved";
    case "rejected": return "status-rejected";
    case "claimed":  return "status-claimed";
    default:         return "status-pending";
  }
};

// Helper function to get status icon
const getStatusIcon = (status) => {
  switch (status?.toLowerCase()) {
    case "approved": return <CheckCircle size={11} />;
    case "rejected": return <XCircle size={11} />;
    case "claimed":  return <CheckCircle size={11} />;
    default:         return <AlertCircle size={11} />;
  }
};

export default function ReservationPage() {
  const [reservations, setReservations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyReservations();
  }, []);

  const fetchMyReservations = async () => {
    try {
      // Get logged in user from localStorage
      const userStr = localStorage.getItem("user");
      if (!userStr) return;

      const user = JSON.parse(userStr);
      const userId = user.user_id || user.id;

      // Fetch reservations with product details for the current user
      const { data, error } = await supabase
        .from("reservations")
        .select(`
          *,
          products (
            product_id,
            product_name,
            price,
            image_url,
            unit
          )
        `)
        .eq("user_id", userId)
        .eq("is_deleted", false)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const STATUS_MAP = {
        1: "pending", 4: "pending", 3: "rejected", 6: "approved", 9: "cancelled", 14: "claimed"
      };

      // Extract status_type_id into the status property for backwards compatibility with the UI
      const mappedData = (data || []).map(r => ({
        ...r,
        status: STATUS_MAP[r.status_type_id] || "pending"
      }));

      setReservations(mappedData);
    } catch (err) {
      console.error("Failed to fetch reservations:", err.message);
    } finally {
      setLoading(false);
    }
  };

  // Show loading state
  if (loading) {
    return <div className="res-loading">Loading your reservations...</div>;
  }

  return (
    <div className="my-res-wrapper">
      {/* Page Header */}
      <div className="my-res-header">
        <div>
          <h2>My Reservations</h2>
          <p>Track your product reservations and pickup schedules</p>
        </div>
        <span className="res-stat-badge">
          {reservations.length} Reservation{reservations.length !== 1 ? "s" : ""}
        </span>
      </div>

      {/* Empty State */}
      {reservations.length === 0 ? (
        <div className="res-empty-state">
          <ShoppingBag size={48} />
          <h3>No Reservations Yet</h3>
          <p>You have not made any reservations. Browse our announcements to reserve a product.</p>
        </div>
      ) : (
        // Reservations Grid
        <div className="res-grid-list">
          {reservations.map((res) => {
            // Calculate total price based on product price and quantity
            const totalPrice = (res.products?.price || 0) * (res.quantity || 0);

            return (
              <div key={res.reservation_id} className="res-item-card">
                {/* Card Top: Product Info and Status */}
                <div className="res-card-top">
                  <div className="res-product-info">
                    <div className="res-icon-bg">
                      <Package size={20} />
                    </div>
                    <div>
                      <h4>{res.products?.product_name || "Unknown Product"}</h4>
                      <span className="res-qty">
                        {res.quantity} {res.products?.unit || "kg"}
                      </span>
                    </div>
                  </div>

                  {/* Reservation Status Pill */}
                  <span className={`res-status-pill ${getStatusClass(res.status)}`}>
                    {getStatusIcon(res.status)}
                    {res.status || "Pending"}
                  </span>
                </div>

                {/* Payment Row */}
                <div className="res-payment-row">
                  <span className={`res-payment-badge ${
                    (res.status?.toLowerCase() === "claimed" || res.payment_status?.toLowerCase() === "paid") ? "paid" : "unpaid"
                  }`}>
                    <CreditCard size={12} />
                    {res.status?.toLowerCase() === "claimed" ? "Paid" : (res.payment_status === "Paid" ? "Paid" : "Unpaid")}
                  </span>
                  <span className="res-total-price">
                    ₱{totalPrice.toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                  </span>
                </div>

                {/* Reservation Details */}
                <div className="res-card-details">
                  {/* Pickup Date */}
                  <div className="res-detail">
                    <Calendar size={14} />
                    <span>Pickup: <strong>
                      {res.pickup_date 
                        ? new Date(res.pickup_date).toLocaleDateString("en-PH", {
                            year: "numeric", month: "long", day: "numeric"
                          })
                        : "Not set"}
                    </strong></span>
                  </div>

                  {/* Date Reserved */}
                  <div className="res-detail">
                    <Clock size={14} />
                    <span>Reserved on: <strong>
                      {new Date(res.created_at).toLocaleDateString("en-PH", {
                        year: "numeric", month: "short", day: "numeric"
                      })}
                    </strong></span>
                  </div>

                  {/* Payment Method */}
                  {res.payment_method && (
                    <div className="res-detail">
                      <CreditCard size={14} />
                      <span>Payment: <strong>{res.payment_method}</strong></span>
                    </div>
                  )}
                </div>

                {/* Approved Notice */}
                {res.status?.toLowerCase() === "approved" && (
                  <div className="res-notice">
                    ✅ Your reservation is approved! Please pick up your order on the scheduled date.
                  </div>
                )}

                {/* Rejected Notice */}
                {res.status?.toLowerCase() === "rejected" && (
                  <div className="res-notice" style={{ 
                    background: "var(--danger-light)", 
                    color: "var(--color-danger)",
                    borderColor: "var(--danger)" 
                  }}>
                    ❌ Your reservation was rejected. Please contact us for more information.
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

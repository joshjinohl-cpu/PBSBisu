"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Clock, CheckCircle2, XCircle, Package,
  Calendar, ShoppingBag, AlertCircle, Banknote
} from "lucide-react";
import "./reservation.styles.css";

export default function MyReservations() {
  const [myRes, setMyRes] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMyReservations();
  }, []);

  const fetchMyReservations = async () => {
    const userStr = localStorage.getItem("user");
    if (!userStr) return;
    const user = JSON.parse(userStr);

    try {
      const { data, error } = await supabase
        .from("reservations")
        .select(`
          *,
          products (product_name, unit, price)
        `)
        .eq("user_id", user.user_id)
        .order("created_at", { ascending: false });

      if (error) throw error;
      setMyRes(data || []);
    } catch (err) {
      console.error("Error fetching:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const getStatusDetails = (status) => {
    switch (status) {
      case "approved":
        return { icon: <CheckCircle2 size={14} />, className: "status-approved", label: "Confirmed" };
      case "rejected":
        return { icon: <XCircle size={14} />, className: "status-rejected", label: "Cancelled" };
      case "claimed":
        return { icon: <ShoppingBag size={14} />, className: "status-claimed", label: "Picked Up" };
      default:
        return { icon: <Clock size={14} />, className: "status-pending", label: "For Approval" };
    }
  };

  if (loading) return <div className="res-loading">Loading your harvest slots…</div>;

  return (
    <div className="my-res-wrapper">

      {/* HEADER */}
      <div className="my-res-header">
        <div>
          <h2>My Harvest Reservations</h2>
          <p>Track the status of your pre-ordered fresh products.</p>
        </div>
        <div className="res-stat-badge">{myRes.length} Total Slots</div>
      </div>

      {/* EMPTY */}
      {myRes.length === 0 ? (
        <div className="res-empty-state">
          <AlertCircle size={44} />
          <h3>No Reservations Yet</h3>
          <p>Check our latest announcements to reserve fresh harvest!</p>
        </div>
      ) : (
        <div className="res-grid-list">
          {myRes.map((res) => {
            const status = getStatusDetails(res.status);
            const total = (res.quantity * (res.products?.price || 0)).toLocaleString();

            return (
              <div key={res.reservation_id} className="res-item-card">

                {/* TOP */}
                <div className="res-card-top">
                  <div className="res-product-info">
                    <div className="res-icon-bg">
                      <Package size={20} />
                    </div>
                    <div>
                      <h4>{res.products?.product_name}</h4>
                      <span className="res-qty">
                        {res.quantity} {res.products?.unit || "kg"} reserved
                      </span>
                    </div>
                  </div>
                  <div className={`res-status-pill ${status.className}`}>
                    {status.icon}
                    <span>{status.label}</span>
                  </div>
                </div>

                {/* PAYMENT ROW */}
                <div className="res-payment-row">
                  <div className={`res-payment-badge ${res.payment_status === "Paid" ? "paid" : "unpaid"}`}>
                    <Banknote size={13} />
                    <span>{res.payment_status || "Pending"}</span>
                  </div>
                  <span className="res-total-price">₱{total}</span>
                </div>

                {/* DETAILS */}
                <div className="res-card-details">
                  <div className="res-detail">
                    <Calendar size={13} />
                    <span>
                      Pickup: <strong>{new Date(res.pickup_date).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}</strong>
                    </span>
                  </div>
                  <div className="res-detail">
                    <Clock size={13} />
                    <span>
                      Reserved on {new Date(res.created_at).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })}
                    </span>
                  </div>
                </div>

                {/* APPROVED NOTICE */}
                {res.status === "approved" && (
                  <div className="res-notice">
                    Ready for pickup! Please visit the station on the harvest date.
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
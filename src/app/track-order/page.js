"use client";

import React, { useState, useEffect } from "react";
import { Search, Loader2, Package, CheckCircle, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import Navbar from "@/components/navbar";
import Sidebar from "@/components/sidebar";
import "./trackorder.style.css";

const STATUS_STEPS = [
  { key: "pending",   label: "Order Placed",  icon: "📋", desc: "Your order has been received" },
  { key: "confirmed", label: "Confirmed",      icon: "✅", desc: "Order confirmed by PBS staff" },
  { key: "preparing", label: "Preparing",      icon: "🧑‍🍳", desc: "Your items are being prepared" },
  { key: "ready",     label: "Ready",          icon: "📦", desc: "Order is ready for pickup/delivery" },
  { key: "delivered", label: "Delivered",      icon: "🎉", desc: "Order successfully delivered" },
];

function getStepIndex(status) {
  const s = (status || "").toLowerCase();
  if (s === "pending")                           return 0;
  if (s === "confirmed" || s === "processing")   return 1;
  if (s === "preparing")                         return 2;
  if (s === "ready" || s === "ready for pickup") return 3;
  if (s === "delivered" || s === "completed")    return 4;
  return 0;
}

export default function TrackOrder() {
  const [orderId, setOrderId]         = useState("");
  const [loading, setLoading]         = useState(false);
  const [order, setOrder]             = useState(null);
  const [orderItems, setOrderItems]   = useState([]);
  const [error, setError]             = useState("");
  const [cart, setCart]               = useState([]);
  const [isCartOpen, setIsCartOpen]   = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    const savedCart = localStorage.getItem("pendingOrder");
    if (savedCart) {
      try { setCart(JSON.parse(savedCart)); } catch {}
    }
  }, []);

  async function handleTrack(e) {
    e.preventDefault();
    if (!orderId.trim()) return;

    setLoading(true);
    setError("");
    setOrder(null);
    setOrderItems([]);

    try {
      const raw = orderId.trim().replace(/^ORD-/i, "");
      const numericId = parseInt(raw, 10);

      if (isNaN(numericId)) {
        setError("Please enter a valid Order ID (e.g., ORD-28 or 28).");
        setLoading(false);
        return;
      }

      // ✅ Check if user is logged in
      const loggedUserId = localStorage.getItem("user_id");

      if (!loggedUserId) {
        setError("You must be logged in to track your order.");
        setLoading(false);
        return;
      }

      // Fetch the order
      const { data: orderData, error: orderErr } = await supabase
        .from("orders")
        .select("*, users(fullname, email)")
        .eq("order_id", numericId)
        .single();

      if (orderErr || !orderData) {
        setError("Order not found. Please check your Order ID and try again.");
        setLoading(false);
        return;
      }

      // ✅ Check if the logged-in user owns this order
      if (String(orderData.customer_id) !== String(loggedUserId)) {
        setError("You are not authorized to track this order.");
        setLoading(false);
        return;
      }

      setOrder(orderData);

      // Fetch order items
      const { data: itemsData } = await supabase
        .from("order_details")
        .select("*, products(product_name, image_url, price)")
        .eq("order_id", numericId);

      setOrderItems(itemsData || []);
      setIsModalOpen(true);

    } catch (err) {
      setError("Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleCloseModal() {
    setIsModalOpen(false);
    setOrder(null);
    setOrderItems([]);
  }

  const totalItemsCount = cart.reduce((total, item) => total + item.qty, 0);
  const currentStep = order ? getStepIndex(order.status) : 0;

  return (
    <div className="to-wrapper">
      <Navbar cartCount={totalItemsCount} onCartClick={() => setIsCartOpen(true)} />

      <main className="to-main">

        {/* ── Hero Section ── */}
        <section className="to-hero">
          <div className="to-hero-content">
            <div className="to-hero-badge">
              <Package size={14} /> Order Tracking
            </div>
            <h1 className="to-hero-title">
              Where's your <span className="to-hero-accent">order?</span>
            </h1>
            <p className="to-hero-sub">
              Enter your Order ID to get real-time updates on your PBS order.
            </p>

            <form onSubmit={handleTrack} className="to-search-form">
              <div className="to-search-box">
                <Search size={18} className="to-search-icon" />
                <input
                  type="text"
                  placeholder="Enter Order ID — e.g., ORD-28"
                  value={orderId}
                  onChange={(e) => { setOrderId(e.target.value); setError(""); }}
                  className="to-search-input"
                  required
                />
                {orderId && (
                  <button
                    type="button"
                    className="to-clear-btn"
                    onClick={() => { setOrderId(""); setError(""); }}
                  >
                    <X size={15} />
                  </button>
                )}
              </div>
              <button type="submit" className="to-track-btn" disabled={loading}>
                {loading
                  ? <><Loader2 size={18} className="to-spin" /> Tracking...</>
                  : <><Search size={18} /> Track Order</>
                }
              </button>
            </form>

            {error && (
              <div className="to-error">
                <span>⚠️</span> {error}
              </div>
            )}
          </div>
        </section>

        {/* ── How It Works ── */}
        <section className="to-how">
          <h2 className="to-how-title">How to track your order</h2>
          <div className="to-how-grid">
            {[
              { icon: "🧾", step: "01", title: "Get your Order ID",  desc: "After placing an order, you'll receive an Order ID like ORD-28" },
              { icon: "🔍", step: "02", title: "Enter Order ID",      desc: "Type your Order ID in the search box above and click Track" },
              { icon: "📍", step: "03", title: "See live status",     desc: "View real-time updates on where your order is in the process" },
            ].map(item => (
              <div key={item.step} className="to-how-card">
                <div className="to-how-step">{item.step}</div>
                <div className="to-how-icon">{item.icon}</div>
                <h4 className="to-how-card-title">{item.title}</h4>
                <p className="to-how-card-desc">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

      </main>

      {/* ── Modal ── */}
      {isModalOpen && order && (
        <div className="to-modal-overlay" onClick={handleCloseModal}>
          <div className="to-modal" onClick={(e) => e.stopPropagation()}>

            {/* Modal Header */}
            <div className="to-modal-header">
              <div>
                <div className="to-order-id">ORD-{order.order_id}</div>
                <div className="to-order-date">
                  {new Date(order.created_at || order.order_date).toLocaleDateString("en-PH", {
                    year: "numeric", month: "long", day: "numeric",
                  })}
                </div>
              </div>
              <div className="to-modal-header-right">
                <div className={`to-status-pill to-status-${(order.status || "pending").toLowerCase().replace(/\s+/g, "-")}`}>
                  {order.status || "Pending"}
                </div>
                <button className="to-modal-close" onClick={handleCloseModal}>
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="to-modal-body">

              {/* Summary Details */}
              <div className="to-summary-details">
                <div className="to-detail-row">
                  <span className="to-detail-label">Customer</span>
                  <span className="to-detail-value">{order.users?.fullname || "—"}</span>
                </div>
                <div className="to-detail-row">
                  <span className="to-detail-label">Payment</span>
                  <span className="to-detail-value">{order.payment_method || "COD"}</span>
                </div>
                {order.reference_number && (
                  <div className="to-detail-row">
                    <span className="to-detail-label">Reference No.</span>
                    <span className="to-detail-value">{order.reference_number}</span>
                  </div>
                )}
                <div className="to-detail-row">
                  <span className="to-detail-label">Total Amount</span>
                  <span className="to-detail-value to-total">
                    ₱{Number(order.total_amount || 0).toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              {/* Divider */}
              <div className="to-modal-divider" />

              {/* Status Tracker */}
              <h3 className="to-section-title">Order Progress</h3>
              <div className="to-steps">
                {STATUS_STEPS.map((step, i) => {
                  const isCompleted = i < currentStep;
                  const isCurrent   = i === currentStep;
                  return (
                    <div
                      key={step.key}
                      className={`to-step ${isCompleted ? "to-step-done" : ""} ${isCurrent ? "to-step-current" : ""} ${i > currentStep ? "to-step-pending" : ""}`}
                    >
                      <div className="to-step-left">
                        <div className="to-step-icon-wrap">
                          {isCompleted
                            ? <CheckCircle size={16} />
                            : isCurrent
                              ? <span className="to-step-pulse">{step.icon}</span>
                              : <span className="to-step-num">{i + 1}</span>
                          }
                        </div>
                        {i < STATUS_STEPS.length - 1 && (
                          <div className={`to-step-line ${isCompleted ? "to-line-done" : ""}`} />
                        )}
                      </div>
                      <div className="to-step-content">
                        <div className="to-step-label">{step.label}</div>
                        <div className="to-step-desc">{step.desc}</div>
                        {isCurrent && <div className="to-step-current-badge">Current Status</div>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Order Items */}
              {orderItems.length > 0 && (
                <>
                  <div className="to-modal-divider" />
                  <h3 className="to-section-title">Items Ordered</h3>
                  <div className="to-items-list">
                    {orderItems.map((item, i) => (
                      <div key={i} className="to-item-row">
                        <div className="to-item-img-wrap">
                          <img
                            src={item.products?.image_url || "/image/placeholder.png"}
                            alt={item.products?.product_name}
                            className="to-item-img"
                          />
                        </div>
                        <div className="to-item-info">
                          <div className="to-item-name">{item.products?.product_name || "Product"}</div>
                          <div className="to-item-qty">Qty: {item.quantity || item.qty || 1}</div>
                        </div>
                        <div className="to-item-price">
                          ₱{Number((item.products?.price || 0) * (item.quantity || item.qty || 1)).toLocaleString("en-PH", { minimumFractionDigits: 2 })}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

            </div>
          </div>
        </div>
      )}

      <Sidebar
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateCart={(updatedCart) => {
          setCart(updatedCart);
          localStorage.setItem("pendingOrder", JSON.stringify(updatedCart));
        }}
      />
    </div>
  );
}
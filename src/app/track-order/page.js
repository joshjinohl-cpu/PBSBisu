"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { 
  Search, Loader2, Package, CheckCircle2, X, 
  ClipboardList, ShoppingBag, ChevronRight, 
  Clock, CheckCircle, Truck, Box, PartyPopper,
  SearchX, MapPin
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { encodeOrderId, decodeOrderId } from "@/lib/hashOrderId";

const STATUS_MAP = {
  1: "pending", 2: "ready", 3: "rejected", 4: "pending", 5: "archived", 
  6: "approved", 7: "active", 8: "preparing", 9: "cancelled", 
  12: "checking", 13: "confirmed", 14: "paid", 15: "paid"
};
const PM_MAP = { 1: "COD", 2: "Cash", 3: "GCASH" };
import Navbar from "@/components/navbar";
import CartSidebar from "@/components/cart-sidebar";
import "./trackorder.style.css"; 

const STATUS_STEPS = [
  { key: "pending",   label: "Order Placed",   icon: <ClipboardList size={18} />, desc: "Your order has been received" },
  { key: "confirmed", label: "Confirmed",      icon: <CheckCircle size={18} />,   desc: "Order confirmed by PBS staff" },
  { key: "preparing", label: "Preparing",      icon: <Box size={18} />,           desc: "Your items are being prepared" },
  { key: "paid", label: "Paid/Completed",      icon: <PartyPopper size={18} />,    desc: "Order successfully completed" },
];

export default function TrackOrderPage() {
  const router = useRouter();
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [orderIdInput, setOrderIdInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  
  // Data States
  const [myOrders, setMyOrders] = useState([]);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [orderItems, setOrderItems] = useState([]);
  
  // UI States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (token) {
      router.replace("/dashboard?tab=Orders");
      return;
    }

    const userStr = localStorage.getItem("user");
    setIsLoggedIn(!!token);

    if (token && userStr) {
      const userData = JSON.parse(userStr);
      fetchMyOrders(userData.user_id || userData.id);
    }

    const savedCart = localStorage.getItem("pendingOrder");
    if (savedCart) {
      try { setCart(JSON.parse(savedCart)); } catch {}
    }
  }, [router]);

  async function fetchMyOrders(userId) {
    setLoading(true);
    try {
      const { data, error: err } = await supabase
        .from("orders")
        .select("*")
        .eq("user_id", userId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setMyOrders((data || []).map(o => ({
        ...o,
        status: STATUS_MAP[o.status_type_id] || "pending",
        payment_method: PM_MAP[o.payment_method_id] || "COD",
        payment_status: STATUS_MAP[o.payment_status_type_id] || "pending"
      })));
    } catch (err) {
      setError("Failed to load orders.");
    } finally {
      setLoading(false);
    }
  }

  async function handleTrackSearch(e) {
    e.preventDefault();
    if (!orderIdInput.trim()) return;
    setLoading(true);
    setError("");

    try {
      let numericId = /^PBS-/i.test(orderIdInput) ? decodeOrderId(orderIdInput) : parseInt(orderIdInput, 10);
      const { data, error: err } = await supabase
        .from("orders").select("*").eq("order_id", numericId).single();

      if (err || !data) {
        setError("Order ID not found.");
      } else {
        handleViewDetails({
          ...data,
          status: STATUS_MAP[data.status_type_id] || "pending",
          payment_method: PM_MAP[data.payment_method_id] || "COD",
          payment_status: STATUS_MAP[data.payment_status_type_id] || "pending"
        });
      }
    } catch (err) { setError("Error tracking order."); }
    finally { setLoading(false); }
  }

  async function handleViewDetails(order) {
    setSelectedOrder(order);
    setIsModalOpen(true);
    const { data: itemsData } = await supabase
      .from("orders_details")
      .select("*, products(product_name, image_url, price)")
      .eq("order_id", order.order_id);
    setOrderItems(itemsData || []);
  }

  const getStepIndex = (status) => {
    const s = (status || "").toLowerCase();
    if (s === "pending") return 0;
    if (s === "confirmed" || s === "processing") return 1;
    if (s === "preparing") return 2;
    if (s === "completed" || s === "paid") return 3;
    return 0;
  };

  const totalItemsCount = cart.reduce((total, item) => total + item.qty, 0);

  return (
    <div className="to-wrapper">
      <Navbar cartCount={totalItemsCount} onCartClick={() => setIsCartOpen(true)} />

      <main className="to-main">
        {!isLoggedIn ? (
          /* ── GUEST TRACKING VIEW ── */
          <>
            <section className="to-hero">
              <div className="to-hero-content">
                <div className="to-hero-badge"><Package size={14} /> Real-time Tracking</div>
                <h1 className="to-hero-title">Track your <span className="to-hero-accent">Order</span></h1>
                <p className="to-hero-sub">Enter your PBS Order ID to see the status of your purchase.</p>
                
                <form onSubmit={handleTrackSearch} className="to-search-form">
                  <div className="to-search-box">
                    <Search size={18} className="to-search-icon" />
                    <input 
                      type="text" 
                      placeholder="PBS-XXXX-XXXX" 
                      value={orderIdInput} 
                      onChange={(e) => setOrderIdInput(e.target.value)} 
                      className="to-search-input" 
                    />
                    {orderIdInput && (
                      <button type="button" className="to-clear-btn" onClick={() => setOrderIdInput("")}>
                        <X size={14} />
                      </button>
                    )}
                  </div>
                  <button type="submit" className="to-track-btn" disabled={loading}>
                    {loading ? <Loader2 className="to-spin" size={18} /> : (
                      <>
                        <Search size={18} />
                        Track
                      </>
                    )}
                  </button>
                </form>
                {error && <div className="to-error"><SearchX size={16} /> {error}</div>}
              </div>
            </section>

            <section className="to-how">
              <h2 className="to-how-title">How it works</h2>
              <div className="to-how-grid">
                <div className="to-how-card">
                  <div className="to-how-step">Step 01</div>
                  <div className="to-how-icon"><ClipboardList size={32} color="#2563eb" /></div>
                  <h3 className="to-how-card-title">Check Order ID</h3>
                  <p className="to-how-card-desc">Find your Order ID from the receipt or confirmation message.</p>
                </div>
                <div className="to-how-card">
                  <div className="to-how-step">Step 02</div>
                  <div className="to-how-icon"><Search size={32} color="#2563eb" /></div>
                  <h3 className="to-how-card-title">Track Status</h3>
                  <p className="to-how-card-desc">Enter the ID above to see live updates from our kitchen to you.</p>
                </div>
                <div className="to-how-card">
                  <div className="to-how-step">Step 03</div>
                  <div className="to-how-icon"><ShoppingBag size={32} color="#2563eb" /></div>
                  <h3 className="to-how-card-title">Receive Order</h3>
                   <p className="to-how-card-desc">Get your items once the status reaches &apos;Paid/Completed&apos;.</p>
                </div>
              </div>
            </section>
          </>
        ) : (
          /* ── LOGGED IN: MY ORDERS LIST ── */
          <section className="to-hero" style={{ textAlign: 'left', padding: '120px 24px 60px' }}>
            <div className="to-hero-content" style={{ maxWidth: '800px', margin: '0 auto' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px', marginBottom: '30px' }}>
                <div style={{ background: "var(--color-info-surface)", color: "var(--color-info)", padding: '12px', borderRadius: '14px' }}>
                  <ShoppingBag size={28} />
                </div>
                <div>
                  <h1 style={{ fontSize: '32px', fontWeight: '900', color: "var(--color-text)", margin: 0 }}>My Orders</h1>
                  <p style={{ color: "var(--color-text-muted)", fontSize: '15px' }}>History of all your purchases.</p>
                </div>
              </div>

              {loading ? (
                <div style={{ textAlign: 'center', padding: '40px' }}><Loader2 className="to-spin" size={32} color="#2563eb" /></div>
              ) : myOrders.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '60px', background: "var(--color-surface)", borderRadius: '20px', border: "1px solid var(--color-border)" }}>
                  <Package size={48} color="#cbd5e1" style={{ margin: '0 auto 15px' }} />
                   <p style={{ color: "var(--color-text-muted)" }}>You haven&apos;t placed any orders yet.</p>
                </div>
              ) : (
                <div className="to-my-orders-list">
                  {myOrders.map(o => (
                    <button key={o.order_id} className="to-my-order-row" onClick={() => handleViewDetails(o)}>
                      <div className="to-my-order-left">
                        <div className="to-my-order-id">{encodeOrderId(o.order_id)}</div>
                        <div className="to-my-order-date">
                          <Clock size={12} style={{ display: 'inline', marginRight: '4px' }} />
                          {new Date(o.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div className="to-my-order-right">
                        <div className="to-my-order-amount">₱{Number(o.total_amount).toLocaleString()}</div>
                        <div className={`to-my-order-status to-status-${o.status?.toLowerCase().replace(/\s+/g, '-')}`}>
                          {o.status}
                        </div>
                      </div>
                      <ChevronRight size={18} color="#cbd5e1" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}
      </main>

      {/* ── MODAL (Shared by both Guest and Member) ── */}
      {isModalOpen && selectedOrder && (
        <div className="to-modal-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="to-modal" onClick={e => e.stopPropagation()}>
            <div className="to-modal-header">
              <div>
                <div className="to-order-id">{encodeOrderId(selectedOrder.order_id)}</div>
                <div className="to-order-date">Placed on {new Date(selectedOrder.created_at).toLocaleString()}</div>
              </div>
              <button className="to-modal-close" onClick={() => setIsModalOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="to-modal-body">
              {/* Progress Tracker */}
              <div className="to-steps">
                {STATUS_STEPS.map((step, i) => {
                  const currentIdx = getStepIndex(selectedOrder.status);
                  const isDone = i < currentIdx;
                  const isCurrent = i === currentIdx;

                  return (
                    <div key={step.key} className={`to-step ${isDone ? "to-step-done" : ""} ${isCurrent ? "to-step-current" : ""}`}>
                      <div className="to-step-left">
                        <div className="to-step-icon-wrap">
                          {isDone ? <CheckCircle2 size={16} /> : step.icon}
                        </div>
                        {i < (STATUS_STEPS.length - 1) && <div className={`to-step-line ${isDone ? "to-line-done" : ""}`} />}
                      </div>
                      <div className="to-step-content">
                        <div className="to-step-label">{step.label}</div>
                        <div className="to-step-desc">{step.desc}</div>
                        {isCurrent && <span className="to-step-current-badge">In Progress</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="to-modal-divider" />

              {/* Order Summary */}
              <h3 className="to-section-title">Order Summary</h3>
              <div className="to-summary-details">
                <div className="to-detail-row">
                  <span className="to-detail-label">Payment Mode</span>
                  <span className="to-detail-value">{selectedOrder.payment_method || "Cash on Pickup"}</span>
                </div>
                <div className="to-detail-row">
                  <span className="to-detail-label">Total Amount</span>
                  <span className="to-detail-value to-total">₱{Number(selectedOrder.total_amount).toLocaleString()}</span>
                </div>
              </div>

              <div className="to-modal-divider" />

              {/* Items List */}
              <h3 className="to-section-title">Items Ordered</h3>
              <div className="to-items-list">
                {orderItems.map((item, idx) => (
                  <div key={idx} className="to-item-row">
                    <div className="to-item-info">
                      <div className="to-item-name">{item.products?.product_name}</div>
                      <div className="to-item-qty">Quantity: {item.quantity}</div>
                    </div>
                    <div className="to-item-price">₱{Number(item.price_at_time * item.quantity).toLocaleString()}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <CartSidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} />
    </div>
  );
}

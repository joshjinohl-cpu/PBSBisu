"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import {
  ShoppingBag, ChevronLeft, Download, CheckCircle,
  Lock, Banknote, AlertTriangle, MapPin, Phone, X, ArrowRight,
  Save, Loader2, User,
} from "lucide-react";
import "./checkout.styles.css";
import SystemSettings from "@/app/dashboard/settings/page";

// ── Profile Incomplete Modal ──────────────────────────────────────────────────
function ProfileIncompleteModal({ onClose, onGoToSettings, missing }) {
  return (
    <div className="ck-modal-overlay" onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="ck-modal">
        <div className="ck-modal-icon">
          <AlertTriangle size={28} />
        </div>
        <h2 className="ck-modal-title">Complete Your Profile First</h2>
        <p className="ck-modal-desc">
          We need your contact details to process and deliver your order correctly.
        </p>
        <div className="ck-modal-missing">
          {missing.includes("contact") && (
            <div className="ck-modal-missing-item">
              <Phone size={15} />
              <span>Contact number is missing</span>
            </div>
          )}
          {missing.includes("address") && (
            <div className="ck-modal-missing-item">
              <MapPin size={15} />
              <span>Complete address is missing</span>
            </div>
          )}
        </div>
        <div className="ck-modal-actions">
          <button className="ck-modal-btn-primary" onClick={onGoToSettings}>
            <ArrowRight size={16} />
            Go to Settings → My Profile
          </button>
          <button className="ck-modal-btn-secondary" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Inline Settings Modal (opens on top of checkout) ─────────────────────────
function InlineSettingsModal({ onClose }) {
  return (
    <div
      className="ck-settings-overlay"
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="ck-settings-modal">
        <div className="ck-settings-topbar">
          <div className="ck-settings-title">
            <User size={16} />
            <span>Complete Your Profile</span>
          </div>
          <button className="ck-settings-close" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <div className="ck-settings-body">
          <SystemSettings />
        </div>
      </div>
    </div>
  );
}

// ── Main Checkout Page ────────────────────────────────────────────────────────
export default function CheckoutPage() {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [refError, setRefError] = useState("");

  // Profile modal state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [missingFields, setMissingFields] = useState([]);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("token");
    const data = localStorage.getItem("pendingOrder");
    if (!token) { router.push("/signin"); return; }

    try {
      const userString = localStorage.getItem("user");
      if (userString) {
        const userData = JSON.parse(userString);
        const id = userData.user_id || userData.id || null;
        setUserId(id);
      }
    } catch (e) {
      console.error("Error parsing user data", e);
    }

    if (data) {
      const parsedCart = JSON.parse(data);
      parsedCart.length === 0 ? router.push("/catalog") : setCart(parsedCart);
    } else {
      router.push("/catalog");
    }
  }, [router]);

  const calculateTotal = () =>
    cart.reduce((total, item) => total + item.price * item.qty, 0);

  // ── Profile check before placing order ───────────────────────────────────
  const checkProfileComplete = async () => {
    const userString = localStorage.getItem("user");
    let localContact = "";
    let localAddress = "";

    if (userString) {
      try {
        const u = JSON.parse(userString);
        localContact = u.contact_number || "";
        localAddress = u.address || "";
      } catch {}
    }

    // If localStorage already has both, skip DB check
    if (localContact && localAddress) return { complete: true, missing: [] };

    // Otherwise fetch fresh from DB
    if (userId) {
      const { data } = await supabase
        .from("users")
        .select("contact_number, address")
        .eq("user_id", userId)
        .single();

      if (data) {
        localContact = data.contact_number || "";
        localAddress = data.address || "";

        // Update localStorage with fresh data
        if (userString) {
          try {
            const u = JSON.parse(userString);
            localStorage.setItem("user", JSON.stringify({
              ...u,
              contact_number: localContact,
              address: localAddress,
            }));
          } catch {}
        }
      }
    }

    const missing = [];
    if (!localContact.trim()) missing.push("contact");
    if (!localAddress.trim()) missing.push("address");
    return { complete: missing.length === 0, missing };
  };

  const handlePlaceOrder = async () => {
    // 1. Check profile first
    const { complete, missing } = await checkProfileComplete();
    if (!complete) {
      setMissingFields(missing);
      setShowProfileModal(true);
      return;
    }

    // 2. Validate GCash ref
    if (paymentMethod === "GCASH" && referenceNumber.trim().length < 5) {
      setRefError("Please enter a valid GCash Reference Number.");
      return;
    }
    setRefError("");
    setLoading(true);

    try {
      // 3. Create main order entry
      const userString = localStorage.getItem("user");
      let deliveryAddress = "";
      let contactNumber = "";

      if (userString) {
        try {
          const u = JSON.parse(userString);
          deliveryAddress = u.address || "";
          contactNumber = u.contact_number || "";
        } catch (e) {}
      }

      const { data: order, error: orderErr } = await supabase
        .from("orders")
        .insert([{
          total_amount: calculateTotal(),
          status: "Pending",
          payment_method: paymentMethod,
          reference_number: paymentMethod === "GCASH" ? referenceNumber : null,
          customer_id: userId ? Number(userId) : null,
          delivery_address: deliveryAddress,
          contact_number: contactNumber,
          payment_status: paymentMethod === "GCASH" ? "Checking" : "Pending",
          delivery_status: "Pending",
          order_status: "Pending"
        }])
        .select()
        .single();
      if (orderErr) throw orderErr;

      const orderItems = cart.map(item => ({
        order_id: order.order_id,
        product_id: Number(item.product_id),
        sub_total: Number(item.price * item.qty),
        order_name: item.product_name,
        quantity: Number(item.qty),
        unit_price: Number(item.price)
      }));

      const { error: detailsErr } = await supabase
        .from("orders_details").insert(orderItems);
      if (detailsErr) throw detailsErr;

      // 4. Update Stock Quantity
      for (const item of cart) {
        const { data: currentProduct } = await supabase
          .from("products")
          .select("stock_quantity")
          .eq("product_id", item.product_id)
          .single();

        if (currentProduct) {
          const newStock = Math.max(0, currentProduct.stock_quantity - item.qty);
          
          // Update Stock
          await supabase
            .from("products")
            .update({ stock_quantity: newStock })
            .eq("product_id", item.product_id);

          // 5. Log change in inventory_log
          await supabase
            .from("inventory_log")
            .insert([{
              product_id: item.product_id,
              quantity_change: -item.qty,
              action: `Order Placement (ID: ${order.order_id})`,
            }]);
        }
      }

      localStorage.setItem("lastOrderItems", JSON.stringify(cart));
      localStorage.removeItem("pendingOrder");
      router.push("/checkout/success");
    } catch (err) {
      alert(`Checkout Failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  const total = calculateTotal();
  const itemCount = cart.reduce((n, i) => n + i.qty, 0);

  return (
    <div className="ck-page">

      {/* ── Inline Settings Modal ── */}
      {showSettingsModal && (
        <InlineSettingsModal onClose={() => setShowSettingsModal(false)} />
      )}

      {/* ── Profile Incomplete Modal ── */}
      {showProfileModal && (
        <ProfileIncompleteModal
          missing={missingFields}
          onClose={() => setShowProfileModal(false)}
          onGoToSettings={() => {
            setShowProfileModal(false);
            setShowSettingsModal(true);
          }}
        />
      )}

      {/* ── Top Bar ── */}
      <header className="ck-topbar">
        <button className="ck-back" onClick={() => router.back()}>
          <ChevronLeft size={17} /> Back
        </button>
        <div className="ck-topbar-title">
          <ShoppingBag size={18} /> Checkout
        </div>
        <div className="ck-topbar-secure">
          <Lock size={12} /> Secure
        </div>
      </header>

      <main className="ck-main">
        <div className="ck-grid">

          {/* ══ LEFT — Summary ══ */}
          <section className="ck-left">
            <div className="ck-section-label">Order Summary</div>
            <div className="ck-card">
              <div className="ck-items">
                {cart.map(item => (
                  <div key={item.product_id} className="ck-item">
                    <div className="ck-item-img">
                      {item.image_url
                        ? <img src={item.image_url} alt={item.product_name} />
                        : <div className="ck-item-img-placeholder"><ShoppingBag size={18} /></div>
                      }
                    </div>
                    <div className="ck-item-info">
                      <div className="ck-item-name">{item.product_name}</div>
                      <div className="ck-item-qty">
                        <span className="ck-qty-badge">{item.qty}</span>× ₱{item.price.toLocaleString()}
                      </div>
                    </div>
                    <div className="ck-item-total">₱{(item.price * item.qty).toLocaleString()}</div>
                  </div>
                ))}
              </div>
              <div className="ck-totals">
                <div className="ck-totals-row">
                  <span>Subtotal <span className="ck-muted">({itemCount} item{itemCount !== 1 ? "s" : ""})</span></span>
                  <span>₱{total.toLocaleString()}</span>
                </div>
                <div className="ck-totals-row">
                  <span>Delivery Fee</span>
                  <span className="ck-free-tag">FREE</span>
                </div>
                <div className="ck-totals-divider" />
                <div className="ck-totals-grand">
                  <span>Total</span>
                  <span className="ck-grand-num">₱{total.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </section>

          {/* ══ RIGHT — Payment ══ */}
          <section className="ck-right">
            <div className="ck-section-label">Payment</div>
            <div className="ck-card">
              <div className="ck-pay-toggle">
                {/* COD */}
                <button
                  className={`ck-pay-opt ${paymentMethod === "COD" ? "active" : ""}`}
                  onClick={() => setPaymentMethod("COD")}
                >
                  <div className="ck-pay-opt-icon cod"><Banknote size={20} /></div>
                  <div className="ck-pay-opt-text">
                    <span className="ck-pay-opt-name">Cash on Delivery</span>
                    <span className="ck-pay-opt-sub">Pay when received</span>
                  </div>
                  <div className={`ck-pay-radio ${paymentMethod === "COD" ? "checked" : ""}`}>
                    {paymentMethod === "COD" && <div className="ck-pay-radio-dot" />}
                  </div>
                </button>

                {/* GCash */}
                <button
                  className={`ck-pay-opt ${paymentMethod === "GCASH" ? "active" : ""}`}
                  onClick={() => setPaymentMethod("GCASH")}
                >
                  <div className="ck-pay-opt-icon gcash">
                    <img src="https://img.icons8.com/?size=100&id=HwDAbb5yi8HW&format=png&color=000000" alt="GCash"
                      style={{ width: "100%", height: "auto", objectFit: "contain" }} />
                  </div>
                  <div className="ck-pay-opt-text">
                    <span className="ck-pay-opt-name">GCash</span>
                    <span className="ck-pay-opt-sub">Scan QR to pay</span>
                  </div>
                  <div className={`ck-pay-radio ${paymentMethod === "GCASH" ? "checked" : ""}`}>
                    {paymentMethod === "GCASH" && <div className="ck-pay-radio-dot" />}
                  </div>
                </button>
              </div>

              {paymentMethod === "COD" && (
                <div className="ck-cod-box">
                  <div className="ck-cod-icon">🏠</div>
                  <p>Prepare <strong>₱{total.toLocaleString()}</strong> upon delivery. Exact change is appreciated.</p>
                </div>
              )}

              {paymentMethod === "GCASH" && (
                <div className="ck-gcash-box">
                  <p className="ck-gcash-instruction">Scan or save the QR code then pay via GCash</p>
                  <a href="/image/qrcode.png" download="GCash-QR.png" className="ck-qr-anchor">
                    <img src="/image/qrcode.png" alt="GCash QR Code" className="ck-qr" />
                    <div className="ck-qr-hover"><Download size={16} /> Save QR Code</div>
                  </a>
                  <div className="ck-ref-wrap">
                    <label className="ck-ref-label">Reference Number</label>
                    <input
                      type="text" inputMode="numeric" placeholder="Enter 13-digit code"
                      value={referenceNumber} maxLength={13}
                      onChange={e => { setReferenceNumber(e.target.value); setRefError(""); }}
                      className={`ck-ref-input ${refError ? "ck-ref-error" : ""}`}
                    />
                    {refError
                      ? <p className="ck-ref-msg error">{refError}</p>
                      : <p className="ck-ref-msg">Find this in GCash → Transaction History</p>
                    }
                  </div>
                </div>
              )}

              <div className="ck-pay-summary">
                <div className="ck-ps-row">
                  <span>Amount to Pay</span>
                  <span className="ck-ps-total">₱{total.toLocaleString()}</span>
                </div>
                <div className="ck-ps-row muted">
                  <span>Method</span>
                  <span>{paymentMethod === "GCASH" ? "GCash" : "Cash on Delivery"}</span>
                </div>
              </div>

              <button
                className={`ck-place-btn ${loading ? "loading" : ""}`}
                onClick={handlePlaceOrder}
                disabled={loading}
              >
                {loading
                  ? <><div className="ck-btn-spinner" /> Processing...</>
                  : <><CheckCircle size={18} /> Place Order · ₱{total.toLocaleString()}</>
                }
              </button>

              <div className="ck-secure-note">
                <Lock size={12} /> Your order is protected and encrypted
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
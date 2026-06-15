"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import {
  ShoppingBag, ChevronLeft, Download, CheckCircle,
  Lock, Banknote, AlertTriangle, MapPin, Phone, X, ArrowRight,
  Save, Loader2, User, ChevronRight, Plus, Minus, Package,
  CreditCard, Wallet, BadgeCheck, Truck, Tag, Shield,
  Building,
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

// ── Inline Settings Modal ─────────────────────────────────────────────────────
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
  const [userInfo, setUserInfo] = useState({ name: "", phone: "", address: "" });

  // Address input
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [addressError, setAddressError] = useState("");

  // Profile modal state
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [missingFields, setMissingFields] = useState([]);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const router = useRouter();

  const refreshUserInfo = () => {
    try {
      const userString = localStorage.getItem("user");
      if (userString) {
        const userData = JSON.parse(userString);
        const id = userData.user_id || userData.id || null;
        setUserId(id);
        const addr = userData.address || "";
        setUserInfo({
          name: userData.fullname || userData.name || "User",
          phone: userData.contact_number || "",
          address: addr,
        });
        if (!deliveryAddress) setDeliveryAddress(addr);
      }
    } catch (e) {
      console.error("Error refreshing user data", e);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem("token");
    const data = localStorage.getItem("pendingOrder");
    if (!token) { router.push("/signin"); return; }

    refreshUserInfo();

    if (data) {
      const parsedCart = JSON.parse(data);
      parsedCart.length === 0 ? router.push("/dashboard?tab=Catalog") : setCart(parsedCart);
    } else {
      router.push("/dashboard?tab=Catalog");
    }
  }, [router]);

  const calculateTotal = () =>
    cart.reduce((total, item) => total + item.price * item.qty, 0);

  const maskPhone = (phone) => {
    if (!phone || phone.length < 6) return phone || "Not set";
    return phone.slice(0, 4) + "****" + phone.slice(-2);
  };

  // ── Cart qty controls ─────────────────────────────────────────────────────
  const handleIncrease = (product_id) => {
    const updated = cart.map(item =>
      item.product_id === product_id ? { ...item, qty: item.qty + 1 } : item
    );
    setCart(updated);
    localStorage.setItem("pendingOrder", JSON.stringify(updated));
  };

  const handleDecrease = (product_id) => {
    const updated = cart
      .map(item => item.product_id === product_id ? { ...item, qty: Math.max(1, item.qty - 1) } : item);
    setCart(updated);
    localStorage.setItem("pendingOrder", JSON.stringify(updated));
  };

  // ── Profile check — only checks contact_number since address is on the form ──
  const checkProfileComplete = async () => {
    const userString = localStorage.getItem("user");
    let localContact = "";

    if (userString) {
      try {
        const u = JSON.parse(userString);
        localContact = u.contact_number || "";
      } catch {}
    }

    if (localContact) return { complete: true, missing: [] };

    // Fetch fresh from DB
    if (userId) {
      const { data } = await supabase
        .from("users")
        .select("contact_number")
        .eq("user_id", userId)
        .single();

      if (data) {
        localContact = data.contact_number || "";

        if (userString) {
          try {
            const u = JSON.parse(userString);
            localStorage.setItem("user", JSON.stringify({
              ...u,
              contact_number: localContact,
            }));
          } catch {}
        }
      }
    }

    const missing = [];
    if (!localContact.trim()) missing.push("contact");
    return { complete: missing.length === 0, missing };
  };

  const handlePlaceOrder = async () => {
    // 0. Validate address field
    if (!deliveryAddress.trim()) {
      setAddressError("Please enter your delivery/pickup address before placing an order.");
      document.querySelector(".ck-address-input")?.focus();
      return;
    }
    setAddressError("");

    // 1. Check profile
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

    // 2b. Confirm credit
    if (paymentMethod === "CREDIT") {
      const confirmed = window.confirm(
        `You are placing this order on CREDIT (Utang).\n\nTotal: ₱${total.toLocaleString()}\n\nA credit record will be created and must be paid later. Continue?`
      );
      if (!confirmed) return;
    }
    setLoading(true);

    try {
      const userString = localStorage.getItem("user");
      let contactNumber = "";

      if (userString) {
        try {
          const u = JSON.parse(userString);
          contactNumber = u.contact_number || "";
        } catch (e) {}
      }

      const { data: order, error: orderErr } = await supabase
        .from("orders")
        .insert([{
          total_amount: calculateTotal(),
          payment_method_id: paymentMethod === "GCASH" ? 3 : paymentMethod === "MAYA" ? 4 : paymentMethod === "COD" ? 2 : paymentMethod === "CREDIT" ? 5 : 1,
          reference_number: paymentMethod === "GCASH" ? referenceNumber : null,
          user_id: userId ? (typeof userId === 'string' && !isNaN(userId) ? Number(userId) : userId) : null,
          delivery_address: deliveryAddress,
          contact_number: contactNumber,
          payment_status_type_id: paymentMethod === "GCASH" ? 12 : 1,
          delivery_status: "pending",
          status_type_id: 1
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

      for (const item of cart) {
        const { data: currentProduct } = await supabase
          .from("products")
          .select("stock_quantity")
          .eq("product_id", item.product_id)
          .single();

        if (currentProduct) {
          const newStock = Math.max(0, currentProduct.stock_quantity - item.qty);

          await supabase
            .from("products")
            .update({ stock_quantity: newStock })
            .eq("product_id", item.product_id);

          await supabase
            .from("inventory_log")
            .insert([{
              product_id: item.product_id,
              quantity_change: -item.qty,
              order_id: order.order_id, // New schema field
              action: `Order Placement (ID: ${order.order_id})`,
            }]);

          const { data: activeAnn } = await supabase
            .from("announcements")
            .select("announcement_id, max_reservation_limit")
            .eq("product_id", item.product_id)
            .eq("is_deleted", false)
            .not("max_reservation_limit", "is", null)
            .order("created_at", { ascending: false })
            .limit(1)
            .maybeSingle();

          if (activeAnn && activeAnn.max_reservation_limit) {
            const newMaxLimit = Math.max(0, Number(activeAnn.max_reservation_limit) - item.qty);
            await supabase
              .from("announcements")
              .update({ max_reservation_limit: newMaxLimit })
              .eq("announcement_id", activeAnn.announcement_id);
          }
        }
      }

      // ── Create credit record if payment method is Credit (Utang) ──
      if (paymentMethod === "CREDIT") {
        try {
          const creditPayload = {
            user_id: userId,
            order_id: order.order_id,
            total_amount: calculateTotal(),
            product_name: cart.map(i => `${i.product_name} x${i.qty}`).join(", "),
            quantity: cart.reduce((sum, i) => sum + i.qty, 0),
            unit: "pcs",
            unit_price: cart.length === 1 ? cart[0].price : null,
            notes: `Credit order placed via checkout. Delivery: ${deliveryAddress}`,
          };
          await fetch("/api/credits", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(creditPayload),
          });
        } catch (creditErr) {
          console.error("Credit record creation failed:", creditErr);
        }
      }

      localStorage.setItem("lastOrderItems", JSON.stringify(cart));
      localStorage.removeItem("pendingOrder");
      router.push("/checkout/success?from=dashboard");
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
        <InlineSettingsModal onClose={() => {
          setShowSettingsModal(false);
          refreshUserInfo();
        }} />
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

      {/* ═══════════════════════════════════════════════════════════════
          TOP BAR
      ═══════════════════════════════════════════════════════════════ */}
      <header className="ck-topbar">
        <button className="ck-back" onClick={() => router.back()}>
          <ChevronLeft size={20} />
        </button>
        <div className="ck-topbar-title">
          <ShoppingBag size={17} /> Checkout
        </div>
        <div className="ck-topbar-secure">
          <Shield size={13} /> Secure
        </div>
      </header>

      {/* ═══════════════════════════════════════════════════════════════
          MAIN CONTENT — Single Column
      ═══════════════════════════════════════════════════════════════ */}
      <main className="ck-main">

        {/* ── 1. Delivery Address ──────────────────────────────────── */}
        <section className="ck-section ck-delivery-card">
          <div className="ck-delivery-header">
            <div className="ck-delivery-icon-wrap">
              <MapPin size={18} />
            </div>
            <div className="ck-delivery-header-info">
              <div className="ck-delivery-row-top">
                <span className="ck-delivery-name">{userInfo.name}</span>
                <span className="ck-delivery-phone">{maskPhone(userInfo.phone)}</span>
              </div>
            </div>
            <button className="ck-delivery-edit" onClick={() => setShowSettingsModal(true)}>
              <ChevronRight size={16} />
            </button>
          </div>
          <div className="ck-address-field">
            <label className="ck-address-label">
              <MapPin size={14} /> Delivery / Pickup Address
            </label>
            <textarea
              className={`ck-address-input ${addressError ? "ck-address-error" : ""}`}
              placeholder="Enter your complete address (e.g. Purok 5, Mahangin, Candijay, Bohol)"
              value={deliveryAddress}
              onChange={e => { setDeliveryAddress(e.target.value); setAddressError(""); }}
              rows={2}
            />
            {addressError && <p className="ck-address-err-msg">{addressError}</p>}
          </div>
        </section>

        {/* ── Decorative divider ── */}
        <div className="ck-wave-divider">
          <div className="ck-wave-colors">
            {[...Array(20)].map((_, i) => (
              <span key={i} className={`ck-wave-seg ${i % 2 === 0 ? 'a' : 'b'}`} />
            ))}
          </div>
        </div>

        {/* ── 2. Product Items Card ────────────────────────────────── */}
        <section className="ck-section ck-products-card">
          <div className="ck-shop-header">
            <BadgeCheck size={16} className="ck-verified-icon" />
            <span className="ck-shop-name">PBS BISU</span>
          </div>

          {cart.map(item => (
            <div key={item.product_id} className="ck-product-item">
              <div className="ck-product-img">
                {item.image_url
                  ? <img src={item.image_url} alt={item.product_name} />
                  : <div className="ck-product-img-placeholder"><Package size={22} /></div>
                }
              </div>
              <div className="ck-product-details">
                <div className="ck-product-name">{item.product_name}</div>
                <div className="ck-product-price-row">
                  <span className="ck-product-price">₱{item.price.toLocaleString()}</span>
                  <div className="ck-qty-controls">
                    <button className="ck-qty-btn" onClick={() => handleDecrease(item.product_id)}>
                      <Minus size={14} />
                    </button>
                    <span className="ck-qty-value">{item.qty}</span>
                    <button className="ck-qty-btn" onClick={() => handleIncrease(item.product_id)}>
                      <Plus size={14} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}

          {/* Delivery estimate */}
          <div className="ck-delivery-estimate">
            <Truck size={15} />
            <span>Pickup at BISU Campus</span>
            <span className="ck-delivery-free">Free</span>
          </div>
        </section>

        {/* ── 3. Order Summary ─────────────────────────────────────── */}
        <section className="ck-section ck-summary-card">
          <h3 className="ck-summary-title">Order summary</h3>
          <div className="ck-summary-row">
            <span>Product subtotal</span>
            <span className="ck-summary-value">₱{total.toLocaleString()}</span>
          </div>
          <div className="ck-summary-row">
            <span>Shipping subtotal</span>
            <span className="ck-summary-value">₱0.00</span>
          </div>
          <div className="ck-summary-row ck-summary-indent">
            <span>Shipping fee</span>
            <span className="ck-summary-value">₱0.00</span>
          </div>
          <div className="ck-summary-divider" />
          <div className="ck-summary-row ck-summary-total">
            <span>Total</span>
            <span className="ck-summary-total-value">₱{total.toLocaleString()}</span>
          </div>
        </section>

        {/* ── 4. Savings Banner ─────────────────────────────────────── */}
        <div className="ck-savings-banner">
          <CheckCircle size={16} className="ck-savings-icon" />
          <span>Free pickup — you save on shipping!</span>
        </div>

        {/* ── 5. Payment Method ─────────────────────────────────────── */}
        <section className="ck-section ck-payment-card">
          <h3 className="ck-payment-title">Payment method</h3>

          {/* Add Credit/Debit Card (display only) */}
          <div className="ck-pay-card-option">
            <div className="ck-pay-card-left">
              <Plus size={16} />
              <span>Add credit/debit card</span>
              <ChevronRight size={16} className="ck-pay-card-chevron" />
            </div>
            <div className="ck-pay-card-logos">
              <img src="https://img.icons8.com/color/48/visa.png" alt="Visa" />
              <img src="https://img.icons8.com/color/48/mastercard-logo.png" alt="Mastercard" />
              <img src="https://img.icons8.com/color/48/amex.png" alt="Amex" />
              <img src="https://img.icons8.com/color/48/jcb.png" alt="JCB" />
            </div>
          </div>

          {/* Maya */}
          <button
            className={`ck-pay-option ${paymentMethod === "MAYA" ? "active" : ""}`}
            onClick={() => setPaymentMethod("MAYA")}
          >
            <div className="ck-pay-option-icon ck-pay-maya">
              <span className="ck-maya-text">maya</span>
            </div>
            <div className="ck-pay-option-text">
              <span className="ck-pay-option-name">Maya</span>
              <span className="ck-pay-option-desc">Pay without linking</span>
            </div>
            <div className={`ck-pay-radio ${paymentMethod === "MAYA" ? "checked" : ""}`}>
              {paymentMethod === "MAYA" && <div className="ck-pay-radio-dot" />}
            </div>
          </button>

          {/* GCash */}
          <button
            className={`ck-pay-option ${paymentMethod === "GCASH" ? "active" : ""}`}
            onClick={() => setPaymentMethod("GCASH")}
          >
            <div className="ck-pay-option-icon ck-pay-gcash">
              <img
                src="https://img.icons8.com/?size=100&id=HwDAbb5yi8HW&format=png&color=000000"
                alt="GCash"
                style={{ width: 24, height: 24, objectFit: "contain" }}
              />
            </div>
            <div className="ck-pay-option-text">
              <span className="ck-pay-option-name">GCash</span>
              <span className="ck-pay-option-desc">Pay instantly, no extra steps</span>
            </div>
            <div className={`ck-pay-radio ${paymentMethod === "GCASH" ? "checked" : ""}`}>
              {paymentMethod === "GCASH" && <div className="ck-pay-radio-dot" />}
            </div>
          </button>

          {/* COD */}
          <button
            className={`ck-pay-option ${paymentMethod === "COD" ? "active" : ""}`}
            onClick={() => setPaymentMethod("COD")}
          >
            <div className="ck-pay-option-icon ck-pay-cod">
              <Banknote size={20} />
            </div>
            <div className="ck-pay-option-text">
              <span className="ck-pay-option-name">Cash on Delivery</span>
              <span className="ck-pay-option-desc">Pay when you pick up</span>
            </div>
            <div className={`ck-pay-radio ${paymentMethod === "COD" ? "checked" : ""}`}>
              {paymentMethod === "COD" && <div className="ck-pay-radio-dot" />}
            </div>
          </button>

          {/* Credit (Utang) */}
          <button
            className={`ck-pay-option ${paymentMethod === "CREDIT" ? "active" : ""}`}
            onClick={() => setPaymentMethod("CREDIT")}
          >
            <div className="ck-pay-option-icon ck-pay-credit">
              <CreditCard size={20} />
            </div>
            <div className="ck-pay-option-text">
              <span className="ck-pay-option-name">Credit (Utang)</span>
              <span className="ck-pay-option-desc">Pay later — record kept on file</span>
            </div>
            <div className={`ck-pay-radio ${paymentMethod === "CREDIT" ? "checked" : ""}`}>
              {paymentMethod === "CREDIT" && <div className="ck-pay-radio-dot" />}
            </div>
          </button>

          {/* View all options */}
          <div className="ck-pay-view-all">
            <Building size={14} />
            <span>View all options</span>
            <ChevronRight size={14} />
          </div>

          {/* COD Info */}
          {paymentMethod === "COD" && (
            <div className="ck-cod-info">
              <div className="ck-cod-info-icon">🏠</div>
              <p>Prepare <strong>₱{total.toLocaleString()}</strong> upon pickup. Exact change is appreciated.</p>
            </div>
          )}

          {/* Maya Info */}
          {paymentMethod === "MAYA" && (
            <div className="ck-maya-info">
              <div className="ck-maya-info-icon">💳</div>
              <p>You will receive Maya payment instructions after placing your order. Reference number required.</p>
            </div>
          )}

          {/* GCash QR + Ref */}
          {paymentMethod === "GCASH" && (
            <div className="ck-gcash-section">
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

          {/* Credit (Utang) Info */}
          {paymentMethod === "CREDIT" && (
            <div className="ck-credit-info">
              <div className="ck-credit-info-icon">📋</div>
              <div>
                <p><strong>Credit (Utang)</strong> — Your order will be recorded as unpaid.</p>
                <p style={{marginTop: 6, fontSize: 13, opacity: 0.85}}>A credit entry of <strong>₱{total.toLocaleString()}</strong> will be created. You can settle this at the PBS office or during your next visit.</p>
              </div>
            </div>
          )}
        </section>

        {/* ── 6. Terms ──────────────────────────────────────────────── */}
        <div className="ck-terms">
          By placing an order, you agree to PBS BISU's <strong>Terms of Service</strong> and
          acknowledge that you have read the <strong>Privacy Policy</strong>.
        </div>

      </main>

      {/* ═══════════════════════════════════════════════════════════════
          STICKY BOTTOM BAR
      ═══════════════════════════════════════════════════════════════ */}
      <div className="ck-sticky-bar">
        <div className="ck-sticky-savings">
          <CheckCircle size={14} />
          <span>Free pickup for this order!</span>
        </div>
        <div className="ck-sticky-inner">
          <div className="ck-sticky-total">
            <span className="ck-sticky-total-label">Total ({itemCount} item{itemCount !== 1 ? "s" : ""})</span>
            <span className="ck-sticky-total-value">₱{total.toLocaleString()}</span>
          </div>
          <button
            className={`ck-place-btn ${loading ? "loading" : ""}`}
            onClick={handlePlaceOrder}
            disabled={loading}
          >
            {loading
              ? <><div className="ck-btn-spinner" /> Processing...</>
              : <>Place Order<br /><span className="ck-place-sub">Free pickup</span></>
            }
          </button>
        </div>
      </div>

    </div>
  );
}
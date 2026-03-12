"use client";

import React, { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import {
  ShoppingBag,
  ChevronLeft,
  Download,
  CheckCircle,
  Lock,
  Banknote,
} from "lucide-react";
import "./checkout.styles.css";

export default function CheckoutPage() {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState(null);
  const [paymentMethod, setPaymentMethod] = useState("COD");
  const [referenceNumber, setReferenceNumber] = useState("");
  const [refError, setRefError] = useState("");
  const router = useRouter();

  useEffect(() => {
    const token = localStorage.getItem("token");
    const data = localStorage.getItem("pendingOrder");

    if (!token) {
      router.push("/signin");
      return;
    }

    // ✅ FIX: Get user_id from the "user" object, not "user_id" key
    try {
      const userString = localStorage.getItem("user");
      if (userString) {
        const userData = JSON.parse(userString);
        // support both user_id and id fields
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

  const handlePlaceOrder = async () => {
    if (paymentMethod === "GCASH" && referenceNumber.trim().length < 5) {
      setRefError("Please enter a valid GCash Reference Number.");
      return;
    }
    setRefError("");
    setLoading(true);
    try {
      // 1. Insert order
      const { data: order, error: orderErr } = await supabase
        .from("orders")
        .insert([
          {
            total_amount: calculateTotal(),
            status: "Pending",
            payment_method: paymentMethod,
            reference_number:
              paymentMethod === "GCASH" ? referenceNumber : null,
            customer_id: userId ? Number(userId) : null,
          },
        ])
        .select()
        .single();

      if (orderErr) throw orderErr;

      // 2. Insert order items
      const orderItems = cart.map((item) => ({
        order_id: order.order_id,
        product_id: Number(item.product_id),
        sub_total: Number(item.price * item.qty),
      }));

      const { error: detailsErr } = await supabase
        .from("orders_details")
        .insert(orderItems);
      if (detailsErr) throw detailsErr;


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
              {/* Items */}
              <div className="ck-items">
                {cart.map((item) => (
                  <div key={item.product_id} className="ck-item">
                    <div className="ck-item-img">
                      {item.image_url ? (
                        <img src={item.image_url} alt={item.product_name} />
                      ) : (
                        <div className="ck-item-img-placeholder">
                          <ShoppingBag size={18} />
                        </div>
                      )}
                    </div>
                    <div className="ck-item-info">
                      <div className="ck-item-name">{item.product_name}</div>
                      <div className="ck-item-qty">
                        <span className="ck-qty-badge">{item.qty}</span>× ₱
                        {item.price.toLocaleString()}
                      </div>
                    </div>
                    <div className="ck-item-total">
                      ₱{(item.price * item.qty).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              {/* Totals */}
              <div className="ck-totals">
                <div className="ck-totals-row">
                  <span>
                    Subtotal{" "}
                    <span className="ck-muted">
                      ({itemCount} item{itemCount !== 1 ? "s" : ""})
                    </span>
                  </span>
                  <span>₱{total.toLocaleString()}</span>
                </div>
                <div className="ck-totals-row">
                  <span>Delivery Fee</span>
                  <span className="ck-free-tag">FREE</span>
                </div>
                <div className="ck-totals-divider" />
                <div className="ck-totals-grand">
                  <span>Total</span>
                  <span className="ck-grand-num">
                    ₱{total.toLocaleString()}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* ══ RIGHT — Payment ══ */}
          <section className="ck-right">
            <div className="ck-section-label">Payment</div>

            <div className="ck-card">
              {/* Payment Toggle */}
              <div className="ck-pay-toggle">
                <button
                  className={`ck-pay-opt ${
                    paymentMethod === "COD" ? "active" : ""
                  }`}
                  onClick={() => setPaymentMethod("COD")}
                >
                  <div className="ck-pay-opt-icon cod">
                    <Banknote size={20} />
                  </div>
                  <div className="ck-pay-opt-text">
                    <span className="ck-pay-opt-name">Cash on Delivery</span>
                    <span className="ck-pay-opt-sub">Pay when received</span>
                  </div>
                  <div
                    className={`ck-pay-radio ${
                      paymentMethod === "COD" ? "checked" : ""
                    }`}
                  >
                    {paymentMethod === "COD" && (
                      <div className="ck-pay-radio-dot" />
                    )}
                  </div>
                </button>

                <button
                  className={`ck-pay-opt ${
                    paymentMethod === "GCASH" ? "active" : ""
                  }`}
                  onClick={() => setPaymentMethod("GCASH")}
                >
                  <div className="ck-pay-opt-icon gcash">
                    <img
                      src="https://img.icons8.com/?size=100&id=HwDAbb5yi8HW&format=png&color=000000"
                      alt="GCash"
                      style={{
                        width: "100%",
                        height: "auto",
                        objectFit: "contain",
                      }}
                    />
                  </div>
                  <div className="ck-pay-opt-text">
                    <span className="ck-pay-opt-name">GCash</span>
                    <span className="ck-pay-opt-sub">Scan QR to pay</span>
                  </div>
                  <div
                    className={`ck-pay-radio ${
                      paymentMethod === "GCASH" ? "checked" : ""
                    }`}
                  >
                    {paymentMethod === "GCASH" && (
                      <div className="ck-pay-radio-dot" />
                    )}
                  </div>
                </button>
              </div>

              {/* COD Details */}
              {paymentMethod === "COD" && (
                <div className="ck-cod-box">
                  <div className="ck-cod-icon">🏠</div>
                  <p>
                    Prepare <strong>₱{total.toLocaleString()}</strong> upon
                    delivery. Exact change is appreciated.
                  </p>
                </div>
              )}

              {/* GCash Details */}
              {paymentMethod === "GCASH" && (
                <div className="ck-gcash-box">
                  <p className="ck-gcash-instruction">
                    Scan or save the QR code then pay via GCash
                  </p>

                  <a
                    href="/image/qrcode.png"
                    download="GCash-QR.png"
                    className="ck-qr-anchor"
                  >
                    <img
                      src="/image/qrcode.png"
                      alt="GCash QR Code"
                      className="ck-qr"
                    />
                    <div className="ck-qr-hover">
                      <Download size={16} /> Save QR Code
                    </div>
                  </a>

                  <div className="ck-ref-wrap">
                    <label className="ck-ref-label">Reference Number</label>
                    <input
                      type="text"
                      inputMode="numeric"
                      placeholder="Enter 13-digit code"
                      value={referenceNumber}
                      maxLength={13}
                      onChange={(e) => {
                        setReferenceNumber(e.target.value);
                        setRefError("");
                      }}
                      className={`ck-ref-input ${
                        refError ? "ck-ref-error" : ""
                      }`}
                    />
                    {refError ? (
                      <p className="ck-ref-msg error">{refError}</p>
                    ) : (
                      <p className="ck-ref-msg">
                        Find this in GCash → Transaction History
                      </p>
                    )}
                  </div>
                </div>
              )}

              {/* Amount Summary */}
              <div className="ck-pay-summary">
                <div className="ck-ps-row">
                  <span>Amount to Pay</span>
                  <span className="ck-ps-total">₱{total.toLocaleString()}</span>
                </div>
                <div className="ck-ps-row muted">
                  <span>Method</span>
                  <span>
                    {paymentMethod === "GCASH" ? "GCash" : "Cash on Delivery"}
                  </span>
                </div>
              </div>

              {/* Place Order */}
              <button
                className={`ck-place-btn ${loading ? "loading" : ""}`}
                onClick={handlePlaceOrder}
                disabled={loading}
              >
                {loading ? (
                  <>
                    <div className="ck-btn-spinner" /> Processing...
                  </>
                ) : (
                  <>
                    <CheckCircle size={18} /> Place Order · ₱
                    {total.toLocaleString()}
                  </>
                )}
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

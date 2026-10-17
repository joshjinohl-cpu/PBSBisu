"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle, ShoppingBag, ArrowLeft } from "lucide-react";
import "./success.styles.css"; // Make sure success.styles.css is in src/app/checkout/success/

export default function SuccessPage() {
  const [orderItems] = useState(() => {
    if (typeof window === "undefined") return [];

    try {
      const data = window.localStorage.getItem("lastOrderItems");
      return data ? JSON.parse(data) : [];
    } catch (error) {
      console.error("Error reading last order items", error);
      return [];
    }
  });
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setMounted(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  const total = orderItems.reduce((sum, i) => sum + i.price * i.qty, 0);

  return (
    <div className="suc-page">
      <div className="suc-card">

        {/* Icon */}
        <div className="suc-icon-wrap">
          <div className="suc-icon-ring" />
          <CheckCircle size={52} className="suc-check-icon" />
        </div>

        {/* Heading */}
        <h1 className="suc-title">Order Placed!</h1>
        <p className="suc-subtitle">
          Thank you for your order. We&apos;re now preparing your items.
        </p>
        
        <div style={{ backgroundColor: "#eff6ff", color: "#1e3a8a", padding: "14px 16px", borderRadius: "8px", fontSize: "0.85rem", marginTop: "18px", display: "flex", gap: "10px", textAlign: "left", alignItems: "flex-start" }}>
          <span style={{ fontSize: "1.2rem" }}>ℹ️</span>
          <span style={{ lineHeight: "1.4" }}>
            <strong>Important Note:</strong> We have sent a confirmation to your email. If you do not receive it (or if you used an unregistered email), you can still monitor your order status anytime on the <strong>Track Order</strong> page.
          </span>
        </div>

        {/* Order Items */}
        {mounted && orderItems.length > 0 && (
          <div className="suc-items-box">
            <div className="suc-items-header">
              <ShoppingBag size={14} />
              <span>Items Ordered</span>
            </div>
            <div className="suc-items-list">
              {orderItems.map((item, i) => (
                <div key={i} className="suc-item-row">
                  {item.image_url && (
                    <img
                      src={item.image_url}
                      alt={item.product_name}
                      className="suc-item-img"
                    />
                  )}
                  <span className="suc-item-name">{item.product_name}</span>
                  <span className="suc-item-qty">×{item.qty}</span>
                  <span className="suc-item-price">
                    ₱{(item.price * item.qty).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
            <div className="suc-total-row">
              <span>Total Paid</span>
              <span className="suc-total-amount">₱{total.toLocaleString()}</span>
            </div>
          </div>
        )}

        {/* Back to Catalog only */}
        <Link href="/dashboard?tab=Catalog" className="suc-catalog-btn">
          <ArrowLeft size={16} />
          Back to Product and Services
        </Link>

      </div>
    </div>
  );
}

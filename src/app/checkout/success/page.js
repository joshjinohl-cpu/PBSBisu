"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle } from "lucide-react";

export default function SuccessPage() {
  const [orderItems, setOrderItems] = useState([]);

  useEffect(() => {
    try {
      const data = localStorage.getItem("lastOrderItems");
      if (data) {
        const items = JSON.parse(data);
        setOrderItems(items);
      }
    } catch (e) {
      console.error("Error reading last order items", e);
    }
  }, []);

  const orderName = orderItems.map((i) => i.product_name).filter(Boolean).join(", ");

  return (
    <div style={{ textAlign: "center", padding: "100px 20px" }}>
      <CheckCircle size={80} color="#22c55e" style={{ margin: "0 auto" }} />
      <h1 style={{ fontSize: "2rem", marginTop: "20px" }}>Thank you for your Order!</h1>
      <p>We are now preparing your fresh fish.</p>

      {orderName && (
        <div
          style={{
            marginTop: "16px",
            padding: "12px 20px",
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: "8px",
            display: "inline-block",
            maxWidth: "500px",
          }}
        >
          <p style={{ margin: 0, fontSize: "0.9rem", color: "#166534", fontWeight: 500 }}>
            🛒 Items Ordered: <span style={{ fontWeight: 400 }}>{orderName}</span>
          </p>
        </div>
      )}

      <div style={{ marginTop: "30px" }}>
        <Link
          href="/dashboard/orders"
          style={{
            padding: "10px 20px",
            background: "#3b82f6",
            color: "white",
            borderRadius: "8px",
            textDecoration: "none",
            marginRight: "15px",
          }}
        >
          View Orders
        </Link>

        <Link href="/catalog" style={{ color: "#3b82f6" }}>
          Back to Store
        </Link>
      </div>
    </div>
  );
}
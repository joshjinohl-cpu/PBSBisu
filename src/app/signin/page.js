"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import Sidebar from "@/components/sidebar";
import "../globals.css";

export default function SignIn() {
  const router = useRouter();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const savedCart = localStorage.getItem("pendingOrder");
    if (savedCart) {
      try { setCart(JSON.parse(savedCart)); } catch (e) {}
    }
  }, []);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
    if (error) setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/auth/signin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      const data = await res.json();

      if (!res.ok) {
        setError(data.message || "Invalid Email or Password");
        setLoading(false);
        return;
      }

      // Save session
      localStorage.setItem("token", data.token);
      localStorage.setItem("userRole", data.role);
      localStorage.setItem("user_id", data.user?.id || "");
      localStorage.setItem("user", JSON.stringify({
        name: data.user?.fullname,
        email: data.user?.email,
        role: data.role,
      }));

      router.refresh();

      // ── Role-based redirect ────────────────────────────────────────────
      const role = (data.role || "").toLowerCase();

      if (role === "admin") {
        // Full dashboard access
        router.push("/dashboard");
      } else if (role === "faculty" || role === "faculty/employee") {
        // Faculty sees limited dashboard (inventory + orders only)
        router.push("/faculty");
      } else if (role === "staff") {
        // Staff also goes to catalog (or change to /dashboard if needed)
        router.push("/catalog");
      } else {
        // student, external — go to catalog
        router.push("/catalog");
      }

    } catch (err) {
      setError("Connection Error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const totalItemsCount = cart.reduce((total, item) => total + item.qty, 0);

  return (
    <>
      <Navbar cartCount={totalItemsCount} onCartClick={() => setIsCartOpen(true)} />

      <div className="auth-page">
        <div className="auth-container">
          <div className="auth-card">
            <div className="auth-card-accent"></div>
            <div className="auth-header">
              <h1>Sign In</h1>
              <p>Access your account to order</p>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {error && (
                <div className="error-message">
                  <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                    <path d="M10 0C4.48 0 0 4.48 0 10C0 15.52 4.48 20 10 20C15.52 20 20 15.52 20 10C20 4.48 15.52 0 10 0ZM11 15H9V13H11V15ZM11 11H9V5H11V11Z" fill="#EF4444" />
                  </svg>
                  <span>{error}</span>
                </div>
              )}

              <div className="form-group">
                <label htmlFor="email">Email Address</label>
                <input
                  type="email" id="email" name="email"
                  value={formData.email} onChange={handleChange}
                  placeholder="juan@bisu.edu.ph" required disabled={loading}
                />
              </div>

              <div className="form-group">
                <label htmlFor="password">Password</label>
                <input
                  type="password" id="password" name="password"
                  value={formData.password} onChange={handleChange}
                  placeholder="••••••••" required disabled={loading}
                />
              </div>

              <button
                type="submit"
                className={`auth-button ${loading ? "loading" : ""}`}
                disabled={loading}
              >
                {loading ? "Signing in..." : "Sign In"}
              </button>

              <div className="auth-footer">
                <p>
                  Don't have an account?{" "}
                  <Link href="/signup" className="toggle-link">Register</Link>
                </p>
              </div>
            </form>
          </div>
        </div>
      </div>

      <Footer />
      <Sidebar
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateCart={(updatedCart) => {
          setCart(updatedCart);
          localStorage.setItem("pendingOrder", JSON.stringify(updatedCart));
        }}
      />
    </>
  );
}
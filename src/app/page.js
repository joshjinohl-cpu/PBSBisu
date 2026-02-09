"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Loader2, Package, Truck, CheckCircle } from "lucide-react";
import "./page.styles.css";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";

export default function Home() {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem("token");
    setIsAuthenticated(!!token);
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="loading-spinner">
        <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
      </div>
    );
  }

  return (
    <div className="page-wrapper">
      <Navbar />

      {/* Hero Section */}
      <section className="hero-section">
        <div
          className="hero-background"
          style={{ backgroundImage: `url('/hero-bg.jpg')` }}
        >
          <div className="hero-overlay"></div>
        </div>

        <div className="hero-content">
          <h1 className="hero-title">
            Production and Business
            <br />
            Services
          </h1>

          <p className="hero-subtitle">
            BISU Candijay Campus - Web-based Ordering & Management System
          </p>

          <div className="hero-buttons">
            <button
              onClick={() => router.push("/catalog")}
              className="btn-primary"
            >
              Browse Catalog
            </button>

            <button
              onClick={() => router.push("/track-order")}
              className="btn-secondary"
            >
              Track Order
            </button>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section">
        <div className="features-container">
          <div className="features-header">
            <h2 className="features-title">
              Why use our Online Services?
            </h2>
            <p className="features-subtitle">
              Streamlining operations for a better campus experience.
            </p>
          </div>

          <div className="features-grid">
            {/* Easy Ordering */}
            <div className="feature-card">
              <div className="feature-icon">
                <svg className="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" />
                  <path d="M12 8v8m-4-4h8" />
                </svg>
              </div>
              <h3 className="feature-title">Easy Ordering</h3>
              <p className="feature-description">
                Browse our complete catalog of fish products and auxiliary services from anywhere.
              </p>
            </div>

            {/* Real-time Tracking */}
            <div className="feature-card">
              <div className="feature-icon">
                <svg className="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2" />
                  <path d="M15 18H9" />
                  <path d="M19 18h2a1 1 0 0 0 1-1v-3.28a1 1 0 0 0-.684-.948l-1.923-.641a1 1 0 0 1-.578-.579l-1.5-4A1 1 0 0 0 16.382 7H15" />
                  <circle cx="7" cy="18" r="2" />
                  <circle cx="17" cy="18" r="2" />
                </svg>
              </div>
              <h3 className="feature-title">Real-time Tracking</h3>
              <p className="feature-description">
                Know exactly when your order is processing, ready for pickup, or completed.
              </p>
            </div>

            {/* Inventory Accuracy */}
            <div className="feature-card">
              <div className="feature-icon">
                <svg className="icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <path d="M9 11l3 3L22 4" />
                  <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
                </svg>
              </div>
              <h3 className="feature-title">Inventory Accuracy</h3>
              <p className="feature-description">
                Automated system ensures product availability and prevents overselling.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <div className="cta-container">
          <h2 className="cta-title">Ready to place an order?</h2>
          <p className="cta-description">
            Login to access exclusive services for faculty and staff, or browse as a guest.
          </p>
          <button
            onClick={() => router.push("/catalog")}
            className="btn-cta"
          >
            Get Started Now
            <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
              <path d="M7.5 15L12.5 10L7.5 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
          </button>
        </div>
      </section>

      {/* Footer */}
      <Footer />
    </div>
  );
}
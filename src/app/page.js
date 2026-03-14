"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Package, Truck, CheckCircle, ArrowRight } from "lucide-react";
import "./page.styles.css";

// Components
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import Sidebar from "@/components/sidebar";
import AnnouncementsBanner from "@/components/announcements-banner";

export default function Home() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // 1. Initial Load: Simulate loading and fetch Cart from LocalStorage
  useEffect(() => {
    // Redirect logged-in users to dashboard unified shell
    const token = localStorage.getItem("token");
    if (token) {
      router.replace("/dashboard?tab=Home");
      return;
    }

    const timer = setTimeout(() => setLoading(false), 500);

    const savedCart = localStorage.getItem("pendingOrder");
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error("Error parsing cart from localStorage", e);
      }
    }
    
    return () => clearTimeout(timer);
  }, []);

  // 2. State Sync: Function para mag-update ang Home state mula sa Sidebar
  const handleUpdateCart = (newCart) => {
    setCart(newCart);
  };

  if (loading) {
    return (
      <div className="spinner-overlay">
        <div className="spinner" />
      </div>
    );
  }

  // Calculate total items for the Navbar badge
  const totalItemsCount = cart.reduce((total, item) => total + item.qty, 0);

  return (
    <div className="page-wrapper">
      {/* Navbar - Cart count is reactive now */}
      <Navbar 
        cartCount={totalItemsCount} 
        onCartClick={() => setIsCartOpen(true)} 
      />

      {/* Hero Section */}
      <section className="hero-section">
        <div 
          className="hero-background" 
          style={{ backgroundImage: `url('/wowers.jpg')` }}
        >
          <div className="hero-overlay"></div>
        </div>

        <div className="hero-content">
          <h1 className="hero-title">Production Business and Services</h1>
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

      {/* Latest Updates mula sa Supabase */}
      <AnnouncementsBanner />

      {/* Why Use Our Online Services? */}
      <section className="features-section">
        <div className="features-container">
          <div className="features-header">
            <h2 className="features-title">Why use our Online Services?</h2>
            <p className="features-subtitle">
              Streamlining operations for a better campus experience.
            </p>
          </div>

          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <Package className="feature-icon-svg" />
              </div>
              <h3 className="feature-card-title">Easy Ordering</h3>
              <p className="feature-card-desc">
                Browse our complete catalog of fish products and auxiliary services from anywhere.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <Truck className="feature-icon-svg" />
              </div>
              <h3 className="feature-card-title">Real-time Tracking</h3>
              <p className="feature-card-desc">
                Know exactly when your order is processing, ready for pickup, or completed.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper">
                <CheckCircle className="feature-icon-svg" />
              </div>
              <h3 className="feature-card-title">Inventory Accuracy</h3>
              <p className="feature-card-desc">
                See what's in stock instantly. No more guessing games.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="cta-section">
        <div className="cta-container">
          <h2 className="cta-title">Ready to place an order?</h2>
          <p className="cta-description">Login to access exclusive services.</p>
          <button onClick={() => router.push("/signin")} className="btn-cta">
            Get Started Now <ArrowRight size={18} />
          </button>
        </div>
      </section>

      <Footer />

      {/* Sidebar - Added onUpdateCart prop for syncing */}
      <Sidebar
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateCart={handleUpdateCart}
      />
    </div>
  );
}
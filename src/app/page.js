"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Package, Truck, CheckCircle, ArrowRight } from "lucide-react";
import "./page.styles.css";

// Components
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import CartSidebar from "@/components/cart-sidebar";
import AnnouncementsBanner from "@/components/announcements-banner";
import HeroSlider3D from "@/components/hero-slider-3d";

export default function Home() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const images = [
    '/image/21.jpg',
    '/image/22.jpg',
    '/image/23.jpg',
    '/image/24.jpg',
    '/image/25.jpg',
    '/image/27.jpg'
  ];

  // 1. Initial Load: Simulate loading and fetch Cart from LocalStorage
  useEffect(() => {
    setMounted(true);
    // Redirect logged-in users to dashboard unified shell
    const token = localStorage.getItem("token");
    const userStr = localStorage.getItem("user");
    
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        const role = (user.role || "").toLowerCase();
        if (role === "admin" || role === "staff") {
          router.replace("/dashboard?tab=Overview");
        } else {
          router.replace("/dashboard?tab=Home");
        }
        return;
      } catch (e) {}
    } else if (token) {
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
  }, [router]);

  // 2. State Sync: Function to update Home state from Sidebar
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
        <div className="hero-split-layout">
          {/* Left Text Content */}
          <div className={`hero-left ${mounted ? 'fade-in-up' : ''}`}>
            <div className="hero-badge-pill">
              <span className="hero-badge-dot"></span>
              Now accepting pre-orders
            </div>
            
            <h1 className="hero-title">
              Production Business<br />& Services
            </h1>
            
            <p className="hero-subtitle">
              BISU Candijay Campus — Web-based ordering & management system
            </p>
            
            <div className="hero-buttons">
              <button 
                onClick={() => router.push("/catalog")} 
                className="btn-primary-outline"
              >
                Browse Catalog
              </button>
              <button 
                onClick={() => router.push("/track-order")} 
                className="btn-secondary-outline"
              >
                Track Order
              </button>
            </div>
          </div>
          
          {/* Right Slider Content */}
          <div className={`hero-right ${mounted ? 'fade-in-up delay-1' : ''}`}>
            <HeroSlider3D images={images} />
          </div>
        </div>

        {/* Ticker Bottom Bar */}
        <div className="hero-ticker-bar">
          <div className="ticker-item">
            <span className="ticker-dot"></span>
            Fresh Bangus · 80kg
            <span className="ticker-badge ticker-harvest">Harvest Fri</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-dot"></span>
            Tilapia · 45kg
            <span className="ticker-badge ticker-available">Available now</span>
          </div>
          <div className="ticker-item">
            <span className="ticker-dot"></span>
            School ID printing
            <span className="ticker-badge ticker-open">Open slots</span>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="features-section" id="features">
        <div className="features-container">
          <div className="features-header">
            <h2 className="features-title">Why choose PBS?</h2>
            <p className="features-subtitle">Experience seamless ordering with our top-tier services.</p>
          </div>
          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon-wrapper icon-bg-blue">
                <Package className="feature-icon-svg" />
              </div>
              <h3 className="feature-card-title">Diverse Catalog</h3>
              <p className="feature-card-desc">
                From fresh fish to office supplies and specialized services, we have everything you need.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper icon-bg-green">
                <Truck className="feature-icon-svg" />
              </div>
              <h3 className="feature-card-title">Real-time Tracking</h3>
              <p className="feature-card-desc">
                Know exactly when your order is processing, ready for pickup, or completed.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon-wrapper icon-bg-purple">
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
        <div className="cta-overlay"></div>
        <div className="cta-container">
          <h2 className="cta-title">Ready to place an order?</h2>
          <p className="cta-description">Login to access exclusive services.</p>
          <button onClick={() => router.push("/signin")} className="btn-cta">
            <span>Get Started Now</span> <ArrowRight className="cta-arrow" size={18} />
          </button>
        </div>
      </section>

      <Footer />

      {/* Sidebar - Added onUpdateCart prop for syncing */}
      <CartSidebar
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
        onUpdateCart={handleUpdateCart}
      />
    </div>
  );
}
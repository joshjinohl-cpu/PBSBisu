import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Package, Truck, CheckCircle, ArrowRight } from "lucide-react";
import "@/app/page.styles.css";
import "./home-view.css";
import AnnouncementsBanner from "@/components/announcements-banner";

export default function HomeView() {
  const router = useRouter();
  const [isAdminOrStaff, setIsAdminOrStaff] = useState(false);

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => {
      const userStr = localStorage.getItem("user");
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          const role = user.role?.toLowerCase();
          setIsAdminOrStaff(role === "admin" || role === "staff");
        } catch (e) {
          // Keep the customer view when stored user data is invalid.
        }
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <div className="page-wrapper" style={{ minHeight: 'auto', padding: '24px' }}>
      {/* Premium Dashboard Hero Section */}
      <section className="dash-hero-container" style={{ minHeight: '360px' }}>
        <div className="dash-hero-bg"></div>
        <div className="dash-hero-overlay"></div>

        <div className="dash-hero-content">
          <h1 className="dash-hero-title">Production Business and Services</h1>
          <p className="dash-hero-subtitle">
            BISU Candijay Campus - Web-based Ordering & Management System
          </p>

          <div className="dash-hero-buttons">
            <button 
              onClick={() => router.push("/dashboard?tab=Catalog")} 
              className="dash-btn-primary"
            >
              {isAdminOrStaff ? "Products and Services" : "Browse Product and Services"}
            </button>
            <button 
              onClick={() => router.push("/dashboard?tab=Orders")} 
              className="dash-btn-secondary"
            >
              {isAdminOrStaff ? "Manage Orders" : "My Orders"}
            </button>
          </div>
        </div>
      </section>

      {/* Latest Updates Section (Removed) */}

      {/* Features Section - For All Users */}
      <section className="features-section dash-features">
        <div className="features-container" style={{ maxWidth: '100%', margin: 0 }}>
          <div className="features-header" style={{ marginBottom: '32px', textAlign: 'left', maxWidth: '100%' }}>
            <h2 className="features-title" style={{ fontSize: '2.2rem', marginBottom: '8px' }}>
              {isAdminOrStaff ? "System Features Overview" : "Why use our Online Services?"}
            </h2>
            <p className="features-subtitle" style={{ margin: '0' }}>
              Streamlining operations for a better campus experience.
            </p>
          </div>

          <div className="features-grid" style={{ maxWidth: '100%', margin: '0', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '24px' }}>
            <div className="feature-card" style={{ padding: '32px 24px', borderRadius: '20px' }}>
              <div className="feature-icon-wrapper icon-bg-blue" style={{ width: '56px', height: '56px', marginBottom: '20px' }}>
                <Package className="feature-icon-svg" style={{ width: '24px', height: '24px' }} />
              </div>
              <h3 className="feature-card-title" style={{ fontSize: '1.25rem' }}>Easy Ordering</h3>
              <p className="feature-card-desc" style={{ fontSize: '0.95rem' }}>
                Browse our complete catalog of fish products and auxiliary services from anywhere.
              </p>
            </div>

            <div className="feature-card" style={{ padding: '32px 24px', borderRadius: '20px' }}>
              <div className="feature-icon-wrapper icon-bg-green" style={{ width: '56px', height: '56px', marginBottom: '20px' }}>
                <Truck className="feature-icon-svg" style={{ width: '24px', height: '24px' }} />
              </div>
              <h3 className="feature-card-title" style={{ fontSize: '1.25rem' }}>Real-time Tracking</h3>
              <p className="feature-card-desc" style={{ fontSize: '0.95rem' }}>
                Know exactly when your order is processing, ready for pickup, or completed.
              </p>
            </div>

            <div className="feature-card" style={{ padding: '32px 24px', borderRadius: '20px' }}>
              <div className="feature-icon-wrapper icon-bg-purple" style={{ width: '56px', height: '56px', marginBottom: '20px' }}>
                <CheckCircle className="feature-icon-svg" style={{ width: '24px', height: '24px' }} />
              </div>
              <h3 className="feature-card-title" style={{ fontSize: '1.25rem' }}>Inventory Accuracy</h3>
              <p className="feature-card-desc" style={{ fontSize: '0.95rem' }}>
                 See what&apos;s in stock instantly. No more guessing games.
              </p>
            </div>
          </div>
        </div>
      </section>

    </div>
  );
}

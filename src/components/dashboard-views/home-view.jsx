import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Package, Truck, CheckCircle, ArrowRight } from "lucide-react";
import "@/app/page.styles.css";
import AnnouncementsBanner from "@/components/announcements-banner";

export default function HomeView() {
  const router = useRouter();
  const [isAdminOrStaff, setIsAdminOrStaff] = useState(false);

  useEffect(() => {
    const userStr = localStorage.getItem("user");
    if (userStr) {
      try {
        const user = JSON.parse(userStr);
        const role = user.role?.toLowerCase();
        if (role === "admin" || role === "staff") {
          setIsAdminOrStaff(true);
        }
      } catch (e) {}
    }
  }, []);

  return (
    <div className="page-wrapper" style={{ minHeight: 'auto' }}>
      {/* Hero Section */}
      <section className="hero-section" style={{ minHeight: isAdminOrStaff ? '350px' : '400px' }}>
        <div 
          className="hero-background" 
          style={{ backgroundImage: `url('/wowers.jpg')` }}
        >
          <div className="hero-overlay"></div>
        </div>

        <div className="hero-content">
          <h1 className="hero-title" style={{ fontSize: '2.5rem' }}>Production Business and Services</h1>
          <p className="hero-subtitle">
            BISU Candijay Campus - Web-based Ordering & Management System
          </p>

          <div className="hero-buttons">
            <button 
              onClick={() => router.push("/dashboard?tab=Catalog")} 
              className="btn-primary"
            >
              {isAdminOrStaff ? "Products and Services" : "Browse Catalog"}
            </button>
            <button 
              onClick={() => router.push("/dashboard?tab=Orders")} 
              className="btn-secondary"
            >
              {isAdminOrStaff ? "Orders" : "My Orders"}
            </button>
          </div>
        </div>
      </section>

      {/* Latest Updates Section */}
      <AnnouncementsBanner />

      {/* Features Section - Only for Customers */}
      {!isAdminOrStaff && (
        <section className="features-section" style={{ padding: '60px 0' }}>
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
      )}
      <div style={{ marginTop: 'auto', paddingTop: '60px', paddingBottom: '40px', display: 'flex', justifyContent: 'center', opacity: 0.8 }}>
        <button className="show-team-btn" onClick={() => setIsModalOpen(true)}>
          <Code size={18} />
          Meet the Developers
        </button>
      </div>

      {isModalOpen && (
        <div className="credits-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="credits-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setIsModalOpen(false)}>
              <X size={20} />
            </button>
            
            <div className="modal-inner">
              <div className="team-flex-layout">
                <div className="team-header">
                  <div className="team-banner-wrap">
                    <img src="/wowers.jpg" className="team-banner-img" alt="PBS Team" />
                  </div>
                  <h2 className="team-title">Meet the Developers</h2>
                  <p className="team-subtitle">
                    The creative minds behind the Production Business and Services system, 
                    dedicated to building innovative technological solutions for BISU Candijay Campus.
                  </p>
                </div>
                
                <div className="team-slider-wrapper">
                  <div className="team-slider-view">
                    <div 
                      className="team-slider-track"
                      style={{ transform: `translateX(-${currentSlide * 100}%)` }}
                    >
                      {developers.map(m => (
                        <div key={m.id} className="member-card-wrap">
                          <div className="member-card">
                            <div className="member-photo-wrap">
                              <img 
                                src={`/${m.img}`} 
                                className="member-img"
                                onError={(e) => e.target.src = '/wowers.jpg'}
                                alt={m.name}
                              />
                            </div>
                            <div className="member-info">
                              <h3 className="member-name">{m.name}</h3>
                              <p className="member-role">{m.role}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="slider-dots">
                    {developers.map((_, i) => (
                      <div 
                        key={i} 
                        className={`slider-dot ${currentSlide === i ? 'active' : ''}`}
                        onClick={() => setCurrentSlide(i)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

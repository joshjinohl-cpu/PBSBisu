"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import "./dashboard.styles.css";
import Overview from "./overview/page";
import Users from "./users/page";
import { User, Bell, ShoppingCart } from "lucide-react";

export default function Dashboard() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState("Overview");

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/signin");
      return;
    }

    setUser({ name: "PBS Administrator" });
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    router.push("/");
  };

  return (
    <div className="dashboard-container">
      {/* Header Navigation */}
      <nav className="dashboard-nav">
        <div className="nav-content">
          <div className="nav-left">
            {/* Logo */}
            <div className="logo-container">
              <div className="logo-text">PBS</div>
              <div className="logo-subtitle">BISU Candijay</div>
            </div>

            {/* Main Navigation */}
            <div className="nav-links">
              <a href="#" className="nav-link">
                Home
              </a>
              <a href="#" className="nav-link">
                Catalog
              </a>
              <a href="#" className="nav-link">
                Track Order
              </a>
              <a href="#" className="nav-link active">
                Admin Dashboard
              </a>
            </div>
          </div>

          {/* Right Side */}
          <div className="nav-right">
            <button className="nav-button">
              <span className="icon">
                <User size={20} />
              </span>
              <span className="text">Admin Staff Joros</span>
            </button>

            <button className="nav-button">
              <span className="icon">
                <Bell size={20} />
              </span>
            </button>

            <button className="nav-button">
              <span className="icon">
                <ShoppingCart size={20} />
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Dashboard Header */}
      <div className="dashboard-header">
        <div className="header-content">
          <div className="header-top">
            <div className="header-text">
              <h1 className="dashboard-title">Admin Dashboard</h1>
              <p className="dashboard-subtitle">
                Welcome back, PBS Administrator
              </p>
            </div>
            <div className="header-actions">
              <button className="btn-secondary">Export Report</button>
              <button className="btn-primary">System Settings</button>
            </div>
          </div>

          {/* Tabs */}
          <div className="tabs-container">
            {["Overview", "Inventory", "Orders", "Customers", "Users"].map(
              (tab) => (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`tab ${activeTab === tab ? "tab-active" : ""}`}
                >
                  {tab}
                </button>
              )
            )}
          </div>
        </div>
      </div>

      {/* Main Content */}
      <main className="dashboard-main">
        {(() => {
          switch (activeTab) {
            case "Overview":
              return <Overview />;
            case "Users":
              return <Users />;
            default:
              return null;
          }
        })()}
      </main>

      {/* Footer */}
      <footer className="dashboard-footer">
        <div className="footer-content">
          <div className="footer-grid">
            {/* About */}
            <div className="footer-section">
              <h3 className="footer-title">PBS - BISU Candijay</h3>
              <p className="footer-text">
                Production and Business Services Unit. Providing quality
                products and services to the BISU community and beyond.
              </p>
            </div>

            {/* Quick Links */}
            <div className="footer-section">
              <h3 className="footer-title">Quick Links</h3>
              <ul className="footer-links">
                <li>
                  <a href="#">Catalog</a>
                </li>
                <li>
                  <a href="#">Track Order</a>
                </li>
                <li>
                  <a href="#">About Us</a>
                </li>
                <li>
                  <a href="#">Contact</a>
                </li>
              </ul>
            </div>

            {/* Contact */}
            <div className="footer-section">
              <h3 className="footer-title">Contact Us</h3>
              <ul className="footer-links">
                <li>Cogtong, Candijay, Bohol</li>
                <li>pbs@bisu.edu.ph</li>
                <li>+63 912 345 6789</li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            © 2026 BISU Candijay Campus. All rights reserved.
          </div>
        </div>
      </footer>
    </div>
  );
}

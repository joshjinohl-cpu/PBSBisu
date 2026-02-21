"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import "./dashboard.styles.css";
// Mga imports ng sub-pages (Tinanggal na ang Users import dito)
import Overview from "./overview/page";
import Customers from "./customers/page";
import Inventory from "./inventory/page";
import OrdersPage from "./orders/page"; 
import { User, Bell, ShoppingCart, LogOut } from "lucide-react"; 

export default function Dashboard() {
  const router = useRouter();
  const [userData, setUserData] = useState(null);
  const [activeTab, setActiveTab] = useState("Overview");

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (!token) {
      router.push("/signin");
      return;
    }

    if (storedUser) {
      try {
        setUserData(JSON.parse(storedUser));
      } catch (error) {
        setUserData({ name: "Admin Staff" });
      }
    }
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("userRole");
    localStorage.removeItem("user");
    router.push("/");
  };

  return (
    <div className="dashboard-container">
      {/* Navigation Bar */}
      <nav className="dashboard-nav">
        <div className="nav-content">
          <div className="nav-left">
            <div className="logo-container">
              <div className="logo-text">PBS</div>
              <div className="logo-subtitle">BISU Candijay</div>
            </div>
            <div className="nav-links">
              <a href="/" className="nav-link">Home</a>
              <a href="/catalog" className="nav-link">Catalog</a>
              <a href="/track-order" className="nav-link">Track Order</a>
              <a href="#" className="nav-link active">Admin Dashboard</a>
            </div>
          </div>

          <div className="nav-right">
            <button className="nav-button user-profile">
              <span className="icon"><User size={20} /></span>
              <span className="text">{userData?.name || "Admin Staff"}</span>
            </button>

            <button className="nav-button logout-btn" onClick={handleLogout} title="Logout">
              <span className="icon"><LogOut size={20} /></span>
            </button>

            <button className="nav-button">
              <span className="icon"><Bell size={20} /></span>
            </button>

            <button className="nav-button">
              <span className="icon"><ShoppingCart size={20} /></span>
            </button>
          </div>
        </div>
      </nav>

      {/* Dashboard Header */}
      <header className="dashboard-header">
        <div className="header-content">
          <div className="header-top">
            <div>
              <h1 className="dashboard-title">Admin Dashboard</h1>
              <p className="dashboard-subtitle">Welcome back, {userData?.name || "Administrator"}</p>
            </div>
            <div className="header-actions">
              <button className="btn-secondary">Export Report</button>
              <button className="btn-primary">System Settings</button>
            </div>
          </div>

          <div className="tabs-container">
            {/* Inalis na ang "Users" sa listahan ng tabs */}
            {["Overview", "Inventory", "Orders", "Customers"].map((tabName) => (
              <button
                key={tabName}
                className={`tab ${activeTab === tabName ? "tab-active" : ""}`}
                onClick={() => setActiveTab(tabName)}
              >
                {tabName}
              </button>
            ))}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="dashboard-main">
        {(() => {
          switch (activeTab) {
            case "Overview": return <Overview />;
            case "Customers": return <Customers />;
            case "Inventory": return <Inventory />;
            case "Orders": return <OrdersPage />; 
            default: return <Overview />;
          }
        })()}
      </main>

      <footer className="dashboard-footer">
        <div className="footer-content">
          <div className="footer-bottom">
            <p>&copy; 2026 Production and Business Services - BISU Candijay</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
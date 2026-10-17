"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import Inventory from "../dashboard/inventory/page";
import OrdersPage from "../dashboard/orders/page";
import SystemSettings from "../dashboard/settings/page";
import "../dashboard/dashboard.styles.css";
import "./staff.styles.css";
import {
  Package,
  ClipboardList,
  Settings,
  X,
  Home,
  ChevronRight,
  Menu,
  LogOut,
  User,
} from "lucide-react";

export default function StaffDashboard() {
  const router = useRouter();
  const [userData, setUserData] = useState(null);
  const [activeTab, setActiveTab] = useState("Inventory");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    const role = (localStorage.getItem("userRole") || "").toLowerCase();

    if (!token) { router.push("/signin"); return; }
    if (role === "admin") { router.push("/dashboard"); return; }
    if (role !== "staff") { router.push("/catalog"); return; }

    if (!storedUser) return;

    const frame = window.requestAnimationFrame(() => {
      try { setUserData(JSON.parse(storedUser)); }
      catch { setUserData({ name: "Staff" }); }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [router]);

  // Lock body scroll when sidebar open on mobile
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [sidebarOpen]);

  if (!userData) return null;

  const navItems = [
    { name: "Home",      icon: Home,          action: () => router.push("/") },
    { name: "Inventory", icon: Package,        action: () => { setActiveTab("Inventory"); setSidebarOpen(false); } },
    { name: "Orders",    icon: ClipboardList,  action: () => { setActiveTab("Orders");    setSidebarOpen(false); } },
    { name: "Settings",  icon: Settings,       action: () => { setSettingsOpen(true);     setSidebarOpen(false); } },
  ];

  const handleLogout = () => {
    localStorage.clear();
    router.push("/signin");
  };

  return (
    <div className="staff-page">

      {/* ── Top Header Bar ── */}
      <header className="staff-topbar">
        <button
          className="staff-menu-btn"
          onClick={() => setSidebarOpen(true)}
          aria-label="Open menu"
        >
          <Menu size={20} />
        </button>

        <div className="staff-topbar-title">
          <span className="staff-topbar-label">
            {activeTab === "Inventory" ? "Product Inventory" : "Orders"}
          </span>
        </div>

        <div className="staff-topbar-right">
          <div className="staff-user-chip">
            <div className="staff-chip-avatar">
              <User size={13} fill="currentColor" />
            </div>
            <span className="staff-chip-name">{userData?.name || "Staff"}</span>
          </div>
        </div>
      </header>

      {/* ── Sidebar Overlay ── */}
      {sidebarOpen && (
        <div
          className="staff-sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Left Sidebar ── */}
      <aside className={`staff-sidebar ${sidebarOpen ? "staff-sidebar-open" : ""}`}>

        {/* Sidebar Header */}
        <div className="staff-sidebar-header">
          <div className="staff-sidebar-brand">
            <span className="staff-brand-pbs">PBS</span>
            <span className="staff-brand-sub">BISU Candijay</span>
          </div>
          <button
            className="staff-sidebar-close"
            onClick={() => setSidebarOpen(false)}
          >
            <X size={17} />
          </button>
        </div>

        {/* User Info */}
        <div className="staff-sidebar-user">
          <div className="staff-sidebar-avatar">
            <User size={17} fill="currentColor" />
          </div>
          <div className="staff-sidebar-userinfo">
            <span className="staff-sidebar-username">{userData?.name || "Staff"}</span>
            <span className="staff-sidebar-role">Staff</span>
          </div>
        </div>

        {/* Nav Items */}
        <nav className="staff-sidebar-nav">
          <p className="staff-nav-label">Navigation</p>
          {navItems.map(({ name, icon: Icon, action }) => {
            const isActive = (name === "Inventory" || name === "Orders") && activeTab === name;
            return (
              <button
                key={name}
                className={`staff-nav-item ${isActive ? "staff-nav-active" : ""}`}
                onClick={action}
              >
                <span className="staff-nav-icon">
                  <Icon size={17} />
                </span>
                <span className="staff-nav-label-text">{name}</span>
                <ChevronRight size={13} className="staff-nav-chevron" />
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="staff-sidebar-footer">
          <button className="staff-logout-btn" onClick={handleLogout}>
            <span className="staff-nav-icon">
              <LogOut size={17} />
            </span>
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* ── Main Content ── */}
      <main className="staff-main">
        {activeTab === "Inventory" && <Inventory />}
        {activeTab === "Orders"    && <OrdersPage />}
      </main>

      {/* ── Settings Modal ── */}
      {settingsOpen && (
        <div
          className="staff-settings-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}
        >
          <div className="staff-settings-modal">
            <div className="staff-settings-topbar">
              <div className="staff-settings-title">
                <Settings size={17} />
                <span>System Settings</span>
              </div>
              <button
                className="staff-settings-close"
                onClick={() => setSettingsOpen(false)}
              >
                <X size={19} />
              </button>
            </div>
            <div className="staff-settings-body">
              <SystemSettings />
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}

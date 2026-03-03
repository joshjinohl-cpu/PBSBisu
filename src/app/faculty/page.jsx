"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Navbar from "@/components/navbar";
import Footer from "@/components/footer";
import Inventory from "../dashboard/inventory/page";
import OrdersPage from "../dashboard/orders/page";
import SystemSettings from "../dashboard/settings/page";
import "../dashboard/dashboard.styles.css";
import "./faculty.styles.css";
import { Package, ClipboardList, Settings, X } from "lucide-react";

export default function FacultyDashboard() {
  const router = useRouter();
  const [userData, setUserData] = useState(null);
  const [activeTab, setActiveTab] = useState("Inventory");
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");
    const role = (localStorage.getItem("userRole") || "").toLowerCase();

    if (!token) { router.push("/signin"); return; }
    if (role === "admin") { router.push("/dashboard"); return; }
    if (role !== "faculty" && role !== "faculty/employee") {
      router.push("/catalog"); return;
    }

    if (storedUser) {
      try { setUserData(JSON.parse(storedUser)); }
      catch { setUserData({ name: "Faculty" }); }
    }
  }, [router]);

  if (!userData) return null;

  const tabs = [
    { name: "Inventory", icon: <Package size={15} /> },
    { name: "Orders",    icon: <ClipboardList size={15} /> },
  ];

  return (
    <div className="fac-page">

      {/* ── Same Navbar as catalog/home pages ───────────────────────────── */}
      <Navbar />

      {/* ── Faculty Header ───────────────────────────────────────────────── */}
      <div className="fac-header">
        <div className="fac-header-inner">
          <div className="fac-header-top">
            <div>
              <h1 className="fac-title">Faculty Portal</h1>
              <p className="fac-subtitle">Welcome back, {userData?.name || "Faculty Member"}</p>
            </div>
            <button className="fac-settings-btn" onClick={() => setSettingsOpen(true)}>
              <Settings size={15} />
              System Settings
            </button>
          </div>

          {/* Tabs */}
          <div className="fac-tabs">
            {tabs.map(({ name, icon }) => (
              <button
                key={name}
                className={`fac-tab ${activeTab === name ? "fac-tab-active" : ""}`}
                onClick={() => setActiveTab(name)}
              >
                {icon} {name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Content ──────────────────────────────────────────────────────── */}
      <main className="fac-main">
        {activeTab === "Inventory" && <Inventory />}
        {activeTab === "Orders"    && <OrdersPage />}
      </main>

      {/* ── System Settings Modal ────────────────────────────────────────── */}
      {settingsOpen && (
        <div
          className="settings-modal-overlay"
          onClick={(e) => { if (e.target === e.currentTarget) setSettingsOpen(false); }}
        >
          <div className="settings-modal">
            <div className="settings-modal-topbar">
              <div className="settings-modal-title">
                <Settings size={18} />
                <span>System Settings</span>
              </div>
              <button className="settings-modal-close" onClick={() => setSettingsOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="settings-modal-body">
              <SystemSettings />
            </div>
          </div>
        </div>
      )}

      {/* ── Footer ───────────────────────────────────────────────────────── */}
      <Footer />
    </div>
  );
}
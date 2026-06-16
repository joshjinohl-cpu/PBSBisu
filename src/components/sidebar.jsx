"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  LogOut, Settings, 
  LayoutDashboard, Package, ShoppingCart,
  Users, BarChart3, ChevronLeft, ChevronRight, Menu,
  Megaphone, CalendarCheck, Home, BookOpen, Printer, ShoppingBag, UserCog,
  Trash2, GraduationCap, Wallet, Waves, Scissors, Receipt, HandCoins, Key
} from "lucide-react";

// Admin navigation items
const ADMIN_NAV_ITEMS = [
  { key: "Home",          label: "Home",               icon: Home },
  { key: "Catalog",       label: "Product & Services", icon: BookOpen },
  { key: "Overview",      label: "Overview",           icon: LayoutDashboard },
  { key: "Announcements", label: "Post Announcement",  icon: Megaphone },
  { key: "Inventory",     label: "Inventory",          icon: Package },
  { key: "Orders",        label: "Orders",             icon: ShoppingBag },
  { key: "Services",      label: "Services",           icon: Printer },
  { key: "Reservations",  label: "Reservations",       icon: CalendarCheck },
  { key: "Customers",     label: "Customers",          icon: Users },
  { key: "Staff",         label: "Staff",              icon: UserCog },
  { key: "OtpRequests",   label: "OTP Requests",       icon: Key },
  { key: "Reports",       label: "Reports",            icon: BarChart3 },
  { key: "SchoolYears",   label: "School Years",       icon: GraduationCap },
  { key: "Fishpond",      label: "Fishpond Income",    icon: Waves },
  { key: "Cutoffs",       label: "Cutoff Periods",     icon: Scissors },
  { key: "Credits",       label: "Credits / Utang",     icon: HandCoins },
  { key: "Receipts",      label: "Receipts",           icon: Receipt },
  { key: "Funds",         label: "Funds & Savings",    icon: Wallet },
  { key: "Archive",       label: "Trash & Archive",    icon: Trash2 },
];

// Customer navigation items
const CUSTOMER_NAV_ITEMS = [
  { key: "Home",         label: "Home",               icon: Home },
  { key: "Catalog",      label: "Product & Services", icon: BookOpen },
  { key: "Orders",       label: "My Orders",          icon: ShoppingBag },
  { key: "Reservations", label: "My Reservations",    icon: CalendarCheck },
];

// Staff navigation items
const STAFF_NAV_ITEMS = [
  { key: "Home",         label: "Home",               icon: Home },
  { key: "Inventory",    label: "Inventory",          icon: Package },
  { key: "Orders",       label: "Orders",             icon: ShoppingBag },
  { key: "Announcements",label: "Post Announcement",  icon: Megaphone },
  { key: "Services",     label: "Services",           icon: Printer },
  { key: "Reservations", label: "Reservations",       icon: CalendarCheck },
  { key: "Customers",    label: "Customers",          icon: Users },
  { key: "Reports",      label: "Reports",            icon: BarChart3 },
  { key: "SchoolYears",   label: "School Years",       icon: GraduationCap },
  { key: "Fishpond",      label: "Fishpond Income",    icon: Waves },
  { key: "Cutoffs",       label: "Cutoff Periods",     icon: Scissors },
  { key: "Credits",       label: "Credits / Utang",     icon: HandCoins },
  { key: "Receipts",      label: "Receipts",           icon: Receipt },
  { key: "Funds",         label: "Funds & Savings",    icon: Wallet },
  { key: "Archive",      label: "Trash & Archive",    icon: Trash2 },
];

export default function Sidebar({ 
  userData, 
  activeTab, 
  setActiveTab, 
  sidebarCollapsed, 
  setSidebarCollapsed, 
  mobileSidebarOpen, 
  setMobileSidebarOpen,
  setIsCartOpen,
  cartCount = 0,
  newCustomerCount = 0,
  pendingOtpCount = 0,
  pendingOrdersCount = 0,
  pendingReservationsCount = 0,
  onLogout,
  onOpenSettings
}) {
  const router = useRouter();

  const getNavItems = () => {
    const role = userData?.role?.toLowerCase();
    if (role === "admin") return ADMIN_NAV_ITEMS;
    if (role === "staff") return STAFF_NAV_ITEMS;
    return CUSTOMER_NAV_ITEMS;
  };

  return (
    <aside className={`db-sidebar ${mobileSidebarOpen ? "db-sidebar-mobile-open" : ""} ${sidebarCollapsed ? "db-collapsed" : ""}`}>
      {/* Sidebar Brand/Logo */}
      <div className="db-sidebar-brand">
        <div className="db-brand-logo">
          <img src="/logo.png" alt="PBS Logo" className="db-brand-image" />
        </div>
        <button
          className="db-collapse-btn db-desktop-only"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
        >
          {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Navigation Links based on user role */}
      <nav className="db-sidebar-nav">
        <div className="db-nav-label">{!sidebarCollapsed && "MAIN MENU"}</div>
        {getNavItems().map(({ key, label, icon: Icon, href }) => (
          <button
            key={key}
            className={`db-nav-item ${activeTab === key ? "db-nav-active" : ""}`}
            onClick={() => { 
              if (href) {
                router.push(href);
              } else {
                router.push(`/dashboard?tab=${key}`);
              }
              setMobileSidebarOpen(false); 
            }}
          >
            <span className="db-nav-icon"><Icon size={19} /></span>
            {!sidebarCollapsed && (
              <>
                <span className="db-nav-text">{label}</span>
                {key === "Customers" && newCustomerCount > 0 && (
                  <span className="db-sidebar-badge db-badge-new">{newCustomerCount}</span>
                )}
                {key === "OtpRequests" && pendingOtpCount > 0 && (
                  <span className="db-sidebar-badge db-badge-new">{pendingOtpCount}</span>
                )}
                {key === "Orders" && pendingOrdersCount > 0 && (userData?.role === "admin" || userData?.role === "staff") && (
                  <span className="db-sidebar-badge db-badge-new">{pendingOrdersCount}</span>
                )}
                {key === "Reservations" && pendingReservationsCount > 0 && (userData?.role === "admin" || userData?.role === "staff") && (
                  <span className="db-sidebar-badge db-badge-new">{pendingReservationsCount}</span>
                )}
              </>
            )}
          </button>
        ))}
        
        {/* Shopping Cart button — visible for customers only */}
        {userData?.role !== "admin" && userData?.role !== "staff" && (
          <button
            className="db-nav-item db-nav-cart-btn"
            onClick={() => { setIsCartOpen(true); setMobileSidebarOpen(false); }}
          >
            <span className="db-nav-icon"><ShoppingCart size={19} /></span>
            {!sidebarCollapsed && (
              <>
                <span className="db-nav-text">Shopping Cart</span>
                {cartCount > 0 && <span className="db-sidebar-badge">{cartCount}</span>}
              </>
            )}
          </button>
        )}
      </nav>

      {/* Sidebar Footer: Settings and Logout */}
      <div className="db-sidebar-footer">
        <button className="db-nav-item" onClick={onOpenSettings}>
          <span className="db-nav-icon"><Settings size={19} /></span>
          {!sidebarCollapsed && <span className="db-nav-text">Settings</span>}
        </button>
        <button className="db-nav-item db-nav-logout" onClick={onLogout}>
          <span className="db-nav-icon"><LogOut size={19} /></span>
          {!sidebarCollapsed && <span className="db-nav-text">Logout</span>}
        </button>
      </div>
    </aside>
  );
}

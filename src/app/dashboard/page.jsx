"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation"; 
import "./dashboard.styles.css";

// Tab Components
import Overview from "./overview/page";
import Customers from "./customers/page";
import Inventory from "./inventory/page";
import OrdersPage from "./orders/page";
import ReportsPage from "./reports/page";
import SystemSettings from "./settings/page";
import PostAnnouncement from "./CRT_announcements/page";
import MyReservations from "./reservation/page";
import AdminReservations from "./admin_reservations/page";
import HomeView from "@/components/dashboard-views/home-view";
import CatalogView from "@/components/dashboard-views/catalog-view";
import AuxiliaryServices from "./auxiliary_services/page";
import StaffPage from "./staff/page";
import Sidebar from "@/components/sidebar";
import ArchivePage from "./archive/page";
import SchoolYearsPage from "./school_years/page";
import FundsPage from "./funds/page";
import FishpondIncomePage from "./fishpond_income/page";
import CutoffsPage from "./cutoffs/page";
import ReceiptsPage from "./receipts/page";
import CreditsPage from "./credits/page";

import {
  LogOut, Settings, X,
  LayoutDashboard, Package, ShoppingCart,
  Users, BarChart3, ChevronLeft, ChevronRight, Menu,
  Megaphone, CalendarCheck, Home, BookOpen, Printer, ShoppingBag, UserCog,
  Trash2, GraduationCap, Wallet, Waves, Scissors, Receipt, HandCoins
} from "lucide-react";

// Admin navigation items including Trash & Archive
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
  { key: "Reports",      label: "Reports",            icon: BarChart3 },
  { key: "Archive",      label: "Trash & Archive",    icon: Trash2 },
];

export default function DashboardPage() {
  return (
    <Suspense fallback={<div>Loading Dashboard...</div>}>
      <Dashboard />
    </Suspense>
  );
}

function Dashboard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [userData, setUserData] = useState(null);
  const [activeTab, setActiveTab] = useState("Home");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [newCustomerCount, setNewCustomerCount] = useState(0);

  // Set active tab from URL query parameter
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) {
      setActiveTab(tab);
    }
  }, [searchParams]);

  // Initialize user session and redirect if not logged in
  useEffect(() => {
    const token = localStorage.getItem("token");
    const storedUser = localStorage.getItem("user");

    if (!token) { 
      router.push("/signin"); 
      return; 
    }
    
    if (storedUser) {
      try { 
        const user = JSON.parse(storedUser);
        setUserData(user); 

        // Set default tab to Home if no tab query param
        if (!searchParams.get("tab")) {
          setActiveTab("Home");
        }

        // Fetch pending customer count badge for admin and staff
        if (user.role === "admin" || user.role === "staff") {
          fetchNewCustomerCount();
        }
      } 
      catch (e) { 
        setUserData({ name: "Admin" }); 
      }
    }
  }, [router]);

  // Fetch count of inactive/pending users for the Customers badge
  const fetchNewCustomerCount = async () => {
    try {
      const { supabase } = await import("@/lib/supabase");
        const { count, error } = await supabase
          .from('users')
          .select('*, user_roles!inner(role_name)', { count: 'exact', head: true })
          .not('status', 'eq', 'active')
          .neq('user_roles.role_name', 'admin');

      if (!error) setNewCustomerCount(count || 0);
    } catch (e) {}
  };

  // Sync cart state with localStorage on change
  useEffect(() => {
    const syncCart = () => {
      const saved = localStorage.getItem("pendingOrder");
      if (saved) {
        try { setCart(JSON.parse(saved)); } catch (e) {}
      } else {
        setCart([]);
      }
    };
    syncCart();
    window.addEventListener("storage", syncCart);
    return () => window.removeEventListener("storage", syncCart);
  }, []);

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/";
  };

  // Render the correct page component based on active tab and user role
  const renderContent = () => {
    // Customer view — limited tabs only
    if (userData?.role !== "admin" && userData?.role !== "staff") {
      switch (activeTab) {
        case "Home":         return <HomeView />;
        case "Catalog":      return <CatalogView />;
        case "Orders":       return <OrdersPage />;
        case "Reservations": return <MyReservations />;
        default:             return <HomeView />;
      }
    }

    // Admin and Staff view — full access
    switch (activeTab) {
      case "Home":          return <HomeView />;
      case "Catalog":       return <CatalogView />;
      case "Overview":      return <Overview />;
      case "Announcements": return <PostAnnouncement />;
      case "Inventory":     return <Inventory />;
      case "Orders":        return <OrdersPage />;
      case "Services":      return <AuxiliaryServices />;
      case "Reservations":  return <AdminReservations />;
      case "Customers":     return <Customers />;
      case "Staff":         return <StaffPage />;
      case "Reports":       return <ReportsPage />;
      case "SchoolYears":   return <SchoolYearsPage />;
      case "Fishpond":      return <FishpondIncomePage />;
      case "Cutoffs":       return <CutoffsPage />;
      case "Credits":       return <CreditsPage />;
      case "Receipts":      return <ReceiptsPage />;
      case "Funds":         return <FundsPage />;
      case "Archive":       return <ArchivePage />;
      default:              return <Overview />;
    }
  };

  return (
    <div className={`db-layout ${sidebarCollapsed ? "db-collapsed" : ""}`}>
      
      {/* Sidebar Navigation */}
      <aside className={`db-sidebar ${mobileSidebarOpen ? "db-sidebar-mobile-open" : ""}`}>
        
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
          {(() => {
            const role = userData?.role?.toLowerCase();
            if (role === "admin") return ADMIN_NAV_ITEMS;
            if (role === "staff") return STAFF_NAV_ITEMS;
            return CUSTOMER_NAV_ITEMS;
          })().map(({ key, label, icon: Icon, href }) => (
            <button
              key={key}
              className={`db-nav-item ${activeTab === key ? "db-nav-active" : ""}`}
              onClick={() => { 
                if (href) {
                  router.push(href);
                } else {
                  setActiveTab(key); 
                }
                setMobileSidebarOpen(false); 
              }}
            >
              <span className="db-nav-icon"><Icon size={19} /></span>
              {!sidebarCollapsed && (
                <>
                  <span className="db-nav-text">{label}</span>
                  {/* Show badge on Customers tab if there are pending users */}
                  {key === "Customers" && newCustomerCount > 0 && (
                    <span className="db-sidebar-badge db-badge-new">{newCustomerCount}</span>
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
                  {cart.length > 0 && <span className="db-sidebar-badge">{cart.length}</span>}
                </>
              )}
            </button>
          )}
        </nav>

        {/* Sidebar Footer: Settings and Logout */}
        <div className="db-sidebar-footer">
          <button className="db-nav-item" onClick={() => setSettingsOpen(true)}>
            <span className="db-nav-icon"><Settings size={19} /></span>
            {!sidebarCollapsed && <span className="db-nav-text">Settings</span>}
          </button>
          <button className="db-nav-item db-nav-logout" onClick={handleLogout}>
            <span className="db-nav-icon"><LogOut size={19} /></span>
            {!sidebarCollapsed && <span className="db-nav-text">Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay — closes sidebar when tapped outside */}
      {mobileSidebarOpen && (
        <div
          className="db-mobile-overlay"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      {/* Main Content Area */}
      <div className="db-main-area">
        
        {/* Top Header Bar */}
        <header className="db-topbar">
          <div className="db-topbar-left">
            {/* Mobile menu toggle button */}
            <button
              className="db-mobile-menu-btn"
              onClick={() => setMobileSidebarOpen(true)}
            >
              <Menu size={20} />
            </button>
            {/* Page title based on active tab */}
            <h1 className="db-page-title">
              {(() => {
                const role = userData?.role?.toLowerCase();
                const items = role === "admin" 
                  ? ADMIN_NAV_ITEMS 
                  : (role === "staff" ? STAFF_NAV_ITEMS : CUSTOMER_NAV_ITEMS);
                return items.find(n => n.key === activeTab)?.label || activeTab;
              })()}
            </h1>
          </div>
          <div className="db-topbar-right">
            {/* Cart button in topbar — for customers only */}
            {userData?.role !== "admin" && userData?.role !== "staff" && (
              <button 
                className="db-topbar-btn cart-trigger" 
                onClick={() => setIsCartOpen(true)}
                title="View Cart"
              >
                <ShoppingCart size={19} />
                {cart.length > 0 && <span className="db-cart-badge">{cart.length}</span>}
              </button>
            )}
            {/* User avatar and name display */}
            <div className="db-topbar-user">
              <div className="db-topbar-avatar">
                {userData?.fullname?.charAt(0) || userData?.name?.charAt(0) || "U"}
              </div>
              <span className="db-topbar-username">
                {userData?.fullname || userData?.name || "User"}
              </span>
            </div>
          </div>
        </header>

        {/* Render active tab content */}
        <main className="db-content">
          {renderContent()}
        </main>
      </div>

      {/* System Settings Modal */}
      {settingsOpen && (
        <div
          className="settings-modal-overlay"
          onClick={() => setSettingsOpen(false)}
        >
          <div className="settings-modal" onClick={e => e.stopPropagation()}>
            <div className="settings-modal-topbar">
              <span>System Settings</span>
              <button onClick={() => setSettingsOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <div className="settings-modal-body">
              <SystemSettings />
            </div>
          </div>
        </div>
      )}

      {/* Cart Sidebar Drawer */}
      <Sidebar 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
        cart={cart} 
        onUpdateCart={setCart} 
      />
    </div>
  );
}
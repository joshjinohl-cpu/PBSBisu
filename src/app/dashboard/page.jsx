"use client";

import { useEffect, useState, Suspense, useRef } from "react";
import { useRouter, useSearchParams } from "next/navigation"; 
import "./dashboard.styles.css";
import Sidebar from "@/components/sidebar";
import CartSidebar from "@/components/cart-sidebar";
import Footer from "@/components/footer";
import dynamic from "next/dynamic";

// Dynamically imported Tab Components for better performance and to fix CSS preload warnings
const Overview = dynamic(() => import("./overview/page"), { fallback: <div>Loading Overview...</div> });
const Customers = dynamic(() => import("./customers/page"), { fallback: <div>Loading Customers...</div> });
const Inventory = dynamic(() => import("./inventory/page"), { fallback: <div>Loading Inventory...</div> });
const OrdersPage = dynamic(() => import("./orders/page"), { fallback: <div>Loading Orders...</div> });
const ReportsPage = dynamic(() => import("./reports/page"), { fallback: <div>Loading Reports...</div> });
const SystemSettings = dynamic(() => import("./settings/page"), { fallback: <div>Loading Settings...</div> });
const PostAnnouncement = dynamic(() => import("./CRT_announcements/page"), { fallback: <div>Loading...</div> });
const MyReservations = dynamic(() => import("./reservation/page"), { fallback: <div>Loading...</div> });
const AdminReservations = dynamic(() => import("./admin_reservations/page"), { fallback: <div>Loading...</div> });
const HomeView = dynamic(() => import("@/components/dashboard-views/home-view"), { fallback: <div>Loading Home...</div> });
const CatalogView = dynamic(() => import("@/components/dashboard-views/catalog-view"), { fallback: <div>Loading Catalog...</div> });
const AuxiliaryServices = dynamic(() => import("./auxiliary_services/page"), { fallback: <div>Loading Services...</div> });
const StaffPage = dynamic(() => import("./staff/page"), { fallback: <div>Loading Staff...</div> });
const ArchivePage = dynamic(() => import("./archive/page"), { fallback: <div>Loading Archive...</div> });
const SchoolYearsPage = dynamic(() => import("./school_years/page"), { fallback: <div>Loading...</div> });

const CutoffsPage = dynamic(() => import("./cutoffs/page"), { fallback: <div>Loading...</div> });
const ReceiptsPage = dynamic(() => import("./receipts/page"), { fallback: <div>Loading...</div> });
const CreditsPage = dynamic(() => import("./credits/page"), { fallback: <div>Loading...</div> });
const OtpRequestsPage = dynamic(() => import("./otp_requests/page"), { fallback: <div>Loading OTP Requests...</div> });
const RatingsPage = dynamic(() => import("./ratings/page"), { fallback: <div>Loading Ratings...</div> });
const RatingPopup = dynamic(() => import("@/components/rating-popup"), { ssr: false });

import {
  LogOut, Settings, X,
  LayoutDashboard, Package, ShoppingCart,
  Users, BarChart3, ChevronLeft, ChevronRight, Menu,
  Megaphone, CalendarCheck, Home, BookOpen, Printer, ShoppingBag, UserCog,
  Trash2, GraduationCap, Wallet, Waves, Scissors, Receipt, HandCoins, Bell, Key, Star
} from "lucide-react";

import AnnouncementDropdown from "@/components/announcement-dropdown";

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
  { key: "OtpRequests",   label: "OTP Requests",       icon: Key },
  { key: "Reports",       label: "Reports",            icon: BarChart3 },
  { key: "SchoolYears",   label: "School Years",       icon: GraduationCap },
  { key: "Cutoffs",       label: "Closed Order Periods", icon: Scissors },
  { key: "Credits",       label: "Credits",             icon: HandCoins },
  { key: "Ratings",       label: "Ratings",            icon: Star },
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
  { key: "Cutoffs",       label: "Closed Order Periods", icon: Scissors },
  { key: "Credits",       label: "Credits",             icon: HandCoins },
  { key: "Ratings",       label: "Ratings",            icon: Star },
  { key: "Archive",      label: "Trash & Archive",    icon: Trash2 },
];

function DashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [userData, setUserData] = useState(null);
  const [activeTab, setActiveTab] = useState("Home");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [cart, setCart] = useState([]);
  const [newCustomerCount, setNewCustomerCount] = useState({ count: 0, latestTime: 0 });
  const [pendingOtpCount, setPendingOtpCount] = useState({ count: 0, latestTime: 0 });
  const [pendingOrdersCount, setPendingOrdersCount] = useState({ count: 0, latestTime: 0 });
  const [pendingReservationsCount, setPendingReservationsCount] = useState({ count: 0, latestTime: 0 });
  const [pendingInquiriesCount, setPendingInquiriesCount] = useState({ count: 0, latestTime: 0 });
  const [isAnnDropdownOpen, setIsAnnDropdownOpen] = useState(false);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const [ackTimestamps, setAckTimestamps] = useState({});
  const [isProfileDropdownOpen, setIsProfileDropdownOpen] = useState(false);
  const profileDropdownRef = useRef(null);

  useEffect(() => {
    const saved = localStorage.getItem('ackTimestamps');
    if (saved) setAckTimestamps(JSON.parse(saved));
  }, []);

  // Clear badge when user views the tab
  useEffect(() => {
    if (["OtpRequests", "Orders", "Reservations", "Customers", "Services"].includes(activeTab)) {
      setAckTimestamps(prev => {
        const next = { ...prev, [activeTab]: Date.now() };
        localStorage.setItem('ackTimestamps', JSON.stringify(next));
        return next;
      });
    }
  }, [activeTab]);

  // Set active tab from URL query parameter
  useEffect(() => {
    const tab = searchParams.get("tab");
    if (tab) {
      setActiveTab(tab);
    }
    const openSettings = searchParams.get("openSettings");
    if (openSettings === "true") {
      setSettingsOpen(true);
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

        // Initial tab setting if none provided in URL
        if (!searchParams.get("tab") && !activeTab) {
          setActiveTab("Home");
        }

        // Fetch pending customer count badge for admin and staff
        if (user.role === "admin" || user.role === "staff") {
          fetchNewCustomerCount();
          fetchPendingCounts();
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
        const { data, count, error } = await supabase
          .from('users')
          .select('created_at, user_roles!inner(role_name)', { count: 'exact' })
          .not('status', 'eq', 'active')
          .neq('user_roles.role_name', 'admin')
          .order('created_at', { ascending: false })
          .limit(1);

      if (!error) {
        const latestTime = data?.length > 0 ? new Date(data[0].created_at).getTime() : 0;
        setNewCustomerCount({ count: count || 0, latestTime });
      }
    } catch (e) {}
  };

  // Fetch pending counts for Sidebar badges (OTP, Orders, Reservations)
  const fetchPendingCounts = async () => {
    try {
      const { supabase } = await import("@/lib/supabase");
      
      const { data: otpData, count: otpCount } = await supabase
        .from('users')
        .select('otp_requested_at', { count: 'exact' })
        .eq('otp_request_status', 'Pending')
        .order('otp_requested_at', { ascending: false })
        .limit(1);
      if (otpCount != null) {
        const latestTime = otpData?.length > 0 ? new Date(otpData[0].otp_requested_at).getTime() : 0;
        setPendingOtpCount({ count: otpCount, latestTime });
      }

      const { data: ordData, count: ordersCount } = await supabase
        .from('orders')
        .select('order_date', { count: 'exact' })
        .eq('status_type_id', 1)
        .order('order_date', { ascending: false })
        .limit(1);
      if (ordersCount != null) {
        const latestTime = ordData?.length > 0 ? new Date(ordData[0].order_date).getTime() : 0;
        setPendingOrdersCount({ count: ordersCount, latestTime });
      }

      const { data: resData, count: resCount } = await supabase
        .from('reservations')
        .select('created_at', { count: 'exact' })
        .eq('status_type_id', 1)
        .order('created_at', { ascending: false })
        .limit(1);
      if (resCount != null) {
        const latestTime = resData?.length > 0 ? new Date(resData[0].created_at).getTime() : 0;
        setPendingReservationsCount({ count: resCount, latestTime });
      }

      // Pending service inquiries
      const { data: inqData, count: inqCount } = await supabase
        .from('service_inquiries')
        .select('created_at', { count: 'exact' })
        .eq('status', 'pending')
        .order('created_at', { ascending: false })
        .limit(1);
      if (inqCount != null) {
        const latestTime = inqData?.length > 0 ? new Date(inqData[0].created_at).getTime() : 0;
        setPendingInquiriesCount({ count: inqCount, latestTime });
      }

    } catch (e) {
      console.error("Error fetching pending counts", e);
    }
  };

  // Fetch announcements count for notification bell badge
  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        const res = await fetch("/api/announcements");
        if (res.ok) {
          const data = await res.json();
          const lastSeen = localStorage.getItem("lastSeenAnnouncement") || 0;
          let unread = 0;

          // Count announcements newer than last seen timestamp
          data.forEach(ann => {
            if (new Date(ann.created_at).getTime() > lastSeen) {
              unread++;
            }
          });

          setUnreadAnnouncements(unread);
        }
      } catch (e) {
        console.error("Error fetching announcements for dashboard", e);
      }
    };

    fetchAnnouncements();
    const interval = setInterval(fetchAnnouncements, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const handleBellClick = () => {
    setIsAnnDropdownOpen(!isAnnDropdownOpen);
    if (!isAnnDropdownOpen) {
      setUnreadAnnouncements(0);
      localStorage.setItem("lastSeenAnnouncement", Date.now().toString());
    }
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

  // Listen for custom event to open the cart sidebar
  useEffect(() => {
    const handler = () => setIsCartOpen(true);
    window.addEventListener("openCartSidebar", handler);
    return () => window.removeEventListener("openCartSidebar", handler);
  }, []);

  // Close profile dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (profileDropdownRef.current && !profileDropdownRef.current.contains(e.target)) {
        setIsProfileDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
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
      case "OtpRequests":   return <OtpRequestsPage />;
      case "Reports":       return <ReportsPage />;
      case "SchoolYears":   return <SchoolYearsPage />;
      case "Cutoffs":       return <CutoffsPage />;
      case "Credits":       return <CreditsPage />;
      case "Receipts":      return <ReceiptsPage />;
      case "Ratings":       return <RatingsPage />;
      case "Archive":       return <ArchivePage />;
      default:              return <Overview />;
    }
  };

  return (
    <div className={`db-layout ${sidebarCollapsed ? "db-collapsed" : ""}`}>
      
      {/* Sidebar Navigation */}
      <Sidebar 
        userData={userData}
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
        mobileSidebarOpen={mobileSidebarOpen}
        setMobileSidebarOpen={setMobileSidebarOpen}
        setIsCartOpen={setIsCartOpen}
        cartCount={cart.length}
        newCustomerCount={activeTab !== "Customers" && newCustomerCount.latestTime > (ackTimestamps["Customers"] || 0) ? newCustomerCount.count : 0}
        pendingOtpCount={activeTab !== "OtpRequests" && pendingOtpCount.latestTime > (ackTimestamps["OtpRequests"] || 0) ? pendingOtpCount.count : 0}
        pendingOrdersCount={activeTab !== "Orders" && pendingOrdersCount.latestTime > (ackTimestamps["Orders"] || 0) ? pendingOrdersCount.count : 0}
        pendingReservationsCount={activeTab !== "Reservations" && pendingReservationsCount.latestTime > (ackTimestamps["Reservations"] || 0) ? pendingReservationsCount.count : 0}
        pendingInquiriesCount={activeTab !== "Services" && pendingInquiriesCount.latestTime > (ackTimestamps["Services"] || 0) ? pendingInquiriesCount.count : 0}
        onLogout={handleLogout}
        onOpenSettings={() => setSettingsOpen(true)}
      />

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
            {/* Announcement Bell */}
            <div className="ann-notif-wrapper" style={{ position: 'relative' }}>
              <button 
                className="db-topbar-btn" 
                onClick={handleBellClick} 
                title="View Announcements"
              >
                <Bell size={19} className={unreadAnnouncements > 0 ? "bell-pulse" : ""} />
                {unreadAnnouncements > 0 && (
                  <span className="db-cart-badge">{unreadAnnouncements}</span>
                )}
              </button>

              {isAnnDropdownOpen && (
                <AnnouncementDropdown onClose={() => setIsAnnDropdownOpen(false)} />
              )}
            </div>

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
            {/* User avatar and name display — clickable dropdown */}
            <div className="profile-dropdown-wrapper" ref={profileDropdownRef}>
              <button
                className="db-topbar-user"
                onClick={() => setIsProfileDropdownOpen(!isProfileDropdownOpen)}
                style={{ cursor: 'pointer', fontFamily: 'inherit' }}
              >
                <div className="db-topbar-avatar">
                  {userData?.fullname?.charAt(0) || userData?.name?.charAt(0) || "U"}
                  <span className="status-dot-green"></span>
                </div>
                <span className="db-topbar-username">
                  {userData?.fullname || userData?.name || "User"}
                </span>
              </button>

              {isProfileDropdownOpen && (
                <div className="profile-dropdown-menu">
                  <button
                    className="profile-dropdown-item"
                    onClick={() => {
                      setSettingsOpen(true);
                      setIsProfileDropdownOpen(false);
                    }}
                  >
                    <Settings size={15} />
                    <span>Settings</span>
                  </button>
                  <div className="profile-dropdown-divider" />
                  <button
                    className="profile-dropdown-item profile-dropdown-logout"
                    onClick={handleLogout}
                  >
                    <LogOut size={15} />
                    <span>Logout</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Render active tab content */}
        <main className="db-content">
          {renderContent()}
        </main>
        
        {/* Global Footer - Minimal version for Dashboard */}
        <Footer variant="dashboard" />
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
      <CartSidebar 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
        cart={cart} 
        onUpdateCart={setCart} 
      />

      {/* Auto Rating Popup for Customers */}
      {userData && userData.role !== "admin" && userData.role !== "staff" && (
        <RatingPopup userId={userData.user_id} />
      )}
    </div>
  );
}

export default function Dashboard() {
  return (
    <Suspense fallback={<div>Loading Dashboard...</div>}>
      <DashboardContent />
    </Suspense>
  );
}
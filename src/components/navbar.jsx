"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingCart,
  LogOut,
  User,
  CheckCircle,
  X,
  Settings,
  Home,
  BookOpen,
  Package,
  LayoutDashboard,
  ChevronRight,
  Bell,
  CalendarCheck,
} from "lucide-react";
import "./navbar.styles.css";
import SystemSettings from "@/app/dashboard/settings/page";

const Navbar = ({ cartCount = 0, onCartClick, onMyOrdersClick }) => {
  const [mounted, setMounted] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pathname = usePathname();

  const [cartToast, setCartToast] = useState(false);
  const [cartPulse, setCartPulse] = useState(false);
  const [unreadAnnouncements, setUnreadAnnouncements] = useState(0);
  const prevCartCount = useRef(cartCount);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const userString = localStorage.getItem("user");

    if (token && userString) {
      try {
        const userData = JSON.parse(userString);
        setIsLoggedIn(true);
        setDisplayName(userData.name || "User");

        const role = (userData.role || "").toLowerCase();
        if (role === "admin" || userData.name === "pakman") {
          setIsAdmin(true);
        }
        if (role === "staff") {
          setIsStaff(true);
        }
      } catch (e) {
        console.error("Error parsing user data", e);
        localStorage.removeItem("user");
        localStorage.removeItem("token");
      }
    } else {
      setIsLoggedIn(false);
    }

    setMounted(true);
  }, []);

  // Listen for openSettingsModal event (triggered from checkout profile modal)
  useEffect(() => {
    const handler = () => setSettingsOpen(true);
    window.addEventListener("openSettingsModal", handler);
    return () => window.removeEventListener("openSettingsModal", handler);
  }, []);

  // Fetch announcements for notification badge
  useEffect(() => {
    const fetchAnnouncements = async () => {
      try {
        const res = await fetch("/api/announcements");
        if (res.ok) {
          const data = await res.json();
          const lastSeen = localStorage.getItem("lastSeenAnnouncement") || 0;
          let unread = 0;
          
          data.forEach(ann => {
            if (new Date(ann.created_at).getTime() > lastSeen) {
              unread++;
            }
          });
          
          setUnreadAnnouncements(unread);
        }
      } catch (e) {
        console.error("Error fetching announcements for navbar", e);
      }
    };

    fetchAnnouncements();
    // Refresh every 5 minutes
    const interval = setInterval(fetchAnnouncements, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  // Close sidebar on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (cartCount > prevCartCount.current) {
      setCartToast(true);
      setTimeout(() => setCartToast(false), 3000);
      setCartPulse(true);
      setTimeout(() => setCartPulse(false), 600);
    }
    prevCartCount.current = cartCount;
  }, [cartCount]);

  // Lock body scroll when sidebar is open
  useEffect(() => {
    if (sidebarOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [sidebarOpen]);

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/signin";
  };

  const handleViewCart = () => {
    setCartToast(false);
    onCartClick?.();
  };

  const handleBellClick = () => {
    setUnreadAnnouncements(0);
    localStorage.setItem("lastSeenAnnouncement", Date.now().toString());
    
    // Smooth scroll to announcements section if on home page
    if (pathname === "/") {
      const annSection = document.querySelector(".ann-section");
      if (annSection) {
        annSection.scrollIntoView({ behavior: "smooth" });
      }
    } else {
      window.location.href = "/#announcements";
    }
  };

  // Only compute auth-based values after mount to avoid hydration mismatch
  const isAdminOrStaff = mounted && (isAdmin || isStaff);

  const navLinks = [
    { href: (mounted && isLoggedIn) ? "/dashboard?tab=Home" : "/", label: "Home", icon: Home },
    { href: (mounted && isLoggedIn) ? "/dashboard?tab=Catalog" : "/catalog", label: "Product & Services", icon: BookOpen },
    ...(!isAdminOrStaff
      ? [
          {
            href: (mounted && isLoggedIn) ? "/dashboard?tab=Orders" : "/track-order",
            label: (mounted && isLoggedIn) ? "My Orders" : "Track Order",
            icon: Package,
            isButton: (mounted && isLoggedIn),
            onClick: (mounted && isLoggedIn)
              ? () => {
                  window.location.href = "/dashboard?tab=Orders";
                  setSidebarOpen(false);
                }
              : null,
          },
          ...(mounted && isLoggedIn ? [{
            href: "/dashboard?tab=Reservations",
            label: "My Reservations",
            icon: CalendarCheck,
            isButton: true,
            onClick: () => {
              window.location.href = "/dashboard?tab=Reservations";
              setSidebarOpen(false);
            }
          }] : []),
        ]
      : []),
    ...(isAdmin && !pathname.includes("/dashboard")
      ? [{ href: "/dashboard", label: "Admin Dashboard", icon: LayoutDashboard, isAdmin: true }]
      : []),
  ];

  return (
    <>
      {/* ── Cart Toast ── */}
      <div className={`cart-toast ${cartToast ? "cart-toast-visible" : ""}`}>
        <CheckCircle size={18} />
        <span>Item added to cart!</span>
        <button className="cart-toast-btn" onClick={handleViewCart}>
          View Cart
          {cartCount > 0 && (
            <span className="cart-toast-count">{cartCount}</span>
          )}
        </button>
      </div>

      {/* ── Top Navbar (slim) ── */}
      <nav className="navbar">
        <div className="navbar-container">
          {/* Hamburger — opens sidebar */}
          <button
            className={`hamburger ${sidebarOpen ? "open" : ""} ${mounted && isLoggedIn ? "force-show" : ""}`}
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <span />
            <span />
            <span />
          </button>

          {/* Desktop Nav Links (Only for guests) */}
          {!isLoggedIn && mounted && (
            <div className="nav-links-desktop">
              {navLinks.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className={`nav-desktop-link ${isActive ? "active" : ""}`}
                  >
                    {link.label}
                  </Link>
                );
              })}
              <Link href="/signin" className="nav-desktop-signin">
                Sign In
              </Link>
            </div>
          )}

          {/* Brand */}
          <div className="navbar-brand">
            <Link href="/">
              <span className="brand-pbs">PBS</span>
              <span className="brand-text">BISU Candijay</span>
            </Link>
          </div>

          {/* Right Actions */}
          <div className="navbar-right-actions">
            {/* Announcement Bell */}
            <div className="navbar-bell-indicator" onClick={handleBellClick} title="View Announcements">
              <Bell size={18} className={unreadAnnouncements > 0 ? "bell-pulse" : ""} />
              {unreadAnnouncements > 0 && <span className="notification-badge">{unreadAnnouncements}</span>}
            </div>

            {/* Cart badge indicator (top right, opens sidebar hint) */}
            {cartCount > 0 && (
              <div className="navbar-cart-indicator" onClick={() => setSidebarOpen(true)} title="View Cart">
                <ShoppingCart size={18} />
                <span className="cart-badge">{cartCount}</span>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* ── Sidebar Overlay ── */}
      {sidebarOpen && (
        <div
          className="sidebar-overlay"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ── Left Sidebar ── */}
      <aside className={`nav-sidebar ${sidebarOpen ? "sidebar-open" : ""}`}>
        {/* Sidebar Header */}
        <div className="sidebar-header">
          <div className="sidebar-brand">
            <span className="brand-pbs">PBS</span>
            <span className="sidebar-brand-sub">BISU Candijay</span>
          </div>
          <button
            className="sidebar-close-btn"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={18} />
          </button>
        </div>

        {/* User Info Strip (if logged in) — only after mount */}
        {mounted && isLoggedIn && (
          <div className="sidebar-user-strip">
            <div className="sidebar-avatar">
              <User size={16} fill="currentColor" />
            </div>
            <div className="sidebar-user-info">
              <span className="sidebar-user-name">{displayName}</span>
              <span className="sidebar-user-role">
                {isAdmin ? "Admin" : isStaff ? "Staff" : "Customer"}
              </span>
            </div>
          </div>
        )}

        {/* Nav Links */}
        <nav className="sidebar-nav">
          <p className="sidebar-nav-label">Navigation</p>
          {navLinks.map((link) => {
            const Icon = link.icon;
            const isActive =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href.split("?")[0]);

            if (link.isButton && link.onClick) {
              return (
                <button
                  key={link.label}
                  onClick={link.onClick}
                  className={`sidebar-link ${isActive ? "sidebar-link-active" : ""} ${link.isAdmin ? "sidebar-link-admin" : ""}`}
                >
                  <span className="sidebar-link-icon">
                    <Icon size={18} />
                  </span>
                  <span className="sidebar-link-label">{link.label}</span>
                  <ChevronRight size={14} className="sidebar-link-chevron" />
                </button>
              );
            }

            return (
              <Link
                key={link.label}
                href={link.href}
                className={`sidebar-link ${isActive ? "sidebar-link-active" : ""} ${link.isAdmin ? "sidebar-link-admin" : ""}`}
              >
                <span className="sidebar-link-icon">
                  <Icon size={18} />
                </span>
                <span className="sidebar-link-label">{link.label}</span>
                <ChevronRight size={14} className="sidebar-link-chevron" />
              </Link>
            );
          })}
        </nav>

        {/* Sidebar Footer Actions */}
        <div className="sidebar-footer">
          <p className="sidebar-nav-label">Quick Actions</p>

          {/* Cart Button */}
          <button
            className="sidebar-action-btn"
            onClick={() => { onCartClick?.(); setSidebarOpen(false); }}
          >
            <span className="sidebar-link-icon">
              <ShoppingCart size={18} />
            </span>
            <span className="sidebar-link-label">Shopping Cart</span>
            {cartCount > 0 && (
              <span className="sidebar-cart-badge">{cartCount}</span>
            )}
          </button>

          {/* Settings Button */}
          <button
            className="sidebar-action-btn"
            onClick={() => { setSettingsOpen(true); setSidebarOpen(false); }}
          >
            <span className="sidebar-link-icon">
              <Settings size={18} />
            </span>
            <span className="sidebar-link-label">System Settings</span>
          </button>

          {/* Login / Logout — only after mount to avoid hydration mismatch */}
          {mounted && isLoggedIn ? (
            <button
              className="sidebar-action-btn sidebar-logout-btn"
              onClick={handleLogout}
            >
              <span className="sidebar-link-icon">
                <LogOut size={18} />
              </span>
              <span className="sidebar-link-label">Logout</span>
            </button>
          ) : (
            <Link
              href="/signin"
              className="sidebar-action-btn sidebar-login-btn"
              onClick={() => setSidebarOpen(false)}
            >
              <span className="sidebar-link-icon">
                <User size={18} />
              </span>
              <span className="sidebar-link-label">Login</span>
            </Link>
          )}
        </div>
      </aside>

      {/* ── System Settings Modal ── */}
      {settingsOpen && (
        <div
          className="navbar-settings-overlay"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSettingsOpen(false);
          }}
        >
          <div className="navbar-settings-modal">
            <div className="navbar-settings-topbar">
              <div className="navbar-settings-title">
                <Settings size={17} />
                <span>System Settings</span>
              </div>
              <button
                className="navbar-settings-close"
                onClick={() => setSettingsOpen(false)}
              >
                <X size={19} />
              </button>
            </div>
            <div className="navbar-settings-body">
              <SystemSettings />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Navbar;
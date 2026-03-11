"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingCart,
  LogOut,
  User,
  CheckCircle,
  Menu,
  X,
  Settings,
} from "lucide-react";
import "./navbar.styles.css";
import SystemSettings from "@/app/dashboard/settings/page";

const Navbar = ({ cartCount = 0, onCartClick }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [displayName, setDisplayName] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [isStaff, setIsStaff] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const pathname = usePathname();

  const [cartToast, setCartToast] = useState(false);
  const [cartPulse, setCartPulse] = useState(false);
  const prevCartCount = useRef(cartCount);
  const [drawerOpen, setDrawerOpen] = useState(false);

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

    setIsLoading(false);
  }, []);

  useEffect(() => {
    setDrawerOpen(false);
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

  const handleLogout = () => {
    localStorage.clear();
    window.location.href = "/signin";
  };
  const handleViewCart = () => {
    setCartToast(false);
    onCartClick?.();
  };

  // ✅ admin at staff ay hindi nagpapakita ng Track Order / My Orders
  const isAdminOrStaff = isAdmin || isStaff;

  return (
    <>
      {/* Cart Toast */}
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

      {/* Navbar */}
      <nav className="navbar">
        <div className="navbar-container">
          {/* Brand */}
          <div className="navbar-brand">
            <Link href="/">
              <span className="brand-pbs">PBS</span>
              <span className="brand-text">BISU Candijay</span>
            </Link>
          </div>

          {/* Desktop Links */}
          <div className="navbar-menu">
            <Link
              href="/"
              className={`nav-link ${pathname === "/" ? "active" : ""}`}
            >
              Home
            </Link>
            <Link
              href="/catalog"
              className={`nav-link ${pathname === "/catalog" ? "active" : ""}`}
            >
              Catalog
            </Link>

            {/* ✅ Track Order / My Orders — student, external, faculty lang */}
            {!isLoading && !isAdminOrStaff && (
              <>
                {isLoggedIn ? (
                  /* ✅ My Orders: Pinindot ng user na naka-login */
                  <button
                    onClick={() => {
                      if (pathname !== "/track-order") {
                        // Kung wala sa track-order page, pumunta doon na may query param
                        window.location.href = "/track-order?view=orders";
                      } else {
                        // Kung nandoon na, tawagin ang prop function para buksan ang modal
                        onMyOrdersClick?.();
                      }
                    }}
                    className={`nav-link-btn ${
                      pathname === "/track-order" ? "active" : ""
                    }`}
                    style={{
                      background: "none",
                      border: "none",
                      cursor: "pointer",
                      font: "inherit",
                      padding: "0",
                      display: "flex",
                      alignItems: "center",
                    }}
                  >
                    My Orders
                  </button>
                ) : (
                  /* ✅ Track Order: Pinindot ng hindi naka-login */
                  <Link
                    href="/track-order"
                    className={`nav-link ${
                      pathname === "/track-order" ? "active" : ""
                    }`}
                  >
                    Track Order
                  </Link>
                )}
              </>
            )}

            {isAdmin && !pathname.includes("/dashboard") && (
              <Link href="/dashboard" className="nav-link admin-link">
                Back to Admin Dashboard
              </Link>
            )}
          </div>

          {/* Right Actions */}
          <div className="navbar-actions">
            {isLoggedIn ? (
              <div className="profile-pill">
                <div className="profile-avatar">
                  <User size={16} fill="currentColor" />
                </div>
                <span className="profile-name">{displayName}</span>
                <button
                  onClick={handleLogout}
                  className="logout-icon-only"
                  title="Logout"
                >
                  <LogOut size={18} />
                </button>
              </div>
            ) : (
              <Link href="/signin" className="btn-login">
                Login
              </Link>
            )}

            {/* System Settings Button */}
            <button
              className="btn-settings-nav"
              onClick={() => setSettingsOpen(true)}
              title="System Settings"
            >
              <Settings size={20} />
            </button>

            {/* Cart */}
            <button
              className={`btn-cart ${cartPulse ? "cart-pulse" : ""}`}
              onClick={onCartClick}
            >
              <ShoppingCart size={22} />
              {cartCount > 0 && (
                <span className={`cart-badge ${cartPulse ? "badge-pop" : ""}`}>
                  {cartCount}
                </span>
              )}
            </button>

            {/* Hamburger */}
            <button
              className={`hamburger ${drawerOpen ? "open" : ""}`}
              onClick={() => setDrawerOpen(!drawerOpen)}
              aria-label="Toggle menu"
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile Drawer */}
      <div className={`mobile-drawer ${drawerOpen ? "drawer-open" : ""}`}>
        <Link
          href="/"
          className={`nav-link ${pathname === "/" ? "active" : ""}`}
        >
          Home
        </Link>
        <Link
          href="/catalog"
          className={`nav-link ${pathname === "/catalog" ? "active" : ""}`}
        >
          Catalog
        </Link>

        {/* ✅ Track Order sa mobile — student, external, faculty lang */}
        {!isAdminOrStaff && (
          <Link
            href="/track-order"
            className={`nav-link ${
              pathname === "/track-order" ? "active" : ""
            }`}
          >
            {isLoggedIn ? "My Orders" : "Track Order"}
          </Link>
        )}

        {isAdmin && !pathname.includes("/dashboard") && (
          <Link href="/dashboard" className="nav-link admin-link">
            Back to Admin Dashboard
          </Link>
        )}

        {/* Settings in mobile drawer */}
        <button
          className="nav-link drawer-settings-btn"
          onClick={() => {
            setSettingsOpen(true);
            setDrawerOpen(false);
          }}
        >
          <Settings size={15} /> System Settings
        </button>
      </div>

      {/* System Settings Modal */}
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

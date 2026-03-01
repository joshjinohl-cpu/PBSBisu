"use client";

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ShoppingCart, LogOut, User, CheckCircle, Menu, X } from 'lucide-react';
import './navbar.styles.css';

const Navbar = ({ cartCount = 0, onCartClick }) => {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const pathname = usePathname();

  // ── Cart notification state ──────────────────────────────────────────────
  const [cartToast, setCartToast] = useState(false);
  const [cartPulse, setCartPulse] = useState(false);
  const prevCartCount = useRef(cartCount);

  // ── Mobile drawer state ──────────────────────────────────────────────────
  const [drawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem("token");
    const userString = localStorage.getItem("user");

    setIsLoggedIn(!!token);

    if (userString) {
      try {
        const userData = JSON.parse(userString);
        setDisplayName(userData.name || "User");
        if (userData.role === 'admin' || userData.name === 'pakman') {
          setIsAdmin(true);
        }
      } catch (e) {
        console.error("Error parsing user data", e);
      }
    }
  }, []);

  // Close drawer when route changes
  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  // Trigger toast + pulse when cartCount increases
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

  return (
    <>
      {/* ── Cart Added Toast — centered bottom ──────────────────────────── */}
      <div className={`cart-toast ${cartToast ? 'cart-toast-visible' : ''}`}>
        <CheckCircle size={18} />
        <span>Item added to cart!</span>
        <button className="cart-toast-btn" onClick={handleViewCart}>
          View Cart
          {cartCount > 0 && <span className="cart-toast-count">{cartCount}</span>}
        </button>
      </div>

      {/* ── Navbar ──────────────────────────────────────────────────────── */}
      <nav className="navbar">
        <div className="navbar-container">

          {/* Brand */}
          <div className="navbar-brand">
            <Link href="/">
              <span className="brand-pbs">PBS</span>
              <span className="brand-text">BISU Candijay</span>
            </Link>
          </div>

          {/* Desktop Menu */}
          <div className="navbar-menu">
            <Link href="/" className={`nav-link ${pathname === '/' ? 'active' : ''}`}>Home</Link>
            <Link href="/catalog" className={`nav-link ${pathname === '/catalog' ? 'active' : ''}`}>Catalog</Link>
            <Link href="/track-order" className={`nav-link ${pathname === '/track-order' ? 'active' : ''}`}>Track Order</Link>
            {isAdmin && !pathname.includes('/dashboard') && (
              <Link href="/dashboard" className="nav-link admin-link">
                Back to Admin Dashboard
              </Link>
            )}
          </div>

          {/* Right Actions */}
          <div className="navbar-actions">
            {isLoggedIn ? (
              <div className="profile-pill">
                <div className="profile-avatar"><User size={16} fill="currentColor" /></div>
                <span className="profile-name">{displayName}</span>
                <button onClick={handleLogout} className="logout-icon-only" title="Logout">
                  <LogOut size={18} />
                </button>
              </div>
            ) : (
              <Link href="/signin" className="btn-login">Login</Link>
            )}

            <button
              className={`btn-cart ${cartPulse ? 'cart-pulse' : ''}`}
              onClick={onCartClick}
            >
              <ShoppingCart size={22} />
              {cartCount > 0 && (
                <span className={`cart-badge ${cartPulse ? 'badge-pop' : ''}`}>
                  {cartCount}
                </span>
              )}
            </button>

            {/* Hamburger — mobile only */}
            <button
              className={`hamburger ${drawerOpen ? 'open' : ''}`}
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

      {/* ── Mobile Drawer ────────────────────────────────────────────────── */}
      <div className={`mobile-drawer ${drawerOpen ? 'drawer-open' : ''}`}>
        <Link href="/" className={`nav-link ${pathname === '/' ? 'active' : ''}`}>Home</Link>
        <Link href="/catalog" className={`nav-link ${pathname === '/catalog' ? 'active' : ''}`}>Catalog</Link>
        <Link href="/track-order" className={`nav-link ${pathname === '/track-order' ? 'active' : ''}`}>Track Order</Link>
        {isAdmin && !pathname.includes('/dashboard') && (
          <Link href="/dashboard" className="nav-link admin-link">
            Back to Admin Dashboard
          </Link>
        )}
      </div>
    </>
  );
};

export default Navbar;
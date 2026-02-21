"use client";

import React, { useState, useEffect } from "react";
import { Search, Loader2, Package } from "lucide-react";
import Navbar from "@/components/navbar";
import Sidebar from "@/components/sidebar"; // I-import ang bagong sidebar
import "./trackorder.style.css";

export default function TrackOrder() {
  const [orderId, setOrderId] = useState("");
  const [loading, setLoading] = useState(false);
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [status, setStatus] = useState(null);

  useEffect(() => {
    const savedCart = localStorage.getItem('pendingOrder');
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error("Error parsing cart from localStorage", e);
      }
    }
  }, []);

  const handleTrack = (e) => {
    e.preventDefault();
    setLoading(true);
    setStatus(null);
    
    setTimeout(() => {
      setLoading(false);
      setStatus("Order Found: Processing at BISU Candijay Hub");
    }, 1500);
  };

  const totalItemsCount = cart.reduce((total, item) => total + item.qty, 0);

  return (
    <div className="track-page-wrapper">
      <Navbar cartCount={totalItemsCount} onCartClick={() => setIsCartOpen(true)} />
      
      <main className="track-content">
        <div className="track-container">
          <div className="track-header">
            <h1 className="track-title">Track Your Order</h1>
            <p className="track-subtitle">
              Enter your Order ID below to check real-time status.
            </p>
          </div>

          <div className="search-card">
            <form onSubmit={handleTrack} className="search-form">
              <input
                type="text"
                placeholder="e.g., ORD-1001"
                value={orderId}
                onChange={(e) => setOrderId(e.target.value)}
                className="search-input"
                required
              />
              <button type="submit" className="btn-track" disabled={loading}>
                {loading ? <Loader2 className="animate-spin" size={20} /> : (
                  <>
                    <Search size={20} />
                    <span>Track</span>
                  </>
                )}
              </button>
            </form>

            {status && (
              <div className="status-display" style={{ 
                marginTop: '2rem', padding: '1rem', background: '#f8fafc', 
                borderRadius: '12px', display: 'flex', alignItems: 'center', 
                gap: '10px', justifyContent: 'center' 
              }}>
                <Package size={20} color="#2563eb" />
                <p style={{ color: '#1e293b', fontWeight: '500' }}>{status}</p>
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Gamitin ang Sidebar component dito */}
      <Sidebar 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
        cart={cart} 
      />
    </div>
  );
}
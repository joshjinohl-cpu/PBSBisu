"use client";

import React from 'react';
import { X } from 'lucide-react';
import { useRouter } from 'next/navigation';
import './sidebar.styles.css';

export default function Sidebar({ isOpen, onClose, cart }) {
  const router = useRouter();

  const calculateTotal = () => cart.reduce((total, item) => total + (item.price * item.qty), 0);

  const handleProceedToCheckout = () => {
    if (cart.length === 0) return;

    const token = localStorage.getItem("token");

    if (!token) {
      localStorage.setItem('pendingOrder', JSON.stringify(cart));
      alert("Please login or create an account to proceed with your order.");
      router.push('/signin');
    } else {
      localStorage.setItem('pendingOrder', JSON.stringify(cart));
      router.push('/checkout');
    }
  };

  return (
    <>
      <div className={`cart-sidebar ${isOpen ? 'open' : ''}`}>
        <div className="cart-sidebar-header">
          <h2>Shopping Cart</h2>
          <button className="close-sidebar" onClick={onClose}><X /></button>
        </div>
        
        <div className="cart-sidebar-content">
          {cart.length === 0 ? (
            <p className="empty-msg">Your cart is empty.</p>
          ) : (
            cart.map((item) => (
              <div key={item.product_id} className="cart-sidebar-item">
                <img 
                  src={item.image_url || "/image/placeholder.png"} 
                  alt={item.product_name} 
                  className="cart-item-img" 
                />
                <div className="cart-item-details">
                  <h4>{item.product_name}</h4>
                  <p>{item.qty} x ₱{item.price}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="cart-sidebar-footer">
            <div className="total-row">
              <span>Total:</span>
              <span>₱{calculateTotal()}</span>
            </div>
            <button className="checkout-btn" onClick={handleProceedToCheckout}>
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
      {isOpen && <div className="cart-overlay" onClick={onClose}></div>}
    </>
  );
}
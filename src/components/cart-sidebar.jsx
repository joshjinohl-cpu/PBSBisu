"use client";

import React from 'react';
import { X, Plus, Minus, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import './cart-sidebar.styles.css';

export default function Sidebar({ isOpen, onClose, cart, onUpdateCart = () => {} }) {
  const router = useRouter();
  const calculateTotal = () => cart.reduce((total, item) => total + (item.price * item.qty), 0);

  const handleIncrease = (product_id) => {
    const updated = cart.map(item => {
      if (item.product_id === product_id) {
        const maxStock = item.stock_quantity || Infinity;
        if (item.qty >= maxStock) return item;
        return { ...item, qty: item.qty + 1 };
      }
      return item;
    });
    onUpdateCart(updated);
    localStorage.setItem('pendingOrder', JSON.stringify(updated));
    window.dispatchEvent(new Event('storage'));
  };

  const handleDecrease = (product_id) => {
    const updated = cart
      .map(item => item.product_id === product_id ? { ...item, qty: item.qty - 1 } : item)
      .filter(item => item.qty > 0);
    onUpdateCart(updated);
    localStorage.setItem('pendingOrder', JSON.stringify(updated));
    window.dispatchEvent(new Event('storage'));
  };

  const handleRemove = (product_id) => {
    const updated = cart.filter(item => item.product_id !== product_id);
    onUpdateCart(updated);
    if (updated.length > 0) {
      localStorage.setItem('pendingOrder', JSON.stringify(updated));
    } else {
      localStorage.removeItem('pendingOrder');
    }
    window.dispatchEvent(new Event('storage'));
  };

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
      {/* Overlay removed so customer can browse while cart is open */}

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
                  <p className="cart-item-price">₱{(item.price * item.qty).toLocaleString()}</p>
                  <div className="cart-item-controls">
                    <div className="qty-control">
                      <button onClick={() => handleDecrease(item.product_id)}><Minus size={14} /></button>
                      <span>{item.qty}</span>
                      <button onClick={() => handleIncrease(item.product_id)}><Plus size={14} /></button>
                    </div>
                    <button className="btn-remove" onClick={() => handleRemove(item.product_id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {cart.length > 0 && (
          <div className="cart-sidebar-footer">
            <div className="total-row">
              <span>Total:</span>
              <span>₱{calculateTotal().toLocaleString()}</span>
            </div>
            <button className="checkout-btn" onClick={handleProceedToCheckout}>
              Proceed to Checkout
            </button>
          </div>
        )}
      </div>
    </>
  );
}

"use client";

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { ShoppingBag, ChevronLeft, CreditCard, Download } from 'lucide-react';
import './checkout.styles.css'; 

export default function CheckoutPage() {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const [userId, setUserId] = useState(null); // ✅ DINAGDAG
  const router = useRouter();
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [referenceNumber, setReferenceNumber] = useState('');

  useEffect(() => {
    const token = localStorage.getItem("token");
    const data = localStorage.getItem('pendingOrder');
    const storedUserId = localStorage.getItem("user_id"); // ✅ DINAGDAG

    if (!token) {
      router.push('/signin');
      return;
    }

    if (storedUserId) {
      setUserId(storedUserId); // ✅ DINAGDAG
    }

    if (data) {
      const parsedCart = JSON.parse(data);
      parsedCart.length === 0 ? router.push('/catalog') : setCart(parsedCart);
    } else {
      router.push('/catalog'); 
    }
  }, [router]);

  const calculateTotal = () => cart.reduce((total, item) => total + (item.price * item.qty), 0);

  const handlePlaceOrder = async () => {
    if (paymentMethod === 'GCASH' && referenceNumber.trim().length < 5) {
      alert("Pakilagay ang iyong GCash Reference Number.");
      return;
    }

    setLoading(true);
    try {
      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .insert([{ 
          total_amount: calculateTotal(), 
          status: 'Pending',
          payment_method: paymentMethod,
          reference_number: paymentMethod === 'GCASH' ? referenceNumber : null,
          customer_id: userId ? Number(userId) : null // ✅ DINAGDAG
        }])
        .select().single();

      if (orderErr) throw orderErr;

      const orderItems = cart.map(item => ({
        order_id: order.order_id,
        product_id: Number(item.product_id), 
        sub_total: Number(item.price * item.qty)
      }));

      const { error: detailsErr } = await supabase.from('orders_details').insert(orderItems);
      if (detailsErr) throw detailsErr;

      localStorage.removeItem('pendingOrder');
      router.push('/checkout/success'); 
    } catch (err) {
      alert(`Checkout Failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="checkout-container"> 
      <div className="checkout-wrapper">
        <button onClick={() => router.back()} className="back-btn">
          <ChevronLeft size={16} /> Back
        </button>

        <div className="checkout-grid">
          {/* Summary Section */}
          <div className="checkout-card">
            <h2 className="card-title"><ShoppingBag size={20} /> Summary</h2>
            <div className="order-items-list">
              {cart.map((item) => (
                <div key={item.product_id} className="item-row">
                  <div className="item-info">
                    <h4>{item.product_name}</h4>
                    <p>{item.qty} x ₱{item.price}</p>
                  </div>
                  <span className="item-price">₱{item.price * item.qty}</span>
                </div>
              ))}
            </div>
            <div className="total-section">
              <span>Total</span>
              <span className="total-amount">₱{calculateTotal()}</span>
            </div>
          </div>

          {/* Payment Section */}
          <div className="checkout-card">
            <h2 className="card-title"><CreditCard size={20} /> Payment</h2>
            
            <div className="payment-selector">
              <button className={`pay-opt ${paymentMethod === 'COD' ? 'active' : ''}`} onClick={() => setPaymentMethod('COD')}>COD</button>
              <button className={`pay-opt ${paymentMethod === 'GCASH' ? 'active' : ''}`} onClick={() => setPaymentMethod('GCASH')}>GCash</button>
            </div>

            {paymentMethod === 'GCASH' && (
              <div className="gcash-details mobile-friendly">
                <p className="instruction">Tap the QR to save or scan</p>
                
                <a href="/image/qrcode.png" download="GCash-Payment-QR.png" className="qr-link">
                  <img src="/image/qrcode.png" alt="GCash QR" className="qr-img clickable" />
                  <div className="download-hint">
                    <Download size={14} /> Download QR for GCash App
                  </div>
                </a>

                <div className="ref-input-container">
                  <label>Ref Number:</label>
                  <input 
                    type="text" 
                    placeholder="13-digit code"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                    className="ref-field"
                  />
                </div>
              </div>
            )}

            <button onClick={handlePlaceOrder} disabled={loading} className="place-order-btn">
              {loading ? "Processing..." : "Place Order"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
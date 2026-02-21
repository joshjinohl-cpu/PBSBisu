"use client";

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { ShoppingBag, ChevronLeft, CreditCard, AlertCircle, QrCode } from 'lucide-react';
import './checkout.styles.css'; 

export default function CheckoutPage() {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  // MGA STATE PARA SA PAYMENT
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [referenceNumber, setReferenceNumber] = useState('');

  useEffect(() => {
    const savedCart = JSON.parse(localStorage.getItem('pendingOrder') || "[]");
    if (savedCart.length === 0) {
      router.push('/catalog'); 
    }
    setCart(savedCart);
  }, [router]);

  const calculateTotal = () => cart.reduce((total, item) => total + (item.price * item.qty), 0);

  const handlePlaceOrder = async () => {
    // Validation: Kapag GCash, dapat may Reference Number
    if (paymentMethod === 'GCASH' && referenceNumber.trim().length < 5) {
      alert("Pakilagay ang iyong GCash Reference Number para sa verification.");
      return;
    }

    setLoading(true);
    let createdOrderId = null;

    try {
      // 1. INSERT SA 'orders' TABLE
      // Sinama ang payment_method at reference_number base sa SQL update natin
      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .insert([{ 
          total_amount: calculateTotal(), 
          status: 'Pending',
          payment_method: paymentMethod,
          reference_number: paymentMethod === 'GCASH' ? referenceNumber : null,
          payment_status: paymentMethod === 'GCASH' ? 'Pending Verification' : 'Pending'
        }])
        .select()
        .single();

      if (orderErr) throw orderErr;
      createdOrderId = order.order_id;

      // 2. I-prepare ang items
      const orderItems = cart.map(item => ({
        order_id: createdOrderId,
        product_id: Number(item.product_id), 
        sub_total: Number(item.price * item.qty)
      }));

      // 3. INSERT SA 'orders_details'
      const { error: detailsErr } = await supabase
        .from('orders_details') 
        .insert(orderItems);

      if (detailsErr) {
        await supabase.from('orders').delete().eq('order_id', createdOrderId);
        throw detailsErr;
      }

      // 4. UPDATE STOCKS
      for (const item of cart) {
        const { error: stockErr } = await supabase
          .from('products')
          .update({ stock_quantity: item.stock_quantity - item.qty }) 
          .eq('product_id', item.product_id);

        if (stockErr) console.error(`Stock update failed for ${item.product_name}`);
      }

      // 5. SUCCESS
      localStorage.removeItem('pendingOrder');
      router.push('/checkout/success'); 

    } catch (err) {
      console.error("Order Error:", err);
      alert(`Checkout Failed: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  

  return (
    <div className="checkout-container"> 
      <div className="checkout-wrapper">
        <button onClick={() => router.back()} className="back-btn">
          <ChevronLeft className="w-4 h-4 mr-1" /> Back to Catalog
        </button>

        <div className="checkout-grid">
          {/* LEFT COLUMN: SUMMARY */}
          <div className="checkout-card">
            <h2 className="card-title"><ShoppingBag className="w-5 h-5 mr-2" /> Summary</h2>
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
              <span className="total-label">Total Amount</span>
              <span className="total-amount">₱{calculateTotal()}</span>
            </div>
          </div>

          {/* RIGHT COLUMN: CONFIRM & PAYMENT */}
          <div className="checkout-card">
            <h2 className="card-title"><CreditCard className="w-5 h-5 mr-2" /> Confirm Order</h2>
            
            <p className="text-sm font-semibold mb-2 text-gray-600">Select Payment Method:</p>
            <div className="payment-selector">
              <button 
                className={`pay-opt ${paymentMethod === 'COD' ? 'active' : ''}`}
                onClick={() => setPaymentMethod('COD')}
              >
                Cash on Delivery
              </button>
              <button 
                className={`pay-opt ${paymentMethod === 'GCASH' ? 'active' : ''}`}
                onClick={() => setPaymentMethod('GCASH')}
              >
                GCash / QR
              </button>
            </div>

            {/* GCASH QR AREA - Mula sa iyong folder structure */}
            {paymentMethod === 'GCASH' && (
              <div className="gcash-details anim-fade">
                <p className="text-xs font-bold text-blue-600 mb-2">SCAN TO PAY</p>
                <img 
                  src="/image/qrcode.png" 
                  alt="GCash QR Code" 
                  className="qr-img mx-auto"
                />
                <div className="mt-4">
                  <label className="text-xs font-semibold block text-left mb-1">
                    Reference Number:
                  </label>
                  <input 
                    type="text" 
                    placeholder="Enter 13-digit code"
                    className="ref-input-field"
                    value={referenceNumber}
                    onChange={(e) => setReferenceNumber(e.target.value)}
                  />
                </div>
              </div>
            )}

            <div className="payment-notice">
              <AlertCircle className="w-4 h-4 mr-2" />
              <p>
                {paymentMethod === 'COD' 
                  ? "Standard Cash on Delivery process." 
                  : "Please ensure the reference number is correct for faster verification."}
              </p>
            </div>

            <button 
              onClick={handlePlaceOrder} 
              disabled={loading} 
              className="place-order-btn"
            >
              {loading ? "Processing..." : "Place Order Now"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
"use client";

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { ShoppingBag, ChevronLeft, CreditCard, AlertCircle } from 'lucide-react';
import './checkout.styles.css'; 

export default function CheckoutPage() {
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const savedCart = JSON.parse(localStorage.getItem('pendingOrder') || "[]");
    if (savedCart.length === 0) {
      router.push('/catalog'); 
    }
    setCart(savedCart);
  }, [router]);

  const calculateTotal = () => cart.reduce((total, item) => total + (item.price * item.qty), 0);

  const handlePlaceOrder = async () => {
    setLoading(true);
    let createdOrderId = null;

    try {
      // 1. INSERT SA 'orders' TABLE
      const { data: order, error: orderErr } = await supabase
        .from('orders')
        .insert([{ 
          total_amount: calculateTotal(), 
          status: 'Pending' 
        }])
        .select()
        .single();

      if (orderErr) throw orderErr;
      createdOrderId = order.order_id;

      // 2. I-prepare ang items para sa orders_details
      // Tandaan: 'product_id' na ang ginamit natin dito
      const orderItems = cart.map(item => ({
        order_id: createdOrderId,
        product_id: Number(item.product_id), 
        sub_total: Number(item.price * item.qty)
      }));

      // 3. INSERT SA 'orders_details' table
      const { error: detailsErr } = await supabase
        .from('orders_details') 
        .insert(orderItems);

      if (detailsErr) {
        // Rollback para hindi mag-iwan ng empty order record
        await supabase.from('orders').delete().eq('order_id', createdOrderId);
        throw detailsErr;
      }

      // 4. INVENTORY UPDATE: Bawasan ang stocks ng bawat item
      for (const item of cart) {
        // Kinukuha natin ang current stock at binabawasan ng quantity ordered
        const { error: stockErr } = await supabase
          .from('products')
          .update({ stock_quantity: item.stock_quantity - item.qty }) 
          .eq('product_id', item.product_id);

        if (stockErr) {
          console.error(`Failed to update stock for ID ${item.product_id}:`, stockErr);
        }
      }

      // 5. SUCCESS: Linisin ang cart at mag-redirect sa Success Page
      localStorage.removeItem('pendingOrder');
      router.push('/checkout/success'); 

    } catch (err) {
      console.error("Order Error:", err);
      alert(`Checkout Failed: ${err.message || 'Unknown Error'}`);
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
          <div className="checkout-card">
            <h2 className="card-title"><ShoppingBag className="w-5 h-5 mr-2" /> Summary</h2>
            <div className="order-items-list">
              {cart.map((item) => (
                <div key={item.product_id} className="item-row">
                  <div className="item-info">
                    <h4>{item.product_name}</h4>
                    <p>{item.qty} x ₱{item.price}</p>
                  </div>
                  <span>₱{item.price * item.qty}</span>
                </div>
              ))}
            </div>
            <div className="total-section">
              <span>Total Amount</span>
              <span className="total-amount">₱{calculateTotal()}</span>
            </div>
          </div>

          <div className="checkout-card">
            <h2 className="card-title"><CreditCard className="w-5 h-5 mr-2" /> Confirm</h2>
            <div className="payment-notice">
              <AlertCircle className="w-4 h-4 mr-2 inline" />
              <p className="inline text-sm">Payment via Cash on Delivery (COD).</p>
            </div>
            <button onClick={handlePlaceOrder} disabled={loading} className="place-order-btn">
              {loading ? "Processing..." : "Place Order Now"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
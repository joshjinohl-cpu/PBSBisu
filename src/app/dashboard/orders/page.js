"use client";

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Search, ChevronDown, CheckCircle, Clock, CreditCard } from "lucide-react";
import './orders.styles.css';

const OrdersPage = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  useEffect(() => {
    fetchOrders();
  }, []);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      // Dinagdagan natin ng payment_method at reference_number ang select query
      const { data, error } = await supabase
        .from('orders')
        .select(`
          order_id,
          order_date,
          status,
          total_amount,
          payment_method,
          reference_number,
          payment_status,
          users (
            fullname
          )
        `)
        .order('order_date', { ascending: false });

      if (error) throw error;

      const formattedData = data.map(order => ({
        ...order,
        customer: order.users?.fullname || "Guest Customer"
      }));

      setOrders(formattedData);
    } catch (err) {
      console.error("Fetch error:", err.message);
      setOrders([]); 
    } finally {
      setLoading(false);
    }
  };

  const filteredOrders = orders.filter(order => 
    order.customer.toLowerCase().includes(searchTerm.toLowerCase()) ||
    order.order_id.toString().includes(searchTerm)
  );

  return (
    <div className="admin-container">
      <div className="order-management-card">
        <div className="card-header">
          <h2>Order Management</h2>
          <div className="header-actions">
            <div className="search-box">
              <Search size={18} className="search-icon" />
              <input 
                type="text" 
                placeholder="Search Customer or Order ID..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ORDER ID</th>
                <th>CUSTOMER</th>
                <th>PAYMENT</th>
                <th>REFERENCE NO.</th>
                <th>TOTAL</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredOrders.length > 0 ? (
                filteredOrders.map((order) => (
                  <tr key={order.order_id}>
                    <td className="id-cell">ORD-{order.order_id}</td>
                    <td>
                      <div className="customer-name">{order.customer}</div>
                      <div className="order-date-sub">
                        {order.order_date ? new Date(order.order_date).toLocaleDateString() : 'N/A'}
                      </div>
                    </td>
                    <td>
                      <span className={`method-label ${order.payment_method === 'GCASH' ? 'gcash' : 'cod'}`}>
                        {order.payment_method || 'COD'}
                      </span>
                    </td>
                    <td className="ref-cell">
                      {order.reference_number ? (
                        <span className="ref-text">{order.reference_number}</span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="total-cell">₱{order.total_amount}</td>
                    <td>
                      <span className={`status-pill ${order.status?.toLowerCase()}`}>
                        {order.status}
                      </span>
                    </td>
                    <td>
                      <button className="btn-action">
                        <ChevronDown size={18} />
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan="7" className="text-center py-10 text-slate-400">
                    {loading ? "Loading orders..." : "No orders found."}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default OrdersPage;
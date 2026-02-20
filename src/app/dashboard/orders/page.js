"use client";

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Search, ChevronDown, Download } from "lucide-react";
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
      // Gumagamit ng joins para makuha ang fullname mula sa users table
      const { data, error } = await supabase
        .from('orders')
        .select(`
          order_id,
          order_date,
          order_status,
          total_amount,
          users (
            fullname
          )
        `);

      if (error) throw error;

      // Formatting para sa table display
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

  // Search logic
  const filteredOrders = orders.filter(order => 
    order.customer.toLowerCase().includes(searchTerm.toLowerCase()) ||
    order.order_id.toString().includes(searchTerm)
  );

  return (
    <div className="admin-container">
     

      {/* Main Order Card */}
      <div className="order-management-card">
        <div className="card-header">
          <h2>Order Management</h2>
          <div className="header-actions">
            <div className="search-box">
              <Search size={18} className="search-icon" />
              <input 
                type="text" 
                placeholder="Search Order..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <select className="status-filter">
              <option>All Status</option>
              <option value="completed">Completed</option>
              <option value="processing">Processing</option>
              <option value="pending">Pending</option>
            </select>
          </div>
        </div>

        <div className="table-responsive">
          <table className="admin-table">
            <thead>
              <tr>
                <th>ORDER ID</th>
                <th>CUSTOMER</th>
                <th>DATE</th>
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
                    <td>{order.customer}</td>
                    {/* Short Date Format */}
                    <td>
                      {order.order_date 
                        ? new Date(order.order_date).toLocaleDateString('en-GB', {
                            day: '2-digit',
                            month: '2-digit',
                            year: '2-digit'
                          }) 
                        : 'N/A'}
                    </td>
                    <td className="total-cell">₱{order.total_amount}</td>
                    <td>
                      <span className={`status-pill ${order.order_status?.toLowerCase()}`}>
                        {order.order_status}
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
                  <td colSpan="6" className="text-center py-10 text-slate-400">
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
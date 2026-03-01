"use client";

import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import '../dashboard.styles.css';
import { DollarSign, ClipboardList, Package, Users, Loader2, AlertTriangle, BellRing } from 'lucide-react';

function Overview() {
  const [loading, setLoading] = useState(true);
  const [inventoryChart, setInventoryChart] = useState([]);
  const [salesChart, setSalesChart] = useState([]);
  const [newOrderAlert, setNewOrderAlert] = useState(null);
  const [realStats, setRealStats] = useState({
    revenue: 0, orders: 0, lowStock: 0, users: 0 
  });

  const audioRef = useRef(null);

  useEffect(() => {
    audioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');
    fetchDashboardData();

    const channel = supabase
      .channel('realtime-orders')
      .on('postgres_changes', 
        { event: 'INSERT', schema: 'public', table: 'orders' }, 
        (payload) => {
          handleNewOrder(payload.new);
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const handleNewOrder = (order) => {
    if (audioRef.current) {
      audioRef.current.play().catch(err => console.log("Audio play blocked:", err));
    }
    setNewOrderAlert(`New Order Received! ID: #ORD-${order.order_id} - ₱${order.total_amount}`);
    fetchDashboardData();
    setTimeout(() => setNewOrderAlert(null), 6000);
  };

  async function fetchDashboardData() {
    try {
      const { data: ordersData } = await supabase.from('orders').select('total_amount, created_at');
      const { data: productsData } = await supabase.from('products').select('product_name, stock_quantity');
      const { count: userCount } = await supabase.from('users').select('*', { count: 'exact', head: true });

      // Transform Sales Chart
      const monthlySales = Array(7).fill(0); 
      ordersData?.forEach(order => {
        const month = new Date(order.created_at).getMonth();
        if (month <= 6) monthlySales[month] += (order.total_amount || 0);
      });

      const formattedSales = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul'].map((m, i) => ({
        month: m, value: monthlySales[i] || 0
      }));

      // Transform Inventory Chart
      const formattedInventory = productsData
        ?.sort((a, b) => b.stock_quantity - a.stock_quantity)
        .slice(0, 5)
        .map(p => ({ name: p.product_name, stock: p.stock_quantity })) || [];

      setSalesChart(formattedSales);
      setInventoryChart(formattedInventory);
      setRealStats({
        revenue: ordersData?.reduce((acc, curr) => acc + (curr.total_amount || 0), 0) || 0,
        orders: ordersData?.length || 0,
        lowStock: productsData?.filter(p => p.stock_quantity < 10).length || 0,
        users: userCount || 0 
      });
    } catch (error) {
      console.error("Dashboard Error:", error.message);
    } finally {
      setLoading(false);
    }
  }

  if (loading) return (
    <div className="loading-state">
      <Loader2 className="animate-spin text-blue-500" size={48} />
      <p>CONNECTING TO BISU SERVER...</p>
    </div>
  );

  return (
    <div className="overview-container">
      {/* REALTIME NOTIFICATION POP-UP */}
      {newOrderAlert && (
        <div className="notification-toast">
          <div className="pulse-icon-container">
            <BellRing className="bell-icon" size={20} />
          </div>
          <div className="toast-content">
            <span className="toast-label">SYSTEM ALERT</span>
            <p>{newOrderAlert}</p>
          </div>
          <button onClick={() => setNewOrderAlert(null)} className="close-toast">×</button>
        </div>
      )}

      {/* Statistics Section */}
      <div className="stats-grid">
        {[
          { title: 'Total Revenue', val: `₱${realStats.revenue.toLocaleString()}`, ic: <DollarSign />, cl: 'stat-green' },
          { title: 'Total Orders', val: realStats.orders, ic: <ClipboardList />, cl: 'stat-blue' },
          { title: 'Low Stock Items', val: realStats.lowStock, ic: <Package />, cl: realStats.lowStock > 0 ? 'stat-red-alert' : 'stat-orange' },
          { title: 'Active Users', val: realStats.users, ic: <Users />, cl: 'stat-purple' }
        ].map((s, i) => (
          <div key={i} className={`stat-card ${s.title === 'Low Stock Items' && realStats.lowStock > 0 ? 'pulse-border' : ''}`}>
            <div className="stat-header">
              <div className="stat-info">
                <p className="stat-title">{s.title}</p>
                <h3 className="stat-value">{s.val}</h3>
              </div>
              <div className={`stat-icon ${s.cl}`}><span>{s.ic}</span></div>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="charts-grid full-height">
        <div className="chart-card">
          <h3 className="chart-title">Sales Overview (Monthly)</h3>
          <div className="bar-chart">
            <div className="chart-content">
              {salesChart.map((item, i) => (
                <div key={i} className="bar-container">
                  <div className="bar sales-bar" style={{ height: `${(item.value / Math.max(...salesChart.map(d => d.value), 1)) * 100}%` }}>
                    <span className="bar-value-tooltip">₱{item.value.toLocaleString()}</span>
                  </div>
                  <span className="bar-label">{item.month}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="chart-card">
          <h3 className="chart-title">Inventory Health (Top 5)</h3>
          <div className="bar-chart">
            <div className="chart-content">
              {inventoryChart.map((item, i) => (
                <div key={i} className="bar-container">
                  <div className={`bar ${item.stock < 10 ? 'bar-danger' : 'bar-normal'}`} 
                       style={{ height: `${(item.stock / Math.max(...inventoryChart.map(d => d.stock), 1)) * 100}%` }}>
                    <span className="bar-value-tooltip">{item.stock} stocks</span>
                  </div>
                  <span className="bar-label" title={item.name}>{item.name.substring(0, 8)}..</span>
                </div>
              ))}
            </div>
          </div>
          {realStats.lowStock > 0 && (
            <div className="alert-footer">
              <AlertTriangle size={14} />
              <span>Needs Restock: {realStats.lowStock} Items</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default Overview;
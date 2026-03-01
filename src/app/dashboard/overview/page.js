"use client";

import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import '../dashboard.styles.css';
import {
  DollarSign, ClipboardList, Package, Users,
  Loader2, AlertTriangle, BellRing
} from 'lucide-react';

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
        (payload) => handleNewOrder(payload.new)
      )
      .subscribe();

    return () => supabase.removeChannel(channel);
  }, []);

  const handleNewOrder = (order) => {
    audioRef.current?.play().catch(err => console.log("Audio blocked:", err));
    setNewOrderAlert(`New Order Received! ID: #ORD-${order.order_id} — ₱${Number(order.total_amount).toLocaleString()}`);
    fetchDashboardData();
    setTimeout(() => setNewOrderAlert(null), 6000);
  };

  async function fetchDashboardData() {
    try {
      const { data: ordersData } = await supabase
        .from('orders')
        .select('total_amount, created_at');

      const { data: productsData } = await supabase
        .from('products')
        .select('product_name, stock_quantity');

      const { count: userCount } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true });

      // ── Sales Chart: group by month, show all 12 months ────────────────
      const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                      'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthlySales = Array(12).fill(0);

      ordersData?.forEach(order => {
        const month = new Date(order.created_at).getMonth(); // 0–11
        monthlySales[month] += Number(order.total_amount) || 0;
      });

      // Only show months that have data, or at least the current month range
      const currentMonth = new Date().getMonth();
      const formattedSales = MONTHS.slice(0, currentMonth + 1).map((m, i) => ({
        month: m,
        value: monthlySales[i]
      }));

      // Fallback: if no orders yet, show last 6 months as zero
      const salesData = formattedSales.length > 0
        ? formattedSales.slice(-7) // show last 7 months max
        : MONTHS.slice(0, 7).map(m => ({ month: m, value: 0 }));

      // ── Inventory Chart: top 5 by stock quantity ────────────────────────
      const formattedInventory = (productsData || [])
        .sort((a, b) => b.stock_quantity - a.stock_quantity)
        .slice(0, 5)
        .map(p => ({
          name: p.product_name,
          stock: p.stock_quantity
        }));

      setSalesChart(salesData);
      setInventoryChart(formattedInventory);
      setRealStats({
        revenue: ordersData?.reduce((acc, o) => acc + (Number(o.total_amount) || 0), 0) || 0,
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

  // ── Helpers ──────────────────────────────────────────────────────────────
  const salesMax = Math.max(...salesChart.map(d => d.value), 1);
  const inventoryMax = Math.max(...inventoryChart.map(d => d.stock), 1);

  const truncate = (str, len = 10) =>
    str.length > len ? str.substring(0, len) + '…' : str;

  const formatCurrency = (val) =>
    val >= 1000
      ? `₱${(val / 1000).toFixed(1)}k`
      : `₱${val}`;

  if (loading) return (
    <div className="loading-state">
      <Loader2 className="animate-spin" size={48} style={{ color: '#2563eb' }} />
      <p>CONNECTING TO BISU SERVER...</p>
    </div>
  );

  return (
    <div className="overview-container">

      {/* ── Realtime Notification Toast ────────────────────────────────── */}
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

      {/* ── Stats Grid ─────────────────────────────────────────────────── */}
      <div className="stats-grid">
        {[
          {
            title: 'Total Revenue',
            val: `₱${realStats.revenue.toLocaleString()}`,
            ic: <DollarSign size={22} />,
            cl: 'stat-green'
          },
          {
            title: 'Total Orders',
            val: realStats.orders,
            ic: <ClipboardList size={22} />,
            cl: 'stat-blue'
          },
          {
            title: 'Low Stock Items',
            val: realStats.lowStock,
            ic: <Package size={22} />,
            cl: realStats.lowStock > 0 ? 'stat-red-alert' : 'stat-orange'
          },
          {
            title: 'Active Users',
            val: realStats.users,
            ic: <Users size={22} />,
            cl: 'stat-purple'
          }
        ].map((s, i) => (
          <div
            key={i}
            className={`stat-card ${s.title === 'Low Stock Items' && realStats.lowStock > 0 ? 'pulse-border' : ''}`}
          >
            <div className="stat-header">
              <div className="stat-info">
                <p className="stat-title">{s.title}</p>
                <h3 className="stat-value">{s.val}</h3>
              </div>
              <div className={`stat-icon ${s.cl}`}>{s.ic}</div>
            </div>
          </div>
        ))}
      </div>

      {/* ── Charts Grid ────────────────────────────────────────────────── */}
      <div className="charts-grid">

        {/* Sales Overview */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Sales Overview</h3>
            <span className="chart-subtitle">Monthly Revenue</span>
          </div>

          {salesChart.every(d => d.value === 0) ? (
            <div className="chart-empty">
              <DollarSign size={32} opacity={0.3} />
              <p>No sales data yet</p>
            </div>
          ) : (
            <div className="bar-chart-wrapper">
              {/* Y-axis labels */}
              <div className="y-axis">
                {[100, 75, 50, 25, 0].map(pct => (
                  <span key={pct} className="y-label">
                    {pct === 0 ? '0' : formatCurrency((salesMax * pct) / 100)}
                  </span>
                ))}
              </div>

              {/* Bars */}
              <div className="chart-bars-area">
                <div className="gridlines">
                  {[75, 50, 25].map(pct => (
                    <div key={pct} className="gridline" style={{ bottom: `${pct}%` }} />
                  ))}
                </div>
                {salesChart.map((item, i) => {
                  const heightPct = salesMax > 0 ? (item.value / salesMax) * 100 : 0;
                  return (
                    <div key={i} className="bar-col">
                      <div className="bar-tooltip-wrapper">
                        <div
                          className="bar sales-bar"
                          style={{ height: `${Math.max(heightPct, item.value > 0 ? 2 : 0)}%` }}
                        >
                          <div className="bar-tooltip">
                            ₱{item.value.toLocaleString()}
                          </div>
                        </div>
                      </div>
                      <span className="bar-label">{item.month}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Inventory Health */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Inventory Health</h3>
            <span className="chart-subtitle">Top 5 Products by Stock</span>
          </div>

          {inventoryChart.length === 0 ? (
            <div className="chart-empty">
              <Package size={32} opacity={0.3} />
              <p>No inventory data yet</p>
            </div>
          ) : (
            <div className="bar-chart-wrapper">
              {/* Y-axis labels */}
              <div className="y-axis">
                {[100, 75, 50, 25, 0].map(pct => (
                  <span key={pct} className="y-label">
                    {Math.round((inventoryMax * pct) / 100)}
                  </span>
                ))}
              </div>

              {/* Bars */}
              <div className="chart-bars-area">
                <div className="gridlines">
                  {[75, 50, 25].map(pct => (
                    <div key={pct} className="gridline" style={{ bottom: `${pct}%` }} />
                  ))}
                </div>
                {inventoryChart.map((item, i) => {
                  const heightPct = inventoryMax > 0 ? (item.stock / inventoryMax) * 100 : 0;
                  const isDanger = item.stock < 10;
                  return (
                    <div key={i} className="bar-col">
                      <div className="bar-tooltip-wrapper">
                        <div
                          className={`bar ${isDanger ? 'bar-danger' : 'bar-normal'}`}
                          style={{ height: `${Math.max(heightPct, item.stock > 0 ? 2 : 0)}%` }}
                        >
                          <div className="bar-tooltip">
                            {item.stock} stocks
                            {isDanger && <span className="tooltip-warning"> ⚠ Low</span>}
                          </div>
                        </div>
                      </div>
                      <span className="bar-label" title={item.name}>
                        {truncate(item.name, 8)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {realStats.lowStock > 0 && (
            <div className="alert-footer">
              <AlertTriangle size={14} />
              <span>{realStats.lowStock} item{realStats.lowStock > 1 ? 's' : ''} need restocking</span>
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

export default Overview;
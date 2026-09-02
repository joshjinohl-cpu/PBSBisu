

"use client";

import React, { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import '../dashboard.styles.css';
import {
  DollarSign, ClipboardList, Package, Users,
  Loader2, AlertTriangle, BellRing
} from 'lucide-react';

function Overview() {
  const router = useRouter();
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

    return () => {
      if (channel) {
        supabase.removeChannel(channel);
      }
    };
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

      // ── Sales Chart ─────────────────────────────────────────────────────
      const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
        'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      const monthlySales = Array(12).fill(0);
      ordersData?.forEach(order => {
        const month = new Date(order.created_at).getMonth();
        monthlySales[month] += Number(order.total_amount) || 0;
      });
      const currentMonth = new Date().getMonth();
      const formattedSales = MONTHS.slice(0, currentMonth + 1).map((m, i) => ({
        month: m, value: monthlySales[i]
      }));
      const salesData = formattedSales.length > 0
        ? formattedSales.slice(-7)
        : MONTHS.slice(0, 7).map(m => ({ month: m, value: 0 }));

      // ── Inventory Line Chart: top 8 products by stock ───────────────────
      const formattedInventory = (productsData || [])
        .sort((a, b) => b.stock_quantity - a.stock_quantity)
        .slice(0, 8)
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
  const stockMax = Math.max(...inventoryChart.map(d => d.stock), 1);

  const truncate = (str, len = 9) =>
    str.length > len ? str.substring(0, len) + '…' : str;

  const formatCurrency = (val) =>
    val >= 1000 ? `₱${(val / 1000).toFixed(1)}k` : `₱${val}`;

  // ── Build SVG polyline points for inventory line chart ──────────────────
  const LINE_W = 520;
  const LINE_H = 180;
  const PAD_L = 48;
  const PAD_R = 16;
  const PAD_T = 16;
  const PAD_B = 40;
  const chartW = LINE_W - PAD_L - PAD_R;
  const chartH = LINE_H - PAD_T - PAD_B;

  const getX = (i) =>
    inventoryChart.length < 2
      ? PAD_L + chartW / 2
      : PAD_L + (i / (inventoryChart.length - 1)) * chartW;

  const getY = (stock) =>
    PAD_T + chartH - (stock / stockMax) * chartH;

  const linePoints = inventoryChart
    .map((d, i) => `${getX(i)},${getY(d.stock)}`)
    .join(' ');

  const areaPoints = inventoryChart.length > 0
    ? `${getX(0)},${PAD_T + chartH} ` +
    inventoryChart.map((d, i) => `${getX(i)},${getY(d.stock)}`).join(' ') +
    ` ${getX(inventoryChart.length - 1)},${PAD_T + chartH}`
    : '';

  const yTicks = [0, 25, 50, 75, 100].map(pct => ({
    pct,
    val: Math.round((stockMax * pct) / 100),
    y: PAD_T + chartH - (chartH * pct) / 100,
  }));

  if (loading) return (
    <div className="loading-state">
      <Loader2 className="animate-spin" size={48} style={{ color: '#2563eb' }} />
      <p>CONNECTING TO BISU SERVER...</p>
    </div>
  );

  return (
    <div className="overview-container">

      {/* ── Realtime Toast ─────────────────────────────────────────────── */}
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
          { title: 'Total Revenue', val: `₱${realStats.revenue.toLocaleString()}`, ic: <DollarSign size={22} />, cl: 'stat-green' },
          { title: 'Total Orders', val: realStats.orders, ic: <ClipboardList size={22} />, cl: 'stat-blue' },
          { title: 'Low Stock Items', val: realStats.lowStock, ic: <Package size={22} />, cl: realStats.lowStock > 0 ? 'stat-red-alert' : 'stat-orange' },
          { title: 'Active Users', val: realStats.users, ic: <Users size={22} />, cl: 'stat-purple' },
        ].map((s, i) => (
          <div 
            key={i} 
            className={`stat-card ${s.title === 'Low Stock Items' && realStats.lowStock > 0 ? 'pulse-border' : ''} clickable-card`}
            style={{ cursor: 'pointer', transition: 'transform 0.2s', '&:hover': { transform: 'scale(1.02)' } }}
            onClick={() => {
              if (s.title === 'Total Revenue' || s.title === 'Total Orders') router.push('/dashboard?tab=Orders');
              if (s.title === 'Low Stock Items') router.push('/dashboard?tab=Inventory');
              if (s.title === 'Active Users') router.push('/dashboard?tab=Customers');
            }}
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

        {/* ── Sales Overview (bar chart) ── */}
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
              <div className="y-axis">
                {[100, 75, 50, 25, 0].map(pct => (
                  <span key={pct} className="y-label">
                    {pct === 0 ? '0' : formatCurrency((salesMax * pct) / 100)}
                  </span>
                ))}
              </div>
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
                        <div className="bar sales-bar"
                          style={{ height: `${Math.max(heightPct, item.value > 0 ? 2 : 0)}%` }}>
                          <div className="bar-tooltip">₱{item.value.toLocaleString()}</div>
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

        {/* ── Inventory Levels (line chart) ── */}
        <div className="chart-card">
          <div className="chart-header">
            <h3 className="chart-title">Inventory Levels</h3>
            <span className="chart-subtitle">Key Products</span>
          </div>

          {inventoryChart.length === 0 ? (
            <div className="chart-empty">
              <Package size={32} opacity={0.3} />
              <p>No inventory data yet</p>
            </div>
          ) : (
            <div className="inv-line-chart">
              <svg
                viewBox={`0 0 ${LINE_W} ${LINE_H}`}
                preserveAspectRatio="none"
                style={{ width: '100%', height: '100%', overflow: 'visible' }}
              >
                <defs>
                  <linearGradient id="lineAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#10b981" stopOpacity="0.18" />
                    <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                  </linearGradient>
                </defs>

                {/* Gridlines */}
                {yTicks.map(t => (
                  <g key={t.pct}>
                    <line
                      x1={PAD_L} y1={t.y} x2={LINE_W - PAD_R} y2={t.y}
                      stroke="#f1f5f9" strokeWidth="1"
                    />
                    <text
                      x={PAD_L - 6} y={t.y + 4}
                      textAnchor="end" fontSize="10" fill="#94a3b8"
                    >
                      {t.val}
                    </text>
                  </g>
                ))}

                {/* Area fill */}
                {areaPoints && (
                  <polygon points={areaPoints} fill="url(#lineAreaGrad)" />
                )}

                {/* Line */}
                {inventoryChart.length > 1 && (
                  <polyline
                    points={linePoints}
                    fill="none"
                    stroke="#10b981"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                  />
                )}

                {/* Dots + tooltips */}
                {inventoryChart.map((d, i) => {
                  const cx = getX(i);
                  const cy = getY(d.stock);
                  const isDanger = d.stock < 10;
                  return (
                    <g key={i} className="inv-dot-group">
                      <circle
                        cx={cx} cy={cy} r="5"
                        fill={isDanger ? '#ef4444' : '#10b981'}
                        stroke="white" strokeWidth="2"
                      />
                      {/* X-axis label */}
                      <text
                        x={cx} y={PAD_T + chartH + 16}
                        textAnchor="middle" fontSize="10" fill="#94a3b8"
                      >
                        {truncate(d.name, 9)}
                      </text>
                      {/* Tooltip on hover via foreignObject trick — using title */}
                      <title>{d.name}: {d.stock} stocks{isDanger ? ' ⚠ Low' : ''}</title>
                    </g>
                  );
                })}
              </svg>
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
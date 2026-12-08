


"use client";

import React, { useCallback, useEffect, useMemo, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { useQueryClient } from '@tanstack/react-query';
import { prefetchAllDashboardTables } from '@/lib/prefetchDashboardData';
import { useSchoolYears } from '@/hooks/useSchoolYears';
import '../dashboard.styles.css';
import {
  DollarSign, ClipboardList, Package, Users,
  Loader2, AlertTriangle, BellRing, CalendarDays
} from 'lucide-react';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function Overview() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(true);
  const [inventoryChart, setInventoryChart] = useState([]);
  const [salesChart, setSalesChart] = useState([]);
  const [newOrderAlert, setNewOrderAlert] = useState(null);
  const [realStats, setRealStats] = useState({
    revenue: 0, orders: 0, lowStock: 0, users: 0
  });

  // ── Date filter state ────────────────────────────────────────────────
  const [filterYear, setFilterYear] = useState('');
  const [filterMonth, setFilterMonth] = useState("all"); // "all" or 0-11

  useEffect(() => {
    prefetchAllDashboardTables(queryClient);
  }, [queryClient]);

  const { data: schoolYearRows = [], isLoading: schoolYearsLoading } = useSchoolYears();
  const schoolYears = useMemo(() => schoolYearRows.filter((row) => row.start_date && row.end_date)
    .sort((a, b) => new Date(b.start_date) - new Date(a.start_date)), [schoolYearRows]);

  useEffect(() => {
    if (!filterYear && schoolYears.length) {
      const activeYear = schoolYears.find((row) => row.is_active) || schoolYears[0];
      setFilterYear(String(activeYear.school_year_id));
    }
  }, [filterYear, schoolYears]);

  const selectedSchoolYear = schoolYears.find((year) => String(year.school_year_id) === filterYear);
  const monthOptions = useMemo(() => {
    const options = [];
    if (selectedSchoolYear) {
      const cursor = new Date(`${selectedSchoolYear.start_date}T00:00:00`);
      const end = new Date(`${selectedSchoolYear.end_date}T00:00:00`);
      cursor.setDate(1);
      while (cursor <= end) {
        const key = `${cursor.getFullYear()}-${String(cursor.getMonth()).padStart(2, '0')}`;
        options.push({ key, label: `${MONTHS[cursor.getMonth()]} ${cursor.getFullYear()}` });
        cursor.setMonth(cursor.getMonth() + 1);
      }
    }
    return options;
  }, [selectedSchoolYear]);

  const audioRef = useRef(null);

  const fetchDashboardData = useCallback(async () => {
    try {
      // ── Build date range based on filters ─────────────────────────────
      if (!selectedSchoolYear) return;
      const schoolStart = new Date(`${selectedSchoolYear.start_date}T00:00:00`);
      const schoolEndExclusive = new Date(`${selectedSchoolYear.end_date}T00:00:00`);
      schoolEndExclusive.setDate(schoolEndExclusive.getDate() + 1);
      let dateFrom = schoolStart;
      let dateTo = schoolEndExclusive;
      if (filterMonth === "all") {
        dateFrom = schoolStart;
      } else {
        const [year, month] = filterMonth.split('-').map(Number);
        const monthStart = new Date(year, month, 1);
        const monthEnd = new Date(year, month + 1, 1);
        if (monthStart > dateFrom) dateFrom = monthStart;
        if (monthEnd < dateTo) dateTo = monthEnd;
      }
      const dateFromIso = new Date(Date.UTC(dateFrom.getFullYear(), dateFrom.getMonth(), dateFrom.getDate())).toISOString();
      const dateToIso = new Date(Date.UTC(dateTo.getFullYear(), dateTo.getMonth(), dateTo.getDate())).toISOString();

      // ── Fetch orders within the date range ────────────────────────────
      const { data: ordersData } = await supabase
        .from('orders')
        .select('total_amount, created_at')
        .eq('is_deleted', false)
        .gte('created_at', dateFromIso)
        .lt('created_at', dateToIso)
        .neq('status_type_id', 3) // Exclude rejected orders
        .neq('status_type_id', 9); // Exclude cancelled orders

      // ── Fetch non-time-based data (always all) ────────────────────────
      const { data: productsData } = await supabase
        .from('products')
        .select('product_name, stock_quantity');

      const { count: userCount } = await supabase
        .from('users')
        .select('*', { count: 'exact', head: true });

      // ── Sales Chart ─────────────────────────────────────────────────
      if (filterMonth === "all") {
        const monthlySales = monthOptions.map((month) => ({ ...month, value: 0 }));
        ordersData?.forEach(order => {
          const date = new Date(order.created_at);
          const key = `${date.getFullYear()}-${String(date.getMonth()).padStart(2, '0')}`;
          const month = monthlySales.find((item) => item.key === key);
          if (month) month.value += Number(order.total_amount) || 0;
        });
        setSalesChart(monthlySales.map(({ label, value }) => ({ month: label, value })));
      } else {
        const [year, month] = filterMonth.split('-').map(Number);
        const m = month;
        const daysInMonth = new Date(year, m + 1, 0).getDate();
        const dailySales = Array(daysInMonth).fill(0);
        ordersData?.forEach(order => {
          const day = new Date(order.created_at).getDate() - 1;
          if (day >= 0 && day < daysInMonth) {
            dailySales[day] += Number(order.total_amount) || 0;
          }
        });
        // Group into weekly buckets for cleaner display
        const weekBuckets = [];
        for (let i = 0; i < daysInMonth; i += 7) {
          const end = Math.min(i + 7, daysInMonth);
          const sum = dailySales.slice(i, end).reduce((a, b) => a + b, 0);
          weekBuckets.push({ month: `${i + 1}-${end}`, value: sum });
        }
        setSalesChart(weekBuckets);
      }

      // ── Inventory Line Chart: top 8 products by stock ───────────────
      const formattedInventory = (productsData || [])
        .sort((a, b) => b.stock_quantity - a.stock_quantity)
        .slice(0, 8)
        .map(p => ({
          name: p.product_name,
          stock: p.stock_quantity
        }));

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
  }, [filterYear, filterMonth, selectedSchoolYear, monthOptions]);

  const handleNewOrder = useCallback((order) => {
    audioRef.current?.play().catch(err => console.log("Audio blocked:", err));
    setNewOrderAlert(`New Order Received! ID: #ORD-${order.order_id} — ₱${Number(order.total_amount).toLocaleString()}`);
    fetchDashboardData();
    setTimeout(() => setNewOrderAlert(null), 6000);
  }, [fetchDashboardData]);

  useEffect(() => {
    audioRef.current = new Audio('https://assets.mixkit.co/active_storage/sfx/2869/2869-preview.mp3');

    let stopped = false, latestId = null, running = false;
    const poll = async () => {
      if (running) return;
      running = true;
      try {
        const { data, error } = await supabase.from('orders').select('order_id,total_amount,created_at')
          .order('order_id', { ascending: false }).limit(1);
        if (!stopped && !error && data?.length) {
          if (latestId !== null && data[0].order_id > latestId) handleNewOrder(data[0]);
          latestId = data[0].order_id;
        }
      } finally { running = false; }
    };
    poll();
    const timer = setInterval(poll, 15000);
    return () => { stopped = true; clearInterval(timer); };
  }, [handleNewOrder]);

  // Re-fetch when filters change
  useEffect(() => {
    fetchDashboardData();
  }, [fetchDashboardData]);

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

  // ── Filter label for display ────────────────────────────────────────────
  const selectedMonth = monthOptions.find((month) => month.key === filterMonth);
  const filterLabel = filterMonth === "all"
    ? (selectedSchoolYear?.year_label || 'Select a school year')
    : (selectedMonth?.label || selectedSchoolYear?.year_label || 'Select a school year');

  if (loading || schoolYearsLoading) return (
    <div className="loading-state">
      <Loader2 className="animate-spin" size={48} style={{ color: "var(--color-info)" }} />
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

      {/* ── Date Filter Bar ────────────────────────────────────────────── */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20,
        flexWrap: 'wrap', padding: '12px 18px',
        background: "var(--color-surface)", borderRadius: 14,
        boxShadow: '0 1px 6px rgba(0,0,0,0.06)',
        border: "1px solid var(--color-border)"
      }}>
        <CalendarDays size={18} style={{ color: "var(--color-purple)" }} />
        <span style={{ fontWeight: 700, fontSize: '0.85rem', color: "var(--color-text)" }}>Filter Period:</span>

        <select
          value={filterYear}
          onChange={e => { setFilterYear(e.target.value); setFilterMonth('all'); }}
          style={{
            padding: '7px 14px', borderRadius: 10, border: "1.5px solid var(--color-border)",
            fontWeight: 600, fontSize: '0.82rem', color: "var(--color-text)",
            background: "var(--color-surface-muted)", cursor: 'pointer', outline: 'none'
          }}
        >
          {schoolYears.map((year) => (
            <option key={year.school_year_id} value={year.school_year_id}>{year.year_label}{year.is_active ? ' (Active)' : ''}</option>
          ))}
        </select>

        <select
          value={filterMonth}
          onChange={e => setFilterMonth(e.target.value)}
          style={{
            padding: '7px 14px', borderRadius: 10, border: "1.5px solid var(--color-border)",
            fontWeight: 600, fontSize: '0.82rem', color: "var(--color-text)",
            background: "var(--color-surface-muted)", cursor: 'pointer', outline: 'none'
          }}
        >
          <option value="all">All Months</option>
          {monthOptions.map((month) => (
            <option key={month.key} value={month.key}>{month.label}</option>
          ))}
        </select>

        <span style={{
          marginLeft: 'auto', fontSize: '0.78rem', color: "var(--color-text-muted)",
          fontWeight: 500, display: 'flex', alignItems: 'center', gap: 6
        }}>
          Showing: <strong style={{ color: "var(--color-purple)" }}>{filterLabel}</strong>
        </span>
      </div>

      {/* ── Stats Grid ─────────────────────────────────────────────────── */}
      <div className="stats-grid">
        {[
          { title: 'Total Revenue', val: `₱${realStats.revenue.toLocaleString()}`, ic: <DollarSign size={22} />, cl: 'stat-green', sub: filterLabel },
          { title: 'Total Orders', val: realStats.orders, ic: <ClipboardList size={22} />, cl: 'stat-blue', sub: filterLabel },
          { title: 'Low Stock Items', val: realStats.lowStock, ic: <Package size={22} />, cl: realStats.lowStock > 0 ? 'stat-red-alert' : 'stat-orange', sub: 'Current' },
          { title: 'Active Users', val: realStats.users, ic: <Users size={22} />, cl: 'stat-purple', sub: 'All time' },
        ].map((s, i) => (
          <div
            key={i}
            className={`stat-card ${s.title === 'Low Stock Items' && realStats.lowStock > 0 ? 'pulse-border' : ''} clickable-card`}
            style={{ cursor: 'pointer', transition: 'transform 0.2s' }}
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
                <span style={{ fontSize: '0.7rem', color: "var(--color-text-muted)", marginTop: 2 }}>{s.sub}</span>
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
            <span className="chart-subtitle">{filterMonth === "all" ? `Monthly Revenue — ${selectedSchoolYear?.year_label || ''}` : `Weekly Revenue — ${selectedMonth?.label || ''}`}</span>
          </div>

          {salesChart.every(d => d.value === 0) ? (
            <div className="chart-empty">
              <DollarSign size={32} opacity={0.3} />
              <p>No sales data for {filterLabel}</p>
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
                      stroke="var(--color-border)" strokeWidth="1"
                    />
                    <text
                      x={PAD_L - 6} y={t.y + 4}
                      textAnchor="end" fontSize="10" fill="var(--color-text-muted)"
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
                    stroke="var(--color-success)"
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
                        stroke="var(--color-surface)" strokeWidth="2"
                      />
                      {/* X-axis label */}
                      <text
                        x={cx} y={PAD_T + chartH + 16}
                        textAnchor="middle" fontSize="10" fill="var(--color-text-muted)"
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
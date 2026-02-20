"use client"; // FIX: Mandatory para sa useEffect at useState

import React, { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import '../dashboard.styles.css';
import { DollarSign, ClipboardList, Package, Users, Loader2, Eye } from 'lucide-react';

function Overview() {
  const [loading, setLoading] = useState(true);
  const [recentOrders, setRecentOrders] = useState([]);
  const [realStats, setRealStats] = useState({
    revenue: 0,
    orders: 0,
    lowStock: 0,
    users: 0 
  });

  useEffect(() => {
    fetchDashboardData();
  }, []);

  async function fetchDashboardData() {
    setLoading(true);
    try {
      // 1. Fetch live summary statistics
      const { data: ordersData } = await supabase.from('orders').select('total_amount');
      const { count: lowStockCount } = await supabase.from('products').select('*', { count: 'exact', head: true }).lt('stock_quantity', 10);
      const { count: userCount } = await supabase.from('users').select('*', { count: 'exact', head: true });

      // 2. Fetch detailed Recent Orders
      // FIX: Inalis ang 'customer_name' dahil wala ito sa database mo
      const { data: latestOrders, error: fetchError } = await supabase
        .from('orders')
        .select('order_id, total_amount, status, created_at')
        .order('created_at', { ascending: false })
        .limit(5);

      if (fetchError) throw fetchError;

      const totalRevenue = ordersData?.reduce((acc, curr) => acc + (curr.total_amount || 0), 0) || 0;

      setRealStats({
        revenue: totalRevenue,
        orders: ordersData?.length || 0,
        lowStock: lowStockCount || 0,
        users: userCount || 0 
      });
      
      setRecentOrders(latestOrders || []);
    } catch (error) {
      console.error("Error loading dashboard data:", error.message);
    } finally {
      setLoading(false);
    }
  }

  // Define the top 4 status cards
  const stats = [
    { title: 'Total Revenue', value: `₱${realStats.revenue.toLocaleString()}`, change: '+12% from last month', icon: <DollarSign size={24} />, colorClass: 'stat-green' },
    { title: 'Total Orders', value: realStats.orders.toString(), change: 'Live from Database', icon: <ClipboardList size={24} />, colorClass: 'stat-blue' },
    { title: 'Low Stock Items', value: realStats.lowStock.toString(), change: 'Requires attention', icon: <Package size={24} />, colorClass: 'stat-orange' },
    { title: 'Active Users', value: realStats.users.toString(), change: 'Total registered users', icon: <Users size={24} />, colorClass: 'stat-purple' }
  ];

  // Chart data configuration
  const salesData = [
    { month: 'Jan', value: 4200 }, { month: 'Feb', value: 3000 },
    { month: 'Mar', value: 2000 }, { month: 'Apr', value: 2800 },
    { month: 'May', value: 2000 }, { month: 'Jun', value: 2400 },
    { month: 'Jul', value: 3500 }
  ];
  const maxSales = Math.max(...salesData.map(d => d.value));

  if (loading) return (
    <div className="flex flex-col justify-center items-center h-96">
      <Loader2 className="animate-spin text-blue-500 mb-4" size={48} />
      <p className="text-slate-500 font-bold uppercase tracking-widest text-xs">Loading Dashboard...</p>
    </div>
  );

  return (
    <div className="overview-container animate-in fade-in duration-500">
      {/* 1. Statistics Grid */}
      <div className="stats-grid">
        {stats.map((stat, index) => (
          <div key={index} className="stat-card">
            <div className="stat-header">
              <div className="stat-info">
                <p className="stat-title">{stat.title}</p>
                <h3 className="stat-value">{stat.value}</h3>
              </div>
              <div className={`stat-icon ${stat.colorClass}`}><span>{stat.icon}</span></div>
            </div>
            <p className="stat-change">{stat.change}</p>
          </div>
        ))}
      </div>

      {/* 2. Charts Grid */}
      <div className="charts-grid mb-8">
        <div className="chart-card">
          <h3 className="chart-title">Sales Overview</h3>
          <div className="bar-chart">
            <div className="chart-content">
              {salesData.map((item, index) => (
                <div key={index} className="bar-container">
                  <div className="bar" style={{ height: `${(item.value / maxSales) * 100}%` }}></div>
                  <span className="bar-label">{item.month}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="chart-card">
          <h3 className="chart-title">Inventory Levels (Top Products)</h3>
          <div className="flex items-center justify-center h-48">
             <p className="text-slate-400 italic text-sm text-center tracking-tight">Visualizing stock trends...</p>
          </div>
        </div>
      </div>

      {/* 3. Recent Orders Table */}
      <div className="table-card">
        <div className="flex justify-between items-center mb-6">
          <h3 className="chart-title">Recent Orders</h3>
          <button onClick={fetchDashboardData} className="text-[10px] font-black text-blue-600 hover:underline uppercase tracking-widest">
            Refresh Data
          </button>
        </div>
        
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr className="text-[10px] tracking-[0.15em]">
                <th>ORDER ID</th>
                <th>CUSTOMER</th>
                <th>DATE</th>
                <th>TOTAL</th>
                <th>STATUS</th>
                <th className="text-right">ACTION</th>
              </tr>
            </thead>
            <tbody>
              {recentOrders.length > 0 ? recentOrders.map((order) => (
                <tr key={order.order_id} className="group">
                  <td className="font-bold text-slate-700 uppercase">ord-{order.order_id}</td>
                  {/* FIX: Fallback sa 'Walk-in' dahil wala pang customer_name column */}
                  <td className="text-slate-500 font-medium">Walk-in Customer</td>
                  <td className="text-slate-500">{order.created_at ? new Date(order.created_at).toLocaleDateString() : 'N/A'}</td>
                  <td className="font-black text-slate-900">₱{order.total_amount?.toLocaleString()}</td>
                  <td>
                    <span className={`status-badge ${
                      order.status === 'completed' ? 'status-active' : 
                      order.status === 'processing' ? 'status-low' : 'status-out'
                    }`}>
                      {order.status || 'pending'}
                    </span>
                  </td>
                  <td className="text-right">
                    <button className="inline-flex items-center gap-1 text-blue-600 font-black text-[10px] hover:bg-blue-50 px-3 py-1.5 rounded-lg transition-all">
                      <Eye size={12} /> VIEW
                    </button>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan="6" className="text-center py-10 text-slate-400 italic text-xs">
                    Walang nakitang orders sa database.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default Overview;
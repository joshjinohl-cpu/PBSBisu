import React from 'react'
import '../dashboard.styles.css';
import { DollarSign, ClipboardList, Package, Users } from 'lucide-react';

function Overview() {
    // Stats data
  const stats = [
    {
      title: 'Total Revenue',
      value: '₱1,285',
      change: '+12% from last month',
      icon: <DollarSign size={24} />, 
      colorClass: 'stat-green'
    },
    {
      title: 'Total Orders',
      value: '3',
      change: '3 new today',
      icon: <ClipboardList size={24} />, 
      colorClass: 'stat-blue'
    },
    {
      title: 'Low Stock Items',
      value: '0',
      change: 'Requires attention',
      icon: <Package size={24} />, 
      colorClass: 'stat-orange'
    },
    {
      title: 'Active Users',
      value: '156',
      change: '+24 this week',
      icon: <Users size={24} />, 
      colorClass: 'stat-purple'
    }
  ]; 
    
    // Sales data for chart
  const salesData = [
    { month: 'Jan', value: 4200 },
    { month: 'Feb', value: 3000 },
    { month: 'Mar', value: 2000 },
    { month: 'Apr', value: 2800 },
    { month: 'May', value: 2000 },
    { month: 'Jun', value: 2400 },
    { month: 'Jul', value: 3500 }
  ];

  // Inventory data for line chart
  const inventoryData = [
    { name: 'Jinga (Waterch...', value: 50 },
    { name: 'Fresh Questing Chic...', value: 100 },
    { name: 'Fresh Tilapia', value: 120 },
    { name: 'Bangus Fingerling...', value: 900 },
    { name: 'School ID Printing', value: 950 },
    { name: 'Bluetooth', value: 500 }
  ];

  const maxSales = Math.max(...salesData.map(d => d.value));
  const maxInventory = Math.max(...inventoryData.map(d => d.value));
  return (
    <>
    {/* Stats Grid */}
    <div className="stats-grid">
          {stats.map((stat, index) => (
            <div key={index} className="stat-card">
              <div className="stat-header">
                <div className="stat-info">
                  <p className="stat-title">{stat.title}</p>
                  <h3 className="stat-value">{stat.value}</h3>
                </div>
                <div className={`stat-icon ${stat.colorClass}`}>
                  <span>{stat.icon}</span>
                </div>
              </div>
              <p className="stat-change">{stat.change}</p>
            </div>
          ))}
        </div>

        {/* Charts Grid */}
        <div className="charts-grid">
          {/* Sales Overview Chart */}
          <div className="chart-card">
            <h3 className="chart-title">Sales Overview</h3>
            <div className="bar-chart">
              <div className="chart-content">
                {salesData.map((item, index) => (
                  <div key={index} className="bar-container">
                    <div 
                      className="bar"
                      style={{ height: `${(item.value / maxSales) * 100}%` }}
                    ></div>
                    <span className="bar-label">{item.month}</span>
                  </div>
                ))}
              </div>
              {/* Y-axis labels */}
              <div className="y-axis">
                <span>4000</span>
                <span>3000</span>
                <span>2000</span>
                <span>1000</span>
                <span>0</span>
              </div>
            </div>
          </div>

          {/* Inventory Levels Chart */}
          <div className="chart-card">
            <h3 className="chart-title">Inventory Levels (Key Products)</h3>
            <div className="line-chart">
              {/* Grid lines */}
              <div className="chart-grid">
                {[1000, 750, 500, 250, 0].map((val, i) => (
                  <div key={i} className="grid-line">
                    <span className="grid-label">{val}</span>
                  </div>
                ))}
              </div>
              
              {/* Line chart */}
              <svg className="line-svg" preserveAspectRatio="none">
                <polyline
                  fill="none"
                  stroke="#10b981"
                  strokeWidth="3"
                  points={inventoryData.map((item, i) => {
                    const x = (i / (inventoryData.length - 1)) * 100;
                    const y = 100 - (item.value / maxInventory) * 100;
                    return `${x}%,${y}%`;
                  }).join(' ')}
                />
                {inventoryData.map((item, i) => {
                  const x = (i / (inventoryData.length - 1)) * 100;
                  const y = 100 - (item.value / maxInventory) * 100;
                  return (
                    <circle
                      key={i}
                      cx={`${x}%`}
                      cy={`${y}%`}
                      r="5"
                      fill="#10b981"
                    />
                  );
                })}
              </svg>
              
              {/* X-axis labels */}
              <div className="x-axis">
                {inventoryData.map((item, i) => (
                  <span key={i} className="x-label">{item.name}</span>
                ))}
              </div>
            </div>
          </div>
        </div>
    </>
  )
}

export default Overview
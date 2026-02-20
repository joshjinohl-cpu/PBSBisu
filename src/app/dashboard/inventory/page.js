"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Search, Filter, Loader2 } from "lucide-react";
import "./inventory.styles.css";

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchProducts();
  }, []);

  async function fetchProducts() {
    setLoading(true);
    // Kinuha ang data base sa columns ng iyong products table
    const { data, error } = await supabase
      .from('products')
      .select('product_id, product_name, stock_quantity, price, status');

    if (!error) {
      setProducts(data || []);
    } else {
      console.error("Fetch error:", error.message);
    }
    setLoading(false);
  }

  // Logic para sa paghahanap ng isda
  const filteredProducts = products.filter(item =>
    item.product_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getStatusBadge = (quantity) => {
    if (quantity <= 0) return { label: 'out of stock', class: 'status-out' };
    if (quantity < 10) return { label: 'low stock', class: 'status-low' }; // Bagong 'low stock' alert
    return { label: 'available', class: 'status-active' };
  };

  if (loading) return (
    <div className="flex justify-center items-center h-64">
      <Loader2 className="animate-spin text-blue-500" size={40} />
    </div>
  );

  return (
    <div className="inventory-section">
      <div className="table-card">
        <div className="table-header-container">
          <div className="flex flex-col">
            <h2 className="text-xl font-bold text-gray-800">Product Inventory</h2>
            <p className="text-sm text-gray-500">Manage your fish stocks and pricing</p>
          </div>
          <div className="header-controls">
            <div className="search-wrapper">
              <Search size={18} className="search-icon" />
              <input 
                type="text" 
                placeholder="Search products..." 
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button className="filter-btn">
              <Filter size={18} />
              <span>Filter</span>
            </button>
          </div>
        </div>
        
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>PRODUCT ID</th>
                <th>NAME</th>
                <th>STOCK</th>
                <th>PRICE</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {filteredProducts.length === 0 ? (
                <tr><td colSpan="6" className="text-center py-10 text-gray-400">No fish products found.</td></tr>
              ) : (
                filteredProducts.map((item) => {
                  const status = getStatusBadge(item.stock_quantity);
                  return (
                    <tr key={item.product_id} className="hover:bg-gray-50/50">
                      <td className="id-cell font-mono text-xs">#PROD-{item.product_id}</td>
                      <td className="name-cell font-semibold">{item.product_name}</td>
                      <td className="text-secondary">
                        <span className={item.stock_quantity < 10 ? 'text-orange-600 font-bold' : ''}>
                          {item.stock_quantity}
                        </span> in stock
                      </td>
                      <td className="font-bold text-blue-600">₱{item.price}</td>
                      <td>
                        <span className={`status-badge ${status.class}`}>
                          {status.label}
                        </span>
                      </td>
                      <td>
                        <button className="px-3 py-1 text-xs font-bold border border-blue-500 text-blue-500 rounded hover:bg-blue-500 hover:text-white transition-all">
                          Edit Stock
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
"use client";

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import { useRouter } from 'next/navigation';
import { Search, Plus, Minus, X, ShoppingCart } from 'lucide-react';
import './catalog.styles.css';
import Navbar from '@/components/navbar';

export default function Catalog() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('All');
  const [quantities, setQuantities] = useState({});
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // Fetch Data from Supabase
  useEffect(() => {
    async function fetchCatalog() {
      setLoading(true);
      const { data, error } = await supabase.from('products').select('*'); 
      if (!error) {
        setProducts(data);
      } else {
        console.error("Error fetching catalog:", error.message);
      }
      setLoading(false);
    }
    fetchCatalog();
  }, []);

  // Filtering Logic
  const filteredProducts = products.filter((product) => {
    const matchesCategory = filter === 'All' || product.category === filter;
    const matchesSearch = product.product_name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  function updateQuantity(id, delta) {
    setQuantities((prev) => {
      const current = prev[id] || 1;
      let next = current + delta;
      if (next < 1) next = 1;
      const product = products.find((p) => p.product_id === id);
      if (next > product?.stock_quantity) next = product.stock_quantity;
      return { ...prev, [id]: next };
    });
  }

  function handleAddToCart(product) {
    const qty = quantities[product.product_id] || 1;
    setCart((prevCart) => {
      const existingItem = prevCart.find(item => item.product_id === product.product_id);
      if (existingItem) {
        return prevCart.map(item => 
          item.product_id === product.product_id ? { ...item, qty: item.qty + qty } : item
        );
      }
      return [...prevCart, { ...product, qty }];
    });
    setQuantities(prev => ({...prev, [product.product_id]: 1}));
  }

  const handleProceedToCheckout = () => {
    if (cart.length === 0) return;
    localStorage.setItem('pendingOrder', JSON.stringify(cart));
    router.push('/checkout');
  };

  const calculateTotal = () => cart.reduce((total, item) => total + (item.price * item.qty), 0);
  const totalItemsCount = cart.reduce((total, item) => total + item.qty, 0);

  if (loading) return <div className="loading-state">Loading Catalog...</div>;

  return (
    <div className="catalog-wrapper">
      <Navbar cartCount={totalItemsCount} onCartClick={() => setIsCartOpen(true)} />

      <main className="catalog-container">
        {/* Header Section: Title left, Controls right */}
        <header className="catalog-header">
          <div className="header-left">
            <h1 className="catalog-title">Product & Services Catalog</h1>
            <p className="catalog-subtitle">Browse our fresh produce and auxiliary services.</p>
          </div>

          <div className="header-right">
            <div className="search-box">
              <Search className="search-icon" size={18} />
              <input 
                type="text" 
                placeholder="Search products..." 
                className="search-input" 
                value={searchTerm} 
                onChange={(e) => setSearchTerm(e.target.value)} 
              />
            </div>
            <div className="filter-group">
              {['All', 'Fish', 'Auxiliary'].map((cat) => (
                <button 
                  key={cat} 
                  className={`filter-tab ${filter === cat ? 'active' : ''}`} 
                  onClick={() => setFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* Product Grid */}
        <section className="products-grid">
          {filteredProducts.map((product) => (
            <article key={product.product_id} className="product-card">
              <div className="product-image-wrapper">
                <img src={product.image_url || "/image/placeholder.png"} alt={product.product_name} className="product-image" />
                <span className={`product-badge ${product.category?.toLowerCase()}`}>{product.category}</span>
                {product.harvest_date && <div className="harvest-tag">Harvest: {product.harvest_date}</div>}
              </div>

              <div className="product-info">
                <div className="info-top">
                   <h2 className="product-name">{product.product_name}</h2>
                   <div className="price-tag">
                      <span className="price-amount">₱{product.price}</span>
                      <span className="price-unit">per {product.category === 'Fish' ? 'kg' : 'pc'}</span>
                   </div>
                </div>
                
                <p className="product-description">{product.description || "Fresh produce from BISU."}</p>
                <p className="stock-info">Stock: <span>{product.stock_quantity}</span></p>

                <div className="product-actions">
                  <div className="quantity-control">
                    <button onClick={() => updateQuantity(product.product_id, -1)}><Minus size={14}/></button>
                    <span>{quantities[product.product_id] || 1}</span>
                    <button onClick={() => updateQuantity(product.product_id, 1)}><Plus size={14}/></button>
                  </div>
                  <button 
                    className="add-to-cart-btn" 
                    onClick={() => handleAddToCart(product)}
                    disabled={product.stock_quantity <= 0}
                  >
                    <Plus size={16} /> Add to Cart
                  </button>
                </div>
              </div>
            </article>
          ))}
        </section>
      </main>

      {/* Cart Sidebar */}
      <div className={`cart-sidebar ${isCartOpen ? 'open' : ''}`}>
        <div className="cart-sidebar-header">
          <h2>Shopping Cart</h2>
          <button className="close-sidebar" onClick={() => setIsCartOpen(false)}><X /></button>
        </div>
        <div className="cart-sidebar-content">
          {cart.length === 0 ? (
            <p className="empty-msg">Your cart is empty.</p>
          ) : (
            cart.map((item) => (
              <div key={item.product_id} className="cart-sidebar-item">
                <img src={item.image_url || "/image/placeholder.png"} alt={item.product_name} className="cart-item-img" />
                <div className="cart-item-details">
                  <h4>{item.product_name}</h4>
                  <p>{item.qty} x ₱{item.price}</p>
                </div>
              </div>
            ))
          )}
        </div>
        {cart.length > 0 && (
          <div className="cart-sidebar-footer">
            <div className="total-row"><span>Total:</span><span>₱{calculateTotal()}</span></div>
            <button className="checkout-btn" onClick={handleProceedToCheckout}>Proceed to Checkout</button>
          </div>
        )}
      </div>
      {isCartOpen && <div className="cart-overlay" onClick={() => setIsCartOpen(false)}></div>}
    </div>
  );
}
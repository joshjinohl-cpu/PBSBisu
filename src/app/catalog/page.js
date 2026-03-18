"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { Search, Plus, Minus, Send, X, Info } from "lucide-react"; // Added icons
import "./catalog.styles.css";
import Navbar from "@/components/navbar";
import Sidebar from "@/components/sidebar";

export default function Catalog() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("All");
  const [activeType, setActiveType] = useState("Products");
  const [quantities, setQuantities] = useState({});
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // --- Inquiry States ---
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [inquiryMsg, setInquiryMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      const [prodRes, servRes] = await Promise.all([
        supabase.from("products").select("*"),
        supabase.from("auxiliary_services").select("*")
      ]);

      if (!prodRes.error) setProducts(prodRes.data);
      if (!servRes.error) setServices(servRes.data);
      setLoading(false);
    }
    fetchData();
  }, []);

  // --- Handle Inquiry Submission ---
  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      alert("Please login first to send an inquiry.");
      return;
    }
    const user = JSON.parse(userStr);
    setSubmitting(true);

    try {
      const { error } = await supabase.from("service_inquiries").insert([{
        user_id: user.user_id || user.id,
        service_id: selectedService.id,
        notes: inquiryMsg,
        status: "pending"
      }]);

      if (error) throw error;

      alert("Inquiry sent successfully! Admin will contact you soon.");
      setIsInquiryOpen(false);
      setInquiryMsg("");
    } catch (err) {
      alert("Error sending inquiry: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // --- Quantity Control ---
  const updateQuantity = (id, delta) => {
    setQuantities(prev => {
      const current = prev[id] || 1;
      const next = current + delta;
      return { ...prev, [id]: next > 0 ? next : 1 };
    });
  };

  // --- Add to Cart ---
  const handleAddToCart = (product) => {
    const qty = quantities[product.product_id] || 1;
    
    // Check if item is out of stock (quick check)
    if (product.stock_quantity <= 0) {
      alert("This product is currently out of stock.");
      return;
    }

    setCart(prev => {
      const existing = prev.find(item => item.product_id === product.product_id);
      if (existing) {
        return prev.map(item => 
          item.product_id === product.product_id 
            ? { ...item, qty: item.qty + qty } 
            : item
        );
      }
      return [...prev, { ...product, qty }];
    });

    // Reset quantity for this product
    setQuantities(prev => ({ ...prev, [product.product_id]: 1 }));
    alert(`${product.product_name} added to cart!`);
  };

  const filteredItems = (activeType === "Products" ? products : services).filter((item) => {
    const matchesCategory = filter === "All" || item.category === filter;
    const itemName = activeType === "Products" ? item.product_name : item.name;
    const matchesSearch = itemName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  if (loading) return <div className="spinner-overlay"><div className="spinner" /></div>;

  return (
    <div className="Product & Services-wrapper">
      <Navbar cartCount={cart.reduce((t, i) => t + i.qty, 0)} onCartClick={() => setIsCartOpen(true)} />

      <main className="catalog-container">
        
        <header className="catalog-header">
          <div className="header-left">
            <h1 className="catalog-title">Products and Services</h1>
            <p className="catalog-subtitle">Browse our fresh produce and auxiliary services.</p>
          </div>
          <div className="header-right">
             {/* Search and Tabs (Keep your existing JSX here) */}
             <div className="header-right-top">
              <div className="search-box">
                <Search className="search-icon" size={18} />
                <input
                  type="text"
                  placeholder="Search..."
                  className="search-input"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <div className="type-tabs">
                {["Products", "Services"].map(type => (
                  <button 
                    key={type} 
                    className={`type-tab ${activeType === type ? 'active' : ''}`}
                    onClick={() => { setActiveType(type); setFilter("All"); }}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>
            <div className="cat-tabs">
              {["All", ...(activeType === "Products" ? ["Fish", "Auxiliary"] : ["Printing", "Binding", "School Supplies"])].map((cat) => (
                <button key={cat} className={`filter-tab ${filter === cat ? "active" : ""}`} onClick={() => setFilter(cat)}>
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </header>

        <section className="products-grid">
          {filteredItems.map((item) => (
            <article key={activeType === "Products" ? item.product_id : item.id} className="product-card">
              <div className="product-image-wrapper">
                <img src={item.image_url || "/image/placeholder.png"} alt={activeType === "Products" ? item.product_name : item.name} className="product-image" />
                <span className={`product-badge ${item.category?.toLowerCase().replace(/\s+/g, '-')}`}>{item.category}</span>
              </div>

              <div className="product-info">
                <div className="info-top">
                  <h2 className="product-name">{activeType === "Products" ? item.product_name : item.name}</h2>
                  <div className="price-tag">
                    <span className="price-amount">₱{item.price}</span>
                    <span className="price-unit">per {activeType === "Products" ? (item.category === "Fish" ? "kg" : "pc") : "unit"}</span>
                  </div>
                </div>

                <p className="product-description">{item.description || "BISU Services/Produce."}</p>
                
                {activeType === "Products" ? (
                  <div className="product-actions">
                    <div className="quantity-control">
                      <button onClick={() => updateQuantity(item.product_id, -1)}><Minus size={14} /></button>
                      <span>{quantities[item.product_id] || 1}</span>
                      <button onClick={() => updateQuantity(item.product_id, 1)}><Plus size={14} /></button>
                    </div>
                    <button className="add-to-cart-btn" onClick={() => handleAddToCart(item)} disabled={item.stock_quantity <= 0}>
                      <Plus size={16} /> Add to Cart
                    </button>
                  </div>
                ) : (
                  <div className="product-actions" style={{ marginTop: 'auto' }}>
                    <button 
                      className="add-to-cart-btn" 
                      style={{ width: '100%', background: '#6366f1' }}
                      onClick={() => {
                        const userStr = localStorage.getItem("user");
                        if (!userStr) {
                          alert("Please login first before inquiring. Thank you!");
                          router.push("/signin"); 
                          return;
                        }
                        setSelectedService(item);
                        setIsInquiryOpen(true);
                      }}
                    >
                      <Send size={16} /> Inquire Now
                    </button>
                  </div>
                )}
              </div>
            </article>
          ))}
        </section>
      </main>

      {/* --- Inquiry Modal UI --- */}
      {isInquiryOpen && selectedService && (
        <div className="modal-overlay" onClick={() => setIsInquiryOpen(false)}>
          <div className="inquiry-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Service Inquiry</h2>
              <button className="close-btn" onClick={() => setIsInquiryOpen(false)}><X size={20} /></button>
            </div>
            <form onSubmit={handleInquirySubmit} className="modal-body">
              <div className="service-preview">
                <Info size={18} color="#6366f1" />
                <span>You are inquiring about: <strong>{selectedService.name}</strong></span>
              </div>
              <label>Message / Specifications</label>
              <textarea 
                placeholder="Ex: I want to print 50 pages of my thesis, black and white..."
                value={inquiryMsg}
                onChange={(e) => setInquiryMsg(e.target.value)}
                required
              />
              <button type="submit" className="submit-inquiry-btn" disabled={submitting}>
                {submitting ? "Sending..." : "Send Inquiry"}
              </button>
            </form>
          </div>
        </div>
      )}

      <Sidebar isOpen={isCartOpen} onClose={() => setIsCartOpen(false)} cart={cart} onUpdateCart={setCart} />
    </div>
  );
}
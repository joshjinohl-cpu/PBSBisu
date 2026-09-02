"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { Search, Plus, Minus, Send, X, Info, Clock, ShoppingCart, Calendar, Trash2 } from "lucide-react";
import "./catalog.styles.css";
import Navbar from "@/components/navbar";

export default function Catalog() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("All");
  const [activeType, setActiveType] = useState("Products");
  const [quantities, setQuantities] = useState({});
  const [cart, setCart] = useState([]);
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // --- Inquiry States ---
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [inquiryMsg, setInquiryMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // --- Fish Request States ---
  const [isFishRequestOpen, setIsFishRequestOpen] = useState(false);
  const [fishRequestProduct, setFishRequestProduct] = useState(null);
  const [fishRequestQty, setFishRequestQty] = useState(1);

  // Redirect admin/staff users to the dashboard catalog view
  useEffect(() => {
    const userStr = localStorage.getItem("user");
    const token = localStorage.getItem("token");
    if (token && userStr) {
      try {
        const user = JSON.parse(userStr);
        const role = (user.role || "").toLowerCase();
        if (role === "admin" || role === "staff") {
          router.replace("/dashboard?tab=Catalog");
          return;
        }
      } catch (e) {}
    }
  }, [router]);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);

      // Fire-and-forget: auto-sync stock for announcements whose harvest date has arrived
      fetch("/api/announcements/check-harvest").catch(() => {});

      const [prodRes, servRes, annRes] = await Promise.all([
        supabase.from("products").select("*, product_category(category_name)").eq("is_deleted", false).eq("is_active", 1),
        supabase.from("auxiliary_services").select("*").eq("is_deleted", false),
        supabase
          .from("announcements")
          .select("*")
          .eq("is_deleted", false)
          .not("product_id", "is", null)
      ]);

      if (!prodRes.error) {
        // Map product_category join to a flat `category` field for convenience
        const mapped = (prodRes.data || []).map(p => ({
          ...p,
          category: p.product_category?.category_name || "Uncategorized"
        }));
        setProducts(mapped);
      }
      if (!servRes.error) {
        const CAT_MAP = { 1: "School Supplies", 2: "Binding", 3: "Others", 4: "Printing" };
        const mappedServices = (servRes.data || []).map(s => ({
          ...s,
          category: CAT_MAP[s.service_category_id] || "Others"
        }));
        setServices(mappedServices);
      }
      if (!annRes.error) setAnnouncements(annRes.data || []);
      setLoading(false);
    }
    fetchData();
  }, []);

  // Sync cart to localStorage so checkout page can read it
  useEffect(() => {
    if (cart.length > 0) {
      localStorage.setItem("pendingOrder", JSON.stringify(cart));
    }
  }, [cart]);

  // Load saved cart on mount
  useEffect(() => {
    const savedCart = localStorage.getItem("pendingOrder");
    if (savedCart) {
      try { setCart(JSON.parse(savedCart)); } catch (e) {}
    }
  }, []);

  // --- Get announcement for a fish product ---
  const getAnnouncementForProduct = (productId) => {
    return announcements.find(
      (ann) => String(ann.product_id) === String(productId)
    ) || null;
  };

  // --- Check if harvest date has arrived and not yet expired ---
  const getHarvestStatus = (ann) => {
    if (!ann) return "no_announcement";

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const harvestDate = ann.available_date ? new Date(ann.available_date) : null;
    if (harvestDate) harvestDate.setHours(0, 0, 0, 0);

    const deadline = ann.preorder_deadline ? new Date(ann.preorder_deadline) : null;

    // If preorder deadline has passed
    if (deadline && new Date() > deadline) return "expired";

    // If harvest date is in the future
    if (harvestDate && harvestDate > today) return "upcoming";

    // If harvest date has arrived (today or past) and within deadline
    if (harvestDate && harvestDate <= today) return "available";

    // No date set but has announcement
    return "available";
  };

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
      const { data, error } = await supabase
        .from("service_inquiries")
        .insert([{
          user_id: user.user_id || user.id,
          service_id: selectedService.id,
          notes: inquiryMsg,
          status: "pending"
        }])
        .select();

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

  // --- Fish Request Submit ---
  const handleFishRequestSubmit = async (e) => {
    e.preventDefault();
    const userStr = localStorage.getItem("user");
    if (!userStr) {
      alert("Please login first to request an order.");
      router.push("/signin");
      return;
    }
    const user = JSON.parse(userStr);
    setSubmitting(true);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_id: user.user_id || user.id,
          product_id: fishRequestProduct.product_id,
          quantity: fishRequestQty,
          pickup_date: new Date().toISOString()
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to submit request");
      alert("Request submitted successfully! The admin will review your order and notify you once it's ready.");
      setIsFishRequestOpen(false);
      setFishRequestProduct(null);
      setFishRequestQty(1);
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setSubmitting(false);
    }
  };

  // --- Cart Panel Functions ---
  const calculateTotal = () => cart.reduce((total, item) => total + (item.price * item.qty), 0);

  const handleIncreaseCart = (product_id) => {
    const updated = cart.map(item => {
      if (item.product_id === product_id) {
        const maxStock = item.stock_quantity || Infinity;
        if (item.qty >= maxStock) return item;
        return { ...item, qty: item.qty + 1 };
      }
      return item;
    });
    setCart(updated);
    localStorage.setItem('pendingOrder', JSON.stringify(updated));
  };

  const handleDecreaseCart = (product_id) => {
    const updated = cart
      .map(item => item.product_id === product_id ? { ...item, qty: item.qty - 1 } : item)
      .filter(item => item.qty > 0);
    setCart(updated);
    localStorage.setItem('pendingOrder', JSON.stringify(updated));
  };

  const handleRemoveCart = (product_id) => {
    const updated = cart.filter(item => item.product_id !== product_id);
    setCart(updated);
    localStorage.setItem('pendingOrder', JSON.stringify(updated));
  };

  const handleProceedToCheckout = () => {
    if (cart.length === 0) return;
    const token = localStorage.getItem("token");
    if (!token) {
      localStorage.setItem('pendingOrder', JSON.stringify(cart));
      alert("Please login or create an account to proceed with your order.");
      router.push('/signin');
    } else {
      localStorage.setItem('pendingOrder', JSON.stringify(cart));
      router.push('/checkout');
    }
  };

  // --- Quantity Control ---
  const updateQuantity = (id, delta) => {
    setQuantities(prev => {
      const current = prev[id] || 1;
      let next = current + delta;
      if (next < 1) next = 1;
      // Enforce max against product stock
      const product = products.find(p => p.product_id === id);
      if (product && product.stock_quantity > 0 && next > product.stock_quantity) {
        next = product.stock_quantity;
      }
      return { ...prev, [id]: next };
    });
  };

  // --- Add to Cart ---
  const handleAddToCart = (product) => {
    const qty = quantities[product.product_id] || 1;

    if (product.stock_quantity <= 0) {
      alert("This product is currently out of stock.");
      return;
    }

    if (qty > product.stock_quantity) {
      alert(`Only ${product.stock_quantity} kg available. Please reduce your quantity.`);
      return;
    }

    setCart(prev => {
      const existing = prev.find(item => item.product_id === product.product_id);
      if (existing) {
        const newQty = existing.qty + qty;
        if (newQty > product.stock_quantity) {
          alert(`You already have ${existing.qty} in cart. Only ${product.stock_quantity} kg total available.`);
          return prev;
        }
        return prev.map(item =>
          item.product_id === product.product_id
            ? { ...item, qty: newQty }
            : item
        );
      }
      return [...prev, { ...product, qty }];
    });

    setQuantities(prev => ({ ...prev, [product.product_id]: 1 }));
    setIsMobileCartOpen(true);
  };

  // Get user role for filtering
  const [userRole, setUserRole] = useState("");
  useEffect(() => {
    const role = (localStorage.getItem("userRole") || "").toLowerCase();
    setUserRole(role);
  }, []);

  const filteredItems = (activeType === "Products" ? products : services).filter((item) => {
    const matchesCategory = filter === "All" || item.category === filter;
    const itemName = activeType === "Products" ? item.product_name : item.name;
    const matchesSearch = itemName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // --- Format date helper ---
  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  // --- Render Fish Card Actions ---
  const renderFishActions = (item) => {
    const ann = getAnnouncementForProduct(item.product_id);
    const status = getHarvestStatus(ann);
    const stock = item.stock_quantity; // Use real product stock (already synced by backend)

    if (status === "no_announcement") {
      return (
        <div className="fish-no-harvest">
          <span className="fish-no-harvest-text" style={{ marginBottom: "8px", display: "inline-block" }}>
            No harvest scheduled yet
          </span>
          <button 
            className="inquire-btn"
            style={{ width: "100%", background: "#3b82f6", color: "white", padding: "8px", borderRadius: "6px", fontSize: "0.85rem" }}
            onClick={() => {
              setFishRequestProduct(item);
              setIsFishRequestOpen(true);
            }}
          >
            <Clock size={14} style={{ display: "inline", marginRight: "4px", verticalAlign: "middle" }} />
            Request Order
          </button>
        </div>
      );
    }

    if (status === "upcoming") {
      return (
        <div className="fish-upcoming">
          <div className="fish-upcoming-badge">
            <Calendar size={13} />
            <span>Harvest on {formatDate(ann.available_date)}</span>
          </div>
          {ann.estimated_stock && (
            <p className="fish-deadline-note">
              Expected: {ann.estimated_stock} kg available
            </p>
          )}
          {ann.preorder_deadline && (
            <p className="fish-deadline-note">
              Pre-order deadline: {formatDate(ann.preorder_deadline)}
            </p>
          )}
          {ann.is_reservation_enabled && (
            <button
              className="fish-preorder-btn"
              onClick={() => {
                const userStr = localStorage.getItem("user");
                if (!userStr) {
                  alert("Please login first to pre-order.");
                  router.push("/signin");
                  return;
                }
                handleAddToCart(item);
              }}
            >
              <Clock size={14} /> Pre-order Now
            </button>
          )}
        </div>
      );
    }

    if (status === "expired") {
      return (
        <div className="fish-expired">
          <span className="fish-expired-badge">
            Harvest period ended
          </span>
        </div>
      );
    }

    if (status === "available") {
      // SOLD OUT
      if (stock <= 0) {
        return (
          <div className="fish-available">
            <div className="fish-stock-info">
              <span className="fish-stock-label">Stock:</span>
              <span className="fish-stock-count low">Sold Out</span>
            </div>
            <div className="product-actions">
              <button className="add-to-cart-btn sold-out-btn" disabled>
                <ShoppingCart size={15} /> Sold Out
              </button>
            </div>
          </div>
        );
      }

      // Available with stock
      return (
        <div className="fish-available">
          <div className="fish-stock-info">
            <span className="fish-stock-label">Available Stock:</span>
            <span className={`fish-stock-count ${stock <= 10 ? 'low' : ''}`}>
              {stock} kg
            </span>
            {ann?.preorder_deadline && (
              <span className="fish-until">
                Until {formatDate(ann.preorder_deadline)}
              </span>
            )}
          </div>
          <div className="product-actions">
            <div className="quantity-control">
              <button onClick={() => updateQuantity(item.product_id, -1)}>
                <Minus size={14} />
              </button>
              <span>{quantities[item.product_id] || 1}</span>
              <button onClick={() => updateQuantity(item.product_id, 1)}>
                <Plus size={14} />
              </button>
            </div>
            <button
              className="add-to-cart-btn"
              onClick={() => {
                const userStr = localStorage.getItem("user");
                if (!userStr) {
                  alert("Please login first to order.");
                  router.push("/signin");
                  return;
                }
                handleAddToCart(item);
              }}
            >
              <ShoppingCart size={15} /> Add to Cart
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  if (loading) return <div className="spinner-overlay"><div className="spinner" /></div>;

  return (
    <div className="catalog-page-wrapper">
      <Navbar cartCount={cart.reduce((t, i) => t + i.qty, 0)} onCartClick={() => setIsMobileCartOpen(true)} />

      <div className="catalog-split-layout">
        <main className="catalog-container">

          <header className="catalog-header">
            <div className="catalog-header-top">
              <div className="header-left">
                <h1 className="catalog-title">Products & Services</h1>
                <p className="catalog-subtitle">Browse our fresh produce and auxiliary services</p>
              </div>
              <div className="header-right">
                <div className="search-box">
                  <Search className="search-icon" size={16} />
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
            </div>
            <div className="cat-tabs">
              {["All", ...(activeType === "Products"
                ? ["Fresh Fish", "Auxiliary Services"]
                : ["Printing", "Binding", "School Supplies"])
              ].map((cat) => (
                <button
                  key={cat}
                  className={`filter-tab ${filter === cat ? "active" : ""}`}
                  onClick={() => setFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </header>

        <section className="products-grid">
          {filteredItems.map((item) => {
            const isFish = activeType === "Products" && item.category === "Fresh Fish";

            return (
              <article
                key={activeType === "Products" ? item.product_id : item.id}
                className="product-card"
              >
                <div className="product-image-wrapper">
                  <img
                    src={item.image_url || "/image/placeholder.png"}
                    alt={activeType === "Products" ? item.product_name : item.name}
                    className="product-image"
                  />
                  <span className={`product-badge ${item.category?.toLowerCase().replace(/\s+/g, '-')}`}>
                    {item.category}
                  </span>
                  {/* Show harvest date on image if fish has upcoming announcement */}
                  {isFish && (() => {
                    const ann = getAnnouncementForProduct(item.product_id);
                    const status = getHarvestStatus(ann);
                    if (ann && ann.available_date && (status === "upcoming" || status === "available")) {
                      return (
                        <div className="fish-harvest-overlay">
                          Harvest: {formatDate(ann.available_date)}
                        </div>
                      );
                    }
                    return null;
                  })()}
                </div>

                <div className="product-info">
                  <div className="info-top">
                    <h2 className="product-name">
                      {activeType === "Products" ? item.product_name : item.name}
                    </h2>
                    <div className="price-tag">
                      <span className="price-amount">₱{item.price}</span>
                      <span className="price-unit">
                        per {activeType === "Products"
                          ? (item.category === "Fresh Fish" ? "kg" : "pc")
                          : "unit"}
                      </span>
                    </div>
                  </div>

                  <p className="product-description">
                    {item.description || "BISU Services/Produce."}
                  </p>

                  {/* ── FISH: announcement-based actions ── */}
                  {isFish ? renderFishActions(item) : (

                    /* ── NON-FISH PRODUCTS ── */
                    activeType === "Products" ? (
                      <div className="product-actions">
                        <div className="quantity-control">
                          <button onClick={() => updateQuantity(item.product_id, -1)}>
                            <Minus size={14} />
                          </button>
                          <span>{quantities[item.product_id] || 1}</span>
                          <button onClick={() => updateQuantity(item.product_id, 1)}>
                            <Plus size={14} />
                          </button>
                        </div>
                        <button
                          className="add-to-cart-btn"
                          onClick={() => handleAddToCart(item)}
                          disabled={item.stock_quantity <= 0}
                        >
                          <Plus size={16} /> Add to Cart
                        </button>
                      </div>
                    ) : (

                      /* ── SERVICES ── */
                      <div className="product-actions">
                        <button
                          className="inquire-btn"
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
                          <Send size={14} /> Inquire Now
                        </button>
                      </div>
                    )
                  )}
                </div>
              </article>
            );
          })}
        </section>
        </main>

        {/* --- Cart Panel --- */}
        <aside className={`catalog-cart-panel ${isMobileCartOpen ? 'mobile-open' : ''}`}>
          {/* Cart Header */}
          <div className="catalog-cart-header">
            <h2>Shopping Cart</h2>
            <button className="mobile-close-btn" onClick={() => setIsMobileCartOpen(false)}>
              <X size={20} />
            </button>
          </div>

          {/* Cart Content */}
          <div className="catalog-cart-content">
            {cart.length === 0 ? (
              <p className="catalog-cart-empty">Your cart is empty.</p>
            ) : (
              cart.map((item) => (
                <div key={item.product_id} className="catalog-cart-item">
                  <img 
                    src={item.image_url || "/image/placeholder.png"} 
                    alt={item.product_name} 
                    className="catalog-cart-item-img" 
                  />
                  <div className="catalog-cart-item-details">
                    <h4>{item.product_name}</h4>
                    <p className="catalog-cart-item-price">₱{(item.price * item.qty).toLocaleString()}</p>
                    <div className="catalog-cart-item-controls">
                      <div className="catalog-cart-qty">
                        <button onClick={() => handleDecreaseCart(item.product_id)}><Minus size={14} /></button>
                        <span>{item.qty}</span>
                        <button onClick={() => handleIncreaseCart(item.product_id)}><Plus size={14} /></button>
                      </div>
                      <button className="catalog-cart-remove" onClick={() => handleRemoveCart(item.product_id)}>
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Cart Footer */}
          {cart.length > 0 && (
            <div className="catalog-cart-footer">
              <div className="catalog-cart-total">
                <span>Total:</span>
                <span>₱{calculateTotal().toLocaleString()}</span>
              </div>
              <button className="catalog-cart-checkout" onClick={handleProceedToCheckout}>
                Proceed to Checkout
              </button>
            </div>
          )}
        </aside>
      </div>

      {/* Mobile Cart Bar */}
      {cart.length > 0 && !isMobileCartOpen && (
        <div className="catalog-mobile-cart-bar">
          <button className="catalog-mobile-cart-btn" onClick={() => setIsMobileCartOpen(true)}>
            <span>🛒 {cart.reduce((t, i) => t + i.qty, 0)} item{cart.length > 1 ? 's' : ''}</span>
            <span>₱{calculateTotal().toLocaleString()}</span>
          </button>
        </div>
      )}

      {/* --- Inquiry Modal --- */}
      {isInquiryOpen && selectedService && (
        <div className="modal-overlay" onClick={() => setIsInquiryOpen(false)}>
          <div className="inquiry-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Service Inquiry</h2>
              <button className="close-btn" onClick={() => setIsInquiryOpen(false)}>
                <X size={20} />
              </button>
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

      {/* --- Fish Request Modal --- */}
      {isFishRequestOpen && fishRequestProduct && (
        <div className="modal-overlay" onClick={() => setIsFishRequestOpen(false)}>
          <div className="inquiry-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.2rem', fontWeight: '800', margin: 0 }}>Request Order (Pre-order)</h2>
              <button style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px' }} onClick={() => setIsFishRequestOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleFishRequestSubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px', background: '#eff6ff', borderRadius: '10px', fontSize: '0.9rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Info size={18} color="#3b82f6" />
                  <span>You are requesting: <strong>{fishRequestProduct.product_name}</strong></span>
                </div>
              </div>
              
              <p style={{ fontSize: "0.85rem", color: "#64748b", margin: "0" }}>
                There is currently no harvest scheduled. The admin will schedule your request and notify you.
              </p>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#475569' }}>Quantity (kg)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: '#f8fafc', padding: '8px', borderRadius: '8px', width: 'fit-content' }}>
                  <button type="button" onClick={() => setFishRequestQty(q => Math.max(1, q - 1))} style={{ background: 'white', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '4px', cursor: 'pointer' }}>
                    <Minus size={14} />
                  </button>
                  <span style={{ minWidth: '30px', textAlign: 'center', fontWeight: 'bold' }}>{fishRequestQty}</span>
                  <button type="button" onClick={() => setFishRequestQty(q => q + 1)} style={{ background: 'white', border: '1px solid #cbd5e1', borderRadius: '4px', padding: '4px', cursor: 'pointer' }}>
                    <Plus size={14} />
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', justifySelf: 'flex-end', justifyContent: 'space-between', padding: '15px 0', borderTop: '1px solid #e2e8f0', marginTop: 'auto' }}>
                 <span style={{ fontWeight: 600 }}>Estimated Total:</span>
                 <span style={{ fontWeight: 800, color: '#2563eb' }}>₱{(fishRequestProduct.price * fishRequestQty).toLocaleString()}</span>
              </div>
              
              <button 
                type="submit" 
                style={{ width: '100%', padding: '14px', background: '#3b82f6', color: 'white', fontWeight: '700', border: 'none', borderRadius: '8px', cursor: 'pointer' }}
                disabled={submitting}
              >
                {submitting ? "Submitting..." : "Submit Request"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
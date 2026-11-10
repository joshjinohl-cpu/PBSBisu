import React, { useState, useEffect, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { appFetch, authHeaders } from "@/lib/clientAuth";
import { subscribeToProductStockUpdates } from "@/lib/productStockEvents";
import { Search, Plus, Minus, Send, X, Info, Clock, ShoppingCart, Calendar, Trash2 } from "lucide-react";
import "@/app/catalog/catalog.styles.css";
import { useRouter } from "next/navigation";

export default function CatalogView() {
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("All");
  const [activeType, setActiveType] = useState("Products");
  const [quantities, setQuantities] = useState({});
  const [cart, setCart] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState("");
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);
  const router = useRouter();
  const isLocalCartUpdate = useRef(false);
  
  // --- Inquiry States ---
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [inquiryMsg, setInquiryMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  // --- Uniform Inquiry States ---
  const [uniformPairs, setUniformPairs] = useState(1);
  const [uniformType, setUniformType] = useState("both"); // "up", "down", "both"
  const [uniformSize, setUniformSize] = useState("");
  const [uniformNotes, setUniformNotes] = useState("");

  const isUniformService = (service) => {
    if (!service) return false;
    // Check if the service has variant/size data
    if (service.variants && service.variants.length > 0) return true;
    const name = (service.name || "").toLowerCase();
    return name.includes("uniform") || name.includes("p.e") || name.includes("pe ") || name.includes("pe.");
  };

  // --- Fish Request States ---
  const [isFishRequestOpen, setIsFishRequestOpen] = useState(false);
  const [fishRequestProduct, setFishRequestProduct] = useState(null);
  const [fishRequestQty, setFishRequestQty] = useState(1);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);

      // Only managers may initialize stock when a published harvest starts.
      const userRole = (localStorage.getItem("userRole") || "").toLowerCase();
      if (["admin", "staff"].includes(userRole)) {
        appFetch("/api/announcements/check-harvest").catch(() => {});
      }

      const [prodRes, servRes, annRes] = await Promise.all([
        supabase.from("products").select("*, product_category(category_name)").eq("is_deleted", false).eq("is_active", 1),
        supabase.from("auxiliary_services").select("*").eq("is_deleted", false),
        supabase
          .from("announcements")
          .select("*")
          .eq("is_deleted", false)
          .not("product_id", "is", null)
      ]);

      let mappedProducts = [];
      if (!prodRes.error) {
        mappedProducts = (prodRes.data || []).map(p => {
          let cat = p.product_category?.category_name || "Uncategorized";
          if (/fish/i.test(cat)) cat = "Fish Product";
          else cat = "Auxiliary";
          return { ...p, category: cat };
        });
        setProducts(mappedProducts);
      }
      if (!servRes.error) {
        const CAT_MAP = { 1: "School Supplies", 2: "Binding", 3: "Others", 4: "Printing" };
        const mappedServices = (servRes.data || []).map(s => ({
          ...s,
          category: CAT_MAP[s.service_category_id] || "Others"
        }));
        setServices(mappedServices);
      }
      if (!annRes.error) {
        // All users see all announcements — no role-based filtering (Item 1)
        setAnnouncements(annRes.data || []);
      }
      
      setLoading(false);
    }
    fetchData();
  }, []);

  useEffect(() => subscribeToProductStockUpdates(setProducts), []);

  useEffect(() => {
    const savedCart = localStorage.getItem("pendingOrder");
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error("Error parsing cart from localStorage", e);
      }
    }
    const role = (localStorage.getItem("userRole") || "").toLowerCase();
    setUserRole(role);
  }, []);

  // Save cart TO localStorage when it changes
  useEffect(() => {
    if (cart.length > 0) {
      localStorage.setItem("pendingOrder", JSON.stringify(cart));
    } else {
      localStorage.removeItem("pendingOrder");
    }
    isLocalCartUpdate.current = true;
    window.dispatchEvent(new Event("storage"));
  }, [cart]);

  // Sync cart FROM localStorage when CartSidebar (or other components) update it
  useEffect(() => {
    const syncCartFromStorage = () => {
      if (isLocalCartUpdate.current) {
        isLocalCartUpdate.current = false;
        return;
      }
      const saved = localStorage.getItem("pendingOrder");
      try {
        setCart(saved ? JSON.parse(saved) : []);
      } catch (e) {}
    };
    window.addEventListener("storage", syncCartFromStorage);
    return () => window.removeEventListener("storage", syncCartFromStorage);
  }, []);

  // --- Get announcement for a product ---
  const getAnnouncementForProduct = (productId) => {
    return announcements.find(
      (ann) => String(ann.product_id) === String(productId)
    ) || null;
  };

  // --- Check harvest status ---
  const getHarvestStatus = (ann) => {
    if (!ann) return "no_announcement";

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const harvestDate = ann.available_date ? new Date(ann.available_date) : null;
    if (harvestDate) harvestDate.setHours(0, 0, 0, 0);

    const deadline = ann.preorder_deadline ? new Date(ann.preorder_deadline) : null;

    if (deadline && new Date() > deadline) return "expired";
    if (harvestDate && harvestDate > today) return "upcoming";
    if (harvestDate && harvestDate <= today) return "available";
    return "available";
  };

  // --- Format date ---
  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    return new Date(dateStr).toLocaleDateString("en-PH", {
      month: "short",
      day: "numeric",
      year: "numeric"
    });
  };

  const filteredItems = (activeType === "Products" ? products : services).filter((item) => {
    const matchesCategory = filter === "All" || 
      (item.category && item.category.toLowerCase() === filter.toLowerCase());
    const itemName = activeType === "Products" ? item.product_name : item.name;
    const matchesSearch = itemName.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  function updateQuantity(id, delta) {
    setQuantities((prev) => {
      const current = prev[id] || 1;
      let next = current + delta;
      if (next < 1) next = 1;
      const product = products.find((p) => p.product_id === id);
      if (product && product.stock_quantity > 0 && next > product.stock_quantity) {
        next = product.stock_quantity;
      }
      return { ...prev, [id]: next };
    });
  }

  function handleAddToCart(product) {
    const qty = quantities[product.product_id] || 1;

    if (product.stock_quantity <= 0) {
      alert("This product is currently out of stock.");
      return;
    }

    if (qty > product.stock_quantity) {
      alert(`Only ${product.stock_quantity} kg available.`);
      return;
    }

    setCart((prevCart) => {
      const existingItem = prevCart.find(
        (item) => item.product_id === product.product_id
      );
      if (existingItem) {
        const newQty = existingItem.qty + qty;
        if (newQty > product.stock_quantity) {
          alert(`You already have ${existingItem.qty} in cart. Only ${product.stock_quantity} kg total available.`);
          return prevCart;
        }
        return prevCart.map((item) =>
          item.product_id === product.product_id
            ? { ...item, qty: newQty }
            : item
        );
      }
      return [...prevCart, { ...product, qty }];
    });
    setQuantities((prev) => ({ ...prev, [product.product_id]: 1 }));
    window.dispatchEvent(new Event("openCartSidebar"));
  }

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
    localStorage.setItem('pendingOrder', JSON.stringify(cart));
    router.push('/checkout');
  };

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    const userStr = localStorage.getItem("user");
    if (!userStr) return;
    setSubmitting(true);

    // Build notes from uniform fields or free text
    let notes = inquiryMsg;
    if (isUniformService(selectedService)) {
      const typeLabel = uniformType === 'up' ? 'Upper only' : uniformType === 'down' ? 'Lower only' : 'Both (Upper & Lower)';
      notes = `Pairs: ${uniformPairs}\nType: ${typeLabel}${uniformSize ? `\nSize: ${uniformSize}` : ''}${uniformNotes ? `\nAdditional Notes: ${uniformNotes}` : ''}`;
    }

    try {
      const response = await fetch("/api/service-inquiries", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({ service_id: selectedService.id, notes }),
      });
      if (!response.ok) {
        const result = await response.json();
        throw new Error(result.error || result.message || "Failed to send inquiry.");
      }

      alert("Inquiry sent successfully! Admin will contact you soon.");
      setIsInquiryOpen(false);
      setInquiryMsg("");
      setUniformPairs(1);
      setUniformType("both");
      setUniformSize("");
      setUniformNotes("");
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
        headers: authHeaders({ "Content-Type": "application/json" }),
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

  // --- Render Fish Card Actions ---
  const renderFishActions = (item) => {
    const ann = getAnnouncementForProduct(item.product_id);
    const status = getHarvestStatus(ann);
    const stock = item.stock_quantity;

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
              disabled={stock <= 0}
              onClick={() => handleAddToCart(item)}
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

      return (
        <div className="fish-available">
          <div className="fish-stock-info">
            <span className="fish-stock-label">Available Stock:</span>
            <span className={`fish-stock-count ${stock <= 10 ? 'low' : ''}`}>
              {stock} kg
            </span>
          </div>
          <div className="product-actions">
            <div className="quantity-control">
              <button onClick={() => updateQuantity(item.product_id, -1)}><Minus size={14} /></button>
              <span>{quantities[item.product_id] || 1}</span>
              <button onClick={() => updateQuantity(item.product_id, 1)}><Plus size={14} /></button>
            </div>
            <button
              className="add-to-cart-btn"
              onClick={() => handleAddToCart(item)}
            >
              <ShoppingCart size={15} /> Add to Cart
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  if (loading) {
    return (
      <div className="om-empty">
        <div className="om-spinner" />
        <p>Loading catalog...</p>
      </div>
    );
  }

  return (
    <div className="catalog-split-layout">
      <div className="catalog-container">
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
                {["All", ...(activeType === "Products" ? ["Fish Product", "Auxiliary"] : ["Printing", "Binding", "School Supplies"])].map((cat) => (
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
        {filteredItems.length > 0 ? (
          filteredItems.map((item) => {
            const isFish = activeType === "Products" && /fish/i.test(String(item.category || ""));

            return (
              <article key={activeType === "Products" ? item.product_id : item.id} className="product-card">
                <div className="product-image-wrapper">
                  <img
                    src={item.image_url || "/image/placeholder.png"}
                    alt={activeType === "Products" ? item.product_name : item.name}
                    className="product-image"
                  />
                  <span className={`product-badge ${item.category?.toLowerCase().replace(/\s+/g, '-')}`}>
                    {item.category}
                  </span>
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
                    <h2 className="product-name">{activeType === "Products" ? item.product_name : item.name}</h2>
                    <div className="price-tag">
                      <span className="price-amount">₱{item.price}</span>
                      <span className="price-unit">
                        per {activeType === "Products" ? (item.category === "Fish Product" ? "kg" : "pc") : "unit"}
                      </span>
                    </div>
                  </div>

                  <p className="product-description">
                    {item.description || (isFish ? "Fresh catch from BISU." : (activeType === "Products" ? "Premium quality product from BISU." : "High-quality auxiliary service."))}
                  </p>

                  {/* FISH: announcement-based actions */}
                  {isFish ? renderFishActions(item) : (

                    /* NON-FISH PRODUCTS */
                    activeType === "Products" ? (
                      <>
                        <p className="stock-info">Stock: <span>{item.stock_quantity}</span></p>
                        <div className="product-actions">
                          <div className="quantity-control">
                            <button onClick={() => updateQuantity(item.product_id, -1)}><Minus size={14} /></button>
                            <span>{quantities[item.product_id] || 1}</span>
                            <button onClick={() => updateQuantity(item.product_id, 1)}><Plus size={14} /></button>
                          </div>
                          <button
                            className="add-to-cart-btn"
                            onClick={() => handleAddToCart(item)}
                            disabled={item.stock_quantity <= 0}
                          >
                            <Plus size={16} /> Add to Cart
                          </button>
                        </div>
                      </>
                    ) : (

                      /* SERVICES */
                      <div className="product-actions">
                        <button 
                          className="inquire-btn" 
                          onClick={() => {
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
          })
        ) : (
          <div className="catalog-empty-state" style={{ gridColumn: '1/-1', textAlign: 'center', padding: '40px', color: "var(--color-text-muted)" }}>
            <Search size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
            <h3>No results found</h3>
            <p>Try refreshing the page or adjusting your filter.</p>
          </div>
        )}
      </section>
      </div>



      {/* Inquiry Modal */}
      {isInquiryOpen && selectedService && (
        <div className="modal-overlay" onClick={() => setIsInquiryOpen(false)}>
          <div className="inquiry-modal" onClick={(e) => e.stopPropagation()}>
            <div className="inquiry-modal-header">
              <h2>Service Inquiry</h2>
              <button className="inquiry-modal-close" onClick={() => setIsInquiryOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleInquirySubmit} className="inquiry-modal-body">
              <div className="inquiry-modal-info">
                <Info size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>You are inquiring about: <strong>{selectedService.name}</strong></span>
              </div>
              
              {isUniformService(selectedService) ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                  <div className="inquiry-qty-wrapper">
                    <label className="inquiry-qty-label">Number of Pairs / Pieces</label>
                    <div className="inquiry-qty-control">
                      <button type="button" className="inquiry-qty-btn" onClick={() => setUniformPairs(q => Math.max(1, q - 1))}>
                        <Minus size={16} />
                      </button>
                      <span className="inquiry-qty-value">{uniformPairs}</span>
                      <button type="button" className="inquiry-qty-btn" onClick={() => setUniformPairs(q => q + 1)}>
                        <Plus size={16} />
                      </button>
                    </div>
                  </div>
                  
                  <div className="inquiry-qty-wrapper">
                    <label className="inquiry-qty-label">Garment Type</label>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      {['both', 'up', 'down'].map(t => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setUniformType(t)}
                          style={{
                            flex: 1, padding: '10px', borderRadius: '8px', border: '1px solid',
                            borderColor: uniformType === t ? '#7c3aed' : "var(--color-border)",
                            background: uniformType === t ? "var(--color-purple-surface)" : "var(--color-surface)",
                            color: uniformType === t ? "var(--color-purple)" : "var(--color-text-muted)",
                            fontWeight: '600', cursor: 'pointer', transition: 'all 0.2s'
                          }}
                        >
                          {t === 'both' ? 'Up & Down' : t === 'up' ? 'Upper Only' : 'Lower Only'}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="inquiry-qty-wrapper">
                    <label className="inquiry-qty-label">Select Size</label>
                    {selectedService.variants && selectedService.variants.filter(v => v.price).length > 0 ? (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                        {selectedService.variants.filter(v => v.price).map(v => {
                          const stock = parseInt(v.stock || 0);
                          const isSelected = uniformSize === v.name;
                          const isOutOfStock = stock === 0;
                          
                          // Automatic 50% pricing for Upper/Lower only
                          let displayPrice = parseFloat(v.price);
                          if (uniformType === 'up' || uniformType === 'down') {
                            displayPrice = displayPrice / 2;
                          }

                          return (
                            <button
                              key={v.name}
                              type="button"
                              disabled={isOutOfStock}
                              onClick={() => setUniformSize(v.name)}
                              style={{
                                padding: '10px 14px',
                                borderRadius: '10px',
                                border: '1.5px solid',
                                borderColor: isOutOfStock ? "var(--color-border)" : isSelected ? '#7c3aed' : "var(--color-border)",
                                background: isOutOfStock ? "var(--color-surface-muted)" : isSelected ? "var(--color-purple-surface)" : "var(--color-surface)",
                                color: isOutOfStock ? "var(--color-text-muted)" : isSelected ? "var(--color-purple)" : "var(--color-text)",
                                fontWeight: '600',
                                cursor: isOutOfStock ? 'not-allowed' : 'pointer',
                                transition: 'all 0.2s',
                                display: 'flex',
                                flexDirection: 'column',
                                alignItems: 'center',
                                gap: '4px',
                                minWidth: '90px',
                                opacity: isOutOfStock ? 0.6 : 1
                              }}
                            >
                              <span style={{ fontSize: '14px' }}>{v.name}</span>
                              <span style={{ fontSize: '12px', color: isSelected ? "var(--color-purple)" : "var(--color-info)", fontWeight: '700' }}>
                                ₱{displayPrice.toFixed(0)}
                              </span>
                              <span style={{ fontSize: '10px', color: isOutOfStock ? "var(--color-danger)" : "var(--color-success)", fontWeight: '600' }}>
                                {isOutOfStock ? 'Out of Stock' : `${stock} available`}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    ) : (
                      <input 
                        type="text" 
                        placeholder="Ex: Small, Medium, Large..."
                        value={uniformSize}
                        onChange={(e) => setUniformSize(e.target.value)}
                        style={{ padding: '12px', borderRadius: '10px', border: "1px solid var(--color-border)", outline: 'none' }}
                      />
                    )}
                  </div>
                  
                  <div className="inquiry-qty-wrapper">
                    <label className="inquiry-qty-label">Additional Notes</label>
                    <textarea 
                      placeholder="Any specific requests or measurements..."
                      value={uniformNotes}
                      onChange={(e) => setUniformNotes(e.target.value)}
                      style={{ padding: '12px', borderRadius: '10px', border: "1px solid var(--color-border)", minHeight: '80px', outline: 'none', resize: 'vertical' }}
                    />
                  </div>
                </div>
              ) : (
                <div className="inquiry-qty-wrapper">
                  <label className="inquiry-qty-label">Message / Specifications</label>
                  <textarea 
                    placeholder={selectedService.category === 'Binding'
                      ? 'Ex: I need softbound binding for my thesis, 120 pages...'
                      : selectedService.category === 'School Supplies'
                      ? 'Ex: I need 5 pieces of yellow pad and 2 folders...'
                      : selectedService.category === 'Printing'
                      ? 'Ex: I want to print 50 pages of my thesis, black and white...'
                      : 'Ex: Describe what you need, quantity, and any specifications...'}
                    value={inquiryMsg}
                    onChange={(e) => setInquiryMsg(e.target.value)}
                    style={{ 
                      width: '100%',
                      padding: '14px', 
                      borderRadius: '12px', 
                      border: "1px solid var(--color-border)",
                      background: "var(--color-surface-muted)",
                      minHeight: '120px',
                      fontSize: '0.95rem',
                      fontFamily: 'inherit',
                      color: "var(--color-text)",
                      outline: 'none',
                      resize: 'vertical',
                      transition: 'all 0.2s',
                      boxShadow: 'inset 0 2px 4px rgba(0,0,0,0.02)'
                    }}
                    onFocus={(e) => { e.target.style.borderColor = '#7c3aed'; e.target.style.boxShadow = '0 0 0 3px rgba(124, 58, 237, 0.1)'; }}
                    onBlur={(e) => { e.target.style.borderColor = '#cbd5e1'; e.target.style.boxShadow = 'inset 0 2px 4px rgba(0,0,0,0.02)'; }}
                    required
                  />
                </div>
              )}

              <button 
                type="submit" 
                className="inquiry-submit-btn" 
                style={{ background: 'linear-gradient(135deg, #7c3aed 0%, #5b21b6 100%)', boxShadow: '0 4px 12px rgba(124, 58, 237, 0.2)' }}
                disabled={submitting}
              >
                {submitting ? "Sending..." : "Send Service Inquiry"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* --- Fish Request Modal --- */}
      {isFishRequestOpen && fishRequestProduct && (
        <div className="modal-overlay" onClick={() => setIsFishRequestOpen(false)}>
          <div className="inquiry-modal" onClick={(e) => e.stopPropagation()}>
            <div className="inquiry-modal-header">
              <h2>Request Order (Pre-order)</h2>
              <button className="inquiry-modal-close" onClick={() => setIsFishRequestOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleFishRequestSubmit} className="inquiry-modal-body">
              <div className="inquiry-modal-info">
                <Info size={20} style={{ flexShrink: 0, marginTop: '2px' }} />
                <span>You are requesting: <strong>{fishRequestProduct.product_name}</strong></span>
              </div>
              
              <p className="inquiry-modal-desc">
                 There is currently no harvest scheduled. The admin will schedule your request and notify you when it&apos;s ready.
              </p>
              
              <div className="inquiry-qty-wrapper">
                <label className="inquiry-qty-label">Quantity (kg)</label>
                <div className="inquiry-qty-control">
                  <button type="button" className="inquiry-qty-btn" onClick={() => setFishRequestQty(q => Math.max(1, q - 1))}>
                    <Minus size={16} />
                  </button>
                  <span className="inquiry-qty-value">{fishRequestQty}</span>
                  <button type="button" className="inquiry-qty-btn" onClick={() => setFishRequestQty(q => q + 1)}>
                    <Plus size={16} />
                  </button>
                </div>
              </div>

              <div className="inquiry-total-section">
                 <span className="inquiry-total-label">Estimated Total</span>
                 <span className="inquiry-total-amount">₱{(fishRequestProduct.price * fishRequestQty).toLocaleString(undefined, {minimumFractionDigits: 2})}</span>
              </div>
              
              <button 
                type="submit" 
                className="inquiry-submit-btn"
                disabled={submitting}
              >
                {submitting ? "Submitting Request..." : "Submit Pre-order Request"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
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
  
  // --- Inquiry States ---
  const [isInquiryOpen, setIsInquiryOpen] = useState(false);
  const [selectedService, setSelectedService] = useState(null);
  const [inquiryMsg, setInquiryMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);

      // Fire-and-forget: auto-sync stock for harvest day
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
    if (role === "external") {
      setActiveType("Products");
      setFilter("Fresh Fish");
    } else if (role === "student") {
      setActiveType("Products");
      setFilter("Auxiliary Services");
    }
  }, []);

  useEffect(() => {
    if (cart.length > 0) {
      localStorage.setItem("pendingOrder", JSON.stringify(cart));
    } else {
      localStorage.removeItem("pendingOrder");
    }
    window.dispatchEvent(new Event("storage"));
  }, [cart]);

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
    // External customers only see Fresh Fish
    if (userRole === "external") {
      if (activeType !== "Products" || item.category !== "Fresh Fish") return false;
    }
    
    // Students only see Auxiliary Services in Products, and all items in Services
    if (userRole === "student") {
      if (activeType === "Products" && item.category !== "Auxiliary Services") return false;
    }
    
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
    const user = JSON.parse(userStr);
    setSubmitting(true);

    try {
      const { error } = await supabase.from("service_inquiries").insert([{
        user_id: user.user_id || user.id,
        service_id: selectedService.id,
        notes: inquiryMsg,
        status_type_id: 1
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

  // --- Render Fish Card Actions ---
  const renderFishActions = (item) => {
    const ann = getAnnouncementForProduct(item.product_id);
    const status = getHarvestStatus(ann);
    const stock = item.stock_quantity;

    if (status === "no_announcement") {
      if (stock > 0) {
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
      return (
        <div className="fish-no-harvest">
          <span className="fish-no-harvest-text">
            No harvest scheduled yet
          </span>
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
        <div className="header-left">
          <h1 className="catalog-title">Products and Services</h1>
          <p className="catalog-subtitle">
            Browse our fresh produce and auxiliary services.
          </p>
        </div>
        <div className="header-right">
          <div className="header-right-top">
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
            {userRole !== "external" && (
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
            )}
          </div>
          {userRole !== "external" && (
            <div className="cat-tabs">
              {["All", ...(activeType === "Products" ? ["Fresh Fish", "Auxiliary Services"] : ["Printing", "Binding", "School Supplies"])].map((cat) => (
                <button
                  key={cat}
                  className={`filter-tab ${filter === cat ? "active" : ""}`}
                  onClick={() => setFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      <section className="products-grid">
        {filteredItems.length > 0 ? (
          filteredItems.map((item) => {
            const isFish = activeType === "Products" && item.category === "Fresh Fish";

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
                        per {activeType === "Products" ? (item.category === "Fresh Fish" ? "kg" : "pc") : "unit"}
                      </span>
                    </div>
                  </div>

                  <p className="product-description" style={{ fontSize: '14px', margin: '12px 0' }}>
                    {item.description || (activeType === "Products" ? "Fresh produce from BISU." : "High-quality auxiliary service.")}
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
                      <div className="product-actions" style={{ marginTop: 'auto' }}>
                        <button 
                          className="add-to-cart-btn" 
                          style={{ width: '100%', background: '#6366f1' }}
                          onClick={() => {
                            setSelectedService(item);
                            setIsInquiryOpen(true);
                          }}
                        >
                          <Send size={16} /> Inquire Now
                        </button>
                      </div>
                    )
                  )}
                </div>
              </article>
            );
          })
        ) : (
          <div className="catalog-empty-state" style={{ gridColumn: '1/-1', textAlign: 'center', padding: '40px', color: '#64748b' }}>
            <Search size={48} style={{ opacity: 0.2, marginBottom: '16px' }} />
            <h3>No results found</h3>
            <p>Try refreshing the page or adjusting your filter.</p>
          </div>
        )}
      </section>
      </div>

      {/* --- Cart Panel --- */}
      <aside className={`catalog-cart-panel ${isMobileCartOpen ? 'mobile-open' : ''}`}>
        <div className="catalog-cart-header">
          <h2>Shopping Cart</h2>
          <button className="mobile-close-btn" onClick={() => setIsMobileCartOpen(false)}>
            <X size={20} />
          </button>
        </div>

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

      {/* Mobile Cart Bar */}
      {cart.length > 0 && !isMobileCartOpen && (
        <div className="catalog-mobile-cart-bar">
          <button className="catalog-mobile-cart-btn" onClick={() => setIsMobileCartOpen(true)}>
            <span>🛒 {cart.reduce((t, i) => t + i.qty, 0)} item{cart.length > 1 ? 's' : ''}</span>
            <span>₱{calculateTotal().toLocaleString()}</span>
          </button>
        </div>
      )}

      {/* Inquiry Modal */}
      {isInquiryOpen && selectedService && (
        <div className="modal-overlay" onClick={() => setIsInquiryOpen(false)}>
          <div className="inquiry-modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 style={{ fontSize: '1.2rem', fontWeight: '800' }}>Service Inquiry</h2>
              <button 
                style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '5px' }} 
                onClick={() => setIsInquiryOpen(false)}
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleInquirySubmit} style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '15px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: '12px', background: '#f5f3ff', borderRadius: '10px', fontSize: '0.9rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Info size={18} color="#6366f1" />
                  <span>You are inquiring about: <strong>{selectedService.name}</strong></span>
                </div>
              </div>
              
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: '700', color: '#475569' }}>Message / Specifications</label>
                <textarea 
                  placeholder="Ex: I want to print 50 pages of my thesis, black and white..."
                  value={inquiryMsg}
                  onChange={(e) => setInquiryMsg(e.target.value)}
                  style={{ 
                    padding: '12px', 
                    borderRadius: '10px', 
                    border: '1px solid #e2e8f0', 
                    minHeight: '120px',
                    fontSize: '0.9rem',
                    fontFamily: 'inherit',
                    outline: 'none',
                    transition: 'border-color 0.2s'
                  }}
                  required
                />
              </div>

              <button 
                type="submit" 
                className="add-to-cart-btn" 
                style={{ width: '100%', padding: '14px', background: '#6366f1', color: 'white', fontWeight: '700' }}
                disabled={submitting}
              >
                {submitting ? "Sending..." : "Send Inquiry"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useRouter } from "next/navigation";
import { Search, Plus, Minus, X, ShoppingCart } from "lucide-react";
import "./catalog.styles.css";
import Navbar from "@/components/navbar";
import Sidebar from "@/components/sidebar"; 

export default function Catalog() {
  const router = useRouter();
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filter, setFilter] = useState("All");
  const [quantities, setQuantities] = useState({});
  const [cart, setCart] = useState([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  // 1. Load products from Supabase
  useEffect(() => {
    async function fetchCatalog() {
      setLoading(true);
      const { data, error } = await supabase.from("products").select("*");
      if (!error) {
        setProducts(data);
      } else {
        console.error("Error fetching catalog:", error.message);
      }
      setLoading(false);
    }
    fetchCatalog();
  }, []);

  // 2. KUKUNIN ANG CART ITEMS MULA SA LOCAL STORAGE PAG-LOAD NG PAGE
  useEffect(() => {
    const savedCart = localStorage.getItem("pendingOrder");
    if (savedCart) {
      try {
        setCart(JSON.parse(savedCart));
      } catch (e) {
        console.error("Error parsing cart from localStorage", e);
      }
    }
  }, []);

  // 3. I-SAVE ANG CART SA LOCAL STORAGE TUWING NAGBABAGO ITO
  useEffect(() => {
    if (cart.length > 0) {
      localStorage.setItem("pendingOrder", JSON.stringify(cart));
    } else {
      localStorage.removeItem("pendingOrder");
    }
  }, [cart]);

  const filteredProducts = products.filter((product) => {
    const matchesCategory = filter === "All" || product.category === filter;
    const matchesSearch = product.product_name
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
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
      const existingItem = prevCart.find(
        (item) => item.product_id === product.product_id
      );
      if (existingItem) {
        return prevCart.map((item) =>
          item.product_id === product.product_id
            ? { ...item, qty: item.qty + qty }
            : item
        );
      }
      return [...prevCart, { ...product, qty }];
    });
    setQuantities((prev) => ({ ...prev, [product.product_id]: 1 }));
  }

  const handleProceedToCheckout = () => {
    if (cart.length === 0) return;

    const token = localStorage.getItem("token");

    if (!token) {
      localStorage.setItem("pendingOrder", JSON.stringify(cart));
      alert("Please login or create an account to proceed with your order.");
      router.push("/signin");
    } else {
      localStorage.setItem("pendingOrder", JSON.stringify(cart));
      router.push("/checkout");
    }
  };

  const calculateTotal = () =>
    cart.reduce((total, item) => total + item.price * item.qty, 0);
  const totalItemsCount = cart.reduce((total, item) => total + item.qty, 0);

  if (loading) return <div className="loading-state">Loading Catalog...</div>;

  return (
    <div className="catalog-wrapper">
      <Navbar
        cartCount={totalItemsCount}
        onCartClick={() => setIsCartOpen(true)}
      />

      <main className="catalog-container">
        <header className="catalog-header">
          <div className="header-left">
            <h1 className="catalog-title">Product & Services Catalog</h1>
            <p className="catalog-subtitle">
              Browse our fresh produce and auxiliary services.
            </p>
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
              {["All", "Fish", "Auxiliary"].map((cat) => (
                <button
                  key={cat}
                  className={`filter-tab ${filter === cat ? "active" : ""}`}
                  onClick={() => setFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </header>

        <section className="products-grid">
          {filteredProducts.map((product) => (
            <article key={product.product_id} className="product-card">
              <div className="product-image-wrapper">
                <img
                  src={product.image_url || "/image/placeholder.png"}
                  alt={product.product_name}
                  className="product-image"
                />
                <span
                  className={`product-badge ${product.category?.toLowerCase()}`}
                >
                  {product.category}
                </span>
                {product.harvest_date && (
                  <div className="harvest-tag">
                    Harvest: {product.harvest_date}
                  </div>
                )}
              </div>

              <div className="product-info">
                <div className="info-top">
                  <h2 className="product-name">{product.product_name}</h2>
                  <div className="price-tag">
                    <span className="price-amount">₱{product.price}</span>
                    <span className="price-unit">
                      per {product.category === "Fish" ? "kg" : "pc"}
                    </span>
                  </div>
                </div>

                <p className="product-description">
                  {product.description || "Fresh produce from BISU."}
                </p>
                <p className="stock-info">
                  Stock: <span>{product.stock_quantity}</span>
                </p>

                <div className="product-actions">
                  <div className="quantity-control">
                    <button
                      onClick={() => updateQuantity(product.product_id, -1)}
                    >
                      <Minus size={14} />
                    </button>
                    <span>{quantities[product.product_id] || 1}</span>
                    <button
                      onClick={() => updateQuantity(product.product_id, 1)}
                    >
                      <Plus size={14} />
                    </button>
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

      <Sidebar
        isOpen={isCartOpen}
        onClose={() => setIsCartOpen(false)}
        cart={cart}
      />
    </div>
  );
}

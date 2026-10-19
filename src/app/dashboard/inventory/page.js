"use client";
import { appFetch } from "@/lib/clientAuth";
import { useCallback, useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import {
  Search,
  Plus,
  X,
  Trash2,
  Edit,
  CheckCircle,
  AlertCircle,
  Upload,
  Calendar,
  Package,
  Megaphone,
  TrendingUp
} from "lucide-react";
import { uploadToCloudinary } from "@/lib/cloudinary";
import "./inventory.styles.css";
import NiceModal from "@/components/ui/nice-modal";

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showPriceCompare, setShowPriceCompare] = useState(false);
  const [lastYearPrices, setLastYearPrices] = useState({});
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({
    product_name: "",
    stock_quantity: 0,
    cost_price: 0,
    price: 0,
    product_category_id: "",
    unit: "",
    description: "",
    harvest_date: "",
    expiration_date: "",
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const addFileInputRef = useRef(null);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editImageFile, setEditImageFile] = useState(null);
  const [editImagePreview, setEditImagePreview] = useState(null);
  const [isEditDragging, setIsEditDragging] = useState(false);
  const editFileInputRef = useRef(null);
  const [stockProduct, setStockProduct] = useState(null);
  const [stockQuantity, setStockQuantity] = useState("");
  const [adjustingStock, setAdjustingStock] = useState(false);

  const [toast, setToast] = useState(null);
  const [categories, setCategories] = useState([]);

  // Modal State
  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    title: "",
    message: "",
    type: "info",
    onConfirm: null,
    onCancel: null
  });

  const closeModal = () => setModalConfig(prev => ({ ...prev, isOpen: false }));
  const openConfirmModal = (title, message, onConfirm) => {
    setModalConfig({
      isOpen: true,
      title,
      message,
      type: "warning",
      onConfirm,
      onCancel: () => { }
    });
  };

  const showToast = useCallback((message, type = "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  }, []);

  async function fetchCategories() {
    const { data } = await supabase.from("product_category").select("*").order("product_category_id");
    if (data) setCategories(data);
  }

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select("*, product_category(category_name)")
      .eq("is_deleted", false)
      .order("product_id", { ascending: false });

    const { data: salesData, error: salesErr } = await supabase
      .from("orders_details")
      .select(`
        product_id, 
        quantity, 
        sub_total,
        orders!inner(is_deleted, status_type_id)
      `)
      .eq("orders.is_deleted", false)
      .neq("orders.status_type_id", 3) // Exclude rejected
      .neq("orders.status_type_id", 9); // Exclude cancelled

    if (error) {
      showToast("Failed to load products: " + error.message, "error");
    } else {
      const salesMap = {};
      if (!salesErr && salesData) {
        salesData.forEach(sale => {
          if (!salesMap[sale.product_id]) salesMap[sale.product_id] = { qty: 0, rev: 0 };
          salesMap[sale.product_id].qty += sale.quantity || 0;
          salesMap[sale.product_id].rev += sale.sub_total || 0;
        });
      }

      const mapped = (data || []).map(p => {
        const saleStats = salesMap[p.product_id] || { qty: 0, rev: 0 };
        let catName = p.product_category?.category_name || "Uncategorized";
        if (catName === "Fresh Fish") catName = "Fish Product";

        return {
          ...p,
          category: catName,
          sold_qty: saleStats.qty,
          revenue: saleStats.rev,
          net_profit: saleStats.rev - (saleStats.qty * (p.cost_price || 0))
        };
      });
      setProducts(mapped);
    }
    setLoading(false);
  }, [showToast]);

  const handleAddStock = async (e) => {
    e.preventDefault();
    const quantity = Number(stockQuantity);
    if (!stockProduct || !Number.isSafeInteger(quantity) || quantity <= 0) {
      showToast("Enter a positive whole-number quantity.");
      return;
    }

    setAdjustingStock(true);
    try {
      const response = await appFetch("/api/products/stock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ product_id: stockProduct.product_id, quantity }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to add stock.");

      showToast(`Added ${result.added_quantity} ${stockProduct.unit || "units"}. New stock: ${result.current_stock}.`, "success");
      setStockProduct(null);
      setStockQuantity("");
      await fetchProducts();
    } catch (error) {
      showToast(error.message || "Unable to add stock.");
    } finally {
      setAdjustingStock(false);
    }
  };

  // Fetch historical prices from last year's orders
  async function fetchLastYearPrices() {
    try {
      const now = new Date();
      const lastYearStart = `${now.getFullYear() - 1}-01-01`;
      const lastYearEnd = `${now.getFullYear() - 1}-12-31`;

      const { data, error } = await supabase
        .from("orders_details")
        .select(`
          product_id,
          unit_price,
          orders!inner(order_date, is_deleted, status_type_id)
        `)
        .eq("orders.is_deleted", false)
        .gte("orders.order_date", lastYearStart)
        .lte("orders.order_date", lastYearEnd);

      if (!error && data) {
        const priceMap = {};
        data.forEach(d => {
          if (!priceMap[d.product_id]) priceMap[d.product_id] = [];
          priceMap[d.product_id].push(d.unit_price);
        });
        // Average the prices per product
        const avgMap = {};
        for (const [pid, prices] of Object.entries(priceMap)) {
          avgMap[pid] = prices.reduce((a, b) => a + b, 0) / prices.length;
        }
        setLastYearPrices(avgMap);
      }
    } catch (e) {
      console.error("Error fetching last year prices", e);
    }
  }

  useEffect(() => {
    fetchProducts();
    fetchCategories();
    fetchLastYearPrices();
  }, [fetchProducts]);

  // --- CLOUDINARY UPLOAD ---
  // Replaced with shared helper from @/lib/cloudinary

  const handleAddProduct = async (e) => {
    e.preventDefault();
    setUploading(true);
    try {
      let image_url = null;

      if (imageFile) {
        // Do not create a product that appears successful when its selected image failed to upload.
        image_url = await uploadToCloudinary(imageFile);
      }

      const { data: insertedProduct, error } = await supabase
        .from("products")
        .insert([
          {
            product_name: newProduct.product_name,
            stock_quantity: parseInt(newProduct.stock_quantity),
            cost_price: parseFloat(newProduct.cost_price),
            price: parseFloat(newProduct.price),
            category_id: newProduct.product_category_id ? parseInt(newProduct.product_category_id) : null,
            unit: newProduct.unit,
            description: newProduct.description,
            harvest_date: newProduct.harvest_date || null,
            expiration_date: newProduct.expiration_date || null,
            image_url,
          },
        ])
        .select()
        .single();

      if (error) throw error;

      // ... (rest of your logging logic)
      setIsModalOpen(false);
      setImageFile(null);
      setImagePreview(null);
      fetchProducts();
      showToast("Product added successfully!", "success");
    } catch (err) {
      showToast("Error adding product: " + err.message, "error");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id, name, imageUrl) => {
    openConfirmModal(
      "Move to Trash",
      `Are you sure you want to move "${name}" to the trash? You can restore it later from the Trash & Archive section.`,
      async () => {
        try {
          // Soft delete: update is_deleted flag
          const { error } = await supabase
            .from("products")
            .update({
              is_deleted: true,
              deleted_at: new Date().toISOString()
            })
            .eq("product_id", id);

          if (error) throw error;

          // Remove from local state
          setProducts(products.filter((p) => p.product_id !== id));
          showToast(`"${name}" moved to trash.`, "success");
        } catch (err) {
          showToast("Error moving to trash: " + err.message, "error");
        }
      }
    );
  };

  const openEditModal = (product) => {
    setEditingProduct({
      ...product,
      product_category_id: product.category_id || "",
      unit: product.unit || "",
      description: product.description || "",
      harvest_date: product.harvest_date || "",
      expiration_date: product.expiration_date || "",
    });
    setEditImagePreview(product.image_url);
    setEditImageFile(null);
    setIsEditModalOpen(true);
  };

  const handleUpdateProduct = async (e) => {
    e.preventDefault();
    setUploading(true);
    try {
      let image_url = editingProduct.image_url;

      if (editImageFile) {
        try {
          image_url = await uploadToCloudinary(editImageFile);
        } catch (uploadErr) {
          showToast("Image upload skipped: " + uploadErr.message, "error");
          // Keep the existing image and continue saving other changes
        }
      }

      const { error } = await supabase
        .from("products")
        .update({
          product_name: editingProduct.product_name,
          stock_quantity: parseInt(editingProduct.stock_quantity),
          cost_price: parseFloat(editingProduct.cost_price || 0),
          price: parseFloat(editingProduct.price),
          category_id: editingProduct.product_category_id ? parseInt(editingProduct.product_category_id) : null,
          unit: editingProduct.unit,
          description: editingProduct.description,
          harvest_date: editingProduct.harvest_date || null,
          expiration_date: editingProduct.expiration_date || null,
          image_url,
          updated_at: new Date().toISOString(),
        })
        .eq("product_id", editingProduct.product_id);

      if (error) throw error;

      setIsEditModalOpen(false);
      fetchProducts();
      showToast("Product updated successfully!", "success");
    } catch (err) {
      showToast("Update error: " + err.message, "error");
    } finally {
      setUploading(false);
    }
  };

  const handlePromoteExpiring = async (item) => {
    try {
      const msg = `PROMO ALERT! ${item.product_name} is nearing its expiration date. Grab yours now while supplies last!`;
      const { error } = await supabase.from("announcements").insert([{
        product_id: item.product_id,
        title: `${item.product_name} - Expiration Promo!`,
        message: msg,
        target_audience: "all",
      }]);
      if (error) throw error;
      showToast("Promotion created successfully! Check Announcements.", "success");
    } catch (e) {
      showToast("Promotion error: " + e.message, "error");
    }
  };

  const processImageFile = (file, isEdit = false) => {
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast("Image must be smaller than 5MB.", "error");
      return;
    }
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file.", "error");
      return;
    }
    const preview = URL.createObjectURL(file);
    if (isEdit) {
      setEditImageFile(file);
      setEditImagePreview(preview);
    } else {
      setImageFile(file);
      setImagePreview(preview);
    }
  };

  const handleImageChange = (e, isEdit = false) => {
    processImageFile(e.target.files[0], isEdit);
  };

  const handleDrop = (e, isEdit = false) => {
    e.preventDefault();
    if (isEdit) setIsEditDragging(false);
    else setIsDragging(false);
    processImageFile(e.dataTransfer.files[0], isEdit);
  };

  const handleDragOver = (e, isEdit = false) => {
    e.preventDefault();
    if (isEdit) setIsEditDragging(true);
    else setIsDragging(true);
  };

  const handleDragLeave = (isEdit = false) => {
    if (isEdit) setIsEditDragging(false);
    else setIsDragging(false);
  };

  // Stock counts for summary cards
  const totalProducts = products.length;
  const inStockCount = products.filter(p => p.stock_quantity > 10).length;
  const lowStockCount = products.filter(p => p.stock_quantity > 0 && p.stock_quantity <= 10).length;
  const outOfStockCount = products.filter(p => p.stock_quantity <= 0).length;

  const STOCK_FILTER_OPTIONS = [
    { value: "all", label: "All Products" },
    { value: "instock", label: "In Stock" },
    { value: "low", label: "Low Stock" },
    { value: "out", label: "Out of Stock" },
  ];

  const stockFilterCounts = {
    all: totalProducts,
    instock: inStockCount,
    low: lowStockCount,
    out: outOfStockCount,
  };

  const filteredProducts = products.filter((item) => {
    const matchSearch = item.product_name.toLowerCase().includes(searchTerm.toLowerCase());

    let matchStock = true;
    if (stockFilter === "instock") matchStock = item.stock_quantity > 10;
    else if (stockFilter === "low") matchStock = item.stock_quantity > 0 && item.stock_quantity <= 10;
    else if (stockFilter === "out") matchStock = item.stock_quantity <= 0;

    let matchCategory = true;
    if (categoryFilter === "fish") matchCategory = item.category === "Fish Product";
    else if (categoryFilter === "auxiliary") matchCategory = item.category !== "Fish Product";

    return matchSearch && matchStock && matchCategory;
  });

  return (
    <div className="inventory-section">
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === "success" ? (
            <CheckCircle size={16} />
          ) : (
            <AlertCircle size={16} />
          )}
          <span>{toast.message}</span>
          <button className="toast-close" onClick={() => setToast(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Summary Cards */}
      <div className="inv-summary-cards">
        {[
          { label: "Total Products", val: totalProducts, color: "var(--color-info)" },
          { label: "In Stock", val: inStockCount, color: "var(--color-success)" },
          { label: "Low Stock", val: lowStockCount, color: "var(--color-warning)" },
          { label: "Out of Stock", val: outOfStockCount, color: "var(--color-danger)" },
        ].map((card, i) => (
          <div key={i} className="inv-summary-card">
            <span className="inv-summary-val" style={{ color: card.color }}>{card.val}</span>
            <span className="inv-summary-label">{card.label}</span>
          </div>
        ))}
      </div>

      <div className="table-card">
        <div className="table-header-container">
          <div className="inv-header-left">
            <h2 className="inv-title">Product Inventory</h2>
            <span className="inv-count">{filteredProducts.length} product{filteredProducts.length !== 1 ? 's' : ''}</span>
          </div>
          <div className="header-controls">
            <div className="search-wrapper">
              <Search size={18} className="search-icon" />
              <input
                type="text"
                placeholder="Search by product name..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button
              className="add-product-btn"
              onClick={() => setIsModalOpen(true)}
            >
              <Plus size={18} /> Add Product
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="inv-filter-row" style={{ display: 'flex', gap: '15px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
          <div className="inv-filter-pills" style={{ margin: 0 }}>
            {STOCK_FILTER_OPTIONS.map(opt => (
              <button
                key={opt.value}
                className={`inv-filter-pill ${stockFilter === opt.value ? "inv-pill-active" : ""}`}
                onClick={() => setStockFilter(opt.value)}
              >
                {opt.label}
                {stockFilterCounts[opt.value] > 0 && (
                  <span className="inv-pill-count">{stockFilterCounts[opt.value]}</span>
                )}
              </button>
            ))}
          </div>
          <div style={{ width: '1px', height: '24px', background: "var(--color-surface-muted)" }} />
          <div className="inv-filter-pills" style={{ margin: 0 }}>
            <button className={`inv-filter-pill ${categoryFilter === "all" ? "inv-pill-active" : ""}`} onClick={() => setCategoryFilter("all")}>All Categories</button>
            <button className={`inv-filter-pill ${categoryFilter === "fish" ? "inv-pill-active" : ""}`} onClick={() => setCategoryFilter("fish")}>Fish Product</button>
            <button className={`inv-filter-pill ${categoryFilter === "auxiliary" ? "inv-pill-active" : ""}`} onClick={() => setCategoryFilter("auxiliary")}>Auxiliary Services</button>
          </div>
          <div style={{ width: '1px', height: '24px', background: "var(--color-surface-muted)" }} />
          <div className="inv-filter-pills" style={{ margin: 0 }}>
            <button
              className={`inv-filter-pill ${showPriceCompare ? "inv-pill-active" : ""}`}
              onClick={() => setShowPriceCompare(!showPriceCompare)}
              style={showPriceCompare ? { background: "var(--color-warning-surface)", color: "var(--color-warning)", borderColor: '#fcd34d', display: 'flex', alignItems: 'center', gap: '6px' } : { display: 'flex', alignItems: 'center', gap: '6px' }}
            >
              <TrendingUp size={16} /> Price Changes
            </button>
          </div>
        </div>

        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>PRODUCT ID</th>
                <th>IMAGE</th>
                <th>NAME</th>
                <th>STOCK</th>
                <th>UNIT</th>
                <th>EXPIRY</th>
                <th>COST</th>
                <th>PRICE</th>
                {showPriceCompare && <th>LAST YEAR</th>}
                {showPriceCompare && <th>CHANGE</th>}
                <th>SOLD</th>
                <th>REVENUE</th>
                <th>NET PROFIT</th>
                <th>ACTION</th>
              </tr>
            </thead>
            {loading ? (
              <tbody>
                {[...Array(5)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(10)].map((_, j) => (
                      <td key={j}>
                        <div className="skeleton-cell" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ) : (
              <tbody>
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="empty-state">
                      {searchTerm
                        ? `No products found for "${searchTerm}"`
                        : "No products yet. Click Add Product to get started!"}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((item) => (
                    <tr key={item.product_id}>
                      <td data-label="Product ID">#PROD-{item.product_id}</td>
                      <td data-label="Image">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.product_name}
                            className="product-thumb"
                            onError={(e) => {
                              e.target.onerror = null;
                              e.target.style.display = "none";
                              e.target.parentElement.innerHTML = '<div class="product-thumb-icon"><svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 9.4 7.55 4.24"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" x2="12" y1="22" y2="12"/></svg></div>';
                            }}
                          />
                        ) : (
                          <div className="product-thumb-icon">
                            <Package size={22} />
                          </div>
                        )}
                      </td>
                      <td data-label="Name" className="font-semibold">
                        {item.product_name}
                      </td>
                      <td data-label="Stock">
                        <div className="stock-cell">
                          <span className="stock-val">
                            {item.stock_quantity}
                          </span>
                          {item.stock_quantity <= 10 &&
                            item.stock_quantity > 0 && (
                              <span className="status-badge status-low">
                                Low
                              </span>
                            )}
                          {item.stock_quantity <= 0 && (
                            <span className="status-badge status-out">Out</span>
                          )}
                        </div>
                      </td>
                      <td data-label="Unit">
                        <span className="font-medium text-gray-700" style={{ textTransform: 'uppercase' }}>
                          {item.unit || '—'}
                        </span>
                      </td>
                      <td data-label="Expiry">
                        {(() => {
                          if (!item.expiration_date) return <span className="text-gray-400">—</span>;
                          const today = new Date();
                          today.setHours(0, 0, 0, 0);
                          const exp = new Date(item.expiration_date);
                          exp.setHours(0, 0, 0, 0);
                          const daysLeft = Math.round((exp - today) / (1000 * 60 * 60 * 24));
                          if (daysLeft < 0) return <span className="status-badge status-out">Expired</span>;
                          if (daysLeft <= 7) return <span className="status-badge status-low">Expiring in {daysLeft}d</span>;
                          return <span className="font-semibold text-gray-700">{new Date(item.expiration_date).toLocaleDateString()}</span>;
                        })()}
                      </td>
                      <td data-label="Cost">
                        <span className="text-gray-500">
                          ₱{parseFloat(item.cost_price || 0).toFixed(2)}
                        </span>
                      </td>
                      <td data-label="Price">
                        <span className="price-badge">
                          ₱{parseFloat(item.price).toFixed(2)}
                        </span>
                      </td>
                      {showPriceCompare && (
                        <td data-label="Last Year">
                          {lastYearPrices[item.product_id] ? (
                            <span style={{ color: "var(--color-text-muted)", fontSize: '13px' }}>
                              ₱{parseFloat(lastYearPrices[item.product_id]).toFixed(2)}
                            </span>
                          ) : (
                            <span style={{ color: "var(--color-text-muted)", fontSize: '12px' }}>No data</span>
                          )}
                        </td>
                      )}
                      {showPriceCompare && (
                        <td data-label="Change">
                          {(() => {
                            const lastPrice = lastYearPrices[item.product_id];
                            if (!lastPrice) return <span style={{ color: "var(--color-text-muted)", fontSize: '12px' }}>—</span>;
                            const diff = parseFloat(item.price) - lastPrice;
                            const pct = ((diff / lastPrice) * 100).toFixed(1);
                            if (diff > 0) return <span style={{ color: "var(--color-success)", fontWeight: 700, fontSize: '13px' }}>↑ +₱{diff.toFixed(2)} ({pct}%)</span>;
                            if (diff < 0) return <span style={{ color: "var(--color-danger)", fontWeight: 700, fontSize: '13px' }}>↓ ₱{diff.toFixed(2)} ({pct}%)</span>;
                            return <span style={{ color: "var(--color-text-muted)", fontSize: '13px' }}>No change</span>;
                          })()}
                        </td>
                      )}
                      <td data-label="Sold" className="font-medium text-gray-700">
                        {item.sold_qty}
                      </td>
                      <td data-label="Revenue" className="font-semibold text-green-600">
                        ₱{item.revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td data-label="Net Profit" className={`font-bold ${item.net_profit > 0 ? "text-green-700" : item.net_profit < 0 ? "text-red-500" : "text-gray-500"}`}>
                        {item.net_profit > 0 ? '+' : ''}₱{item.net_profit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td data-label="Action" className="action-cell">
                        <button
                          className="edit-icon-btn"
                          title="Add stock"
                          aria-label={`Add stock to ${item.product_name}`}
                          onClick={() => {
                            setStockProduct(item);
                            setStockQuantity("");
                          }}
                        >
                          <Package size={17} />
                        </button>
                        {item.expiration_date && (() => {
                          const daysLeft = Math.round((new Date(item.expiration_date).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) / (1000 * 60 * 60 * 24));
                          return (daysLeft <= 7 && daysLeft >= 0);
                        })() && (
                            <button
                              className="edit-icon-btn"
                              style={{ color: "var(--color-warning)", background: "var(--color-warning-surface)", borderColor: '#fef3c7', padding: '6px 8px' }}
                              title="Promote Item"
                              onClick={() => handlePromoteExpiring(item)}
                            >
                              <Megaphone size={16} style={{ strokeWidth: 2.5 }} />
                            </button>
                          )}
                        <button
                          className="edit-icon-btn"
                          onClick={() => openEditModal(item)}
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          className="delete-icon-btn"
                          onClick={() =>
                            handleDelete(
                              item.product_id,
                              item.product_name,
                              item.image_url
                            )
                          }
                        >
                          <Trash2 size={18} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            )}
          </table>
        </div>
      </div>

      {stockProduct && (
        <div className="modal-overlay" onClick={() => !adjustingStock && setStockProduct(null)}>
          <form className="modal-content" onSubmit={handleAddStock} onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <Package size={18} className="modal-title-icon" />
                <div>
                  <h3>Add Stock</h3>
                  <p className="modal-subtitle">{stockProduct.product_name}</p>
                </div>
              </div>
              <button type="button" className="modal-close-btn" onClick={() => setStockProduct(null)} disabled={adjustingStock} aria-label="Close">
                <X size={16} />
              </button>
            </div>
            <div className="modal-body" style={{ padding: "20px 24px", display: "flex", flexDirection: "column", gap: "16px" }}>
              <div className="modal-note">
                <span className="modal-note-text">Current stock: <strong>{stockProduct.stock_quantity} {stockProduct.unit || "units"}</strong></span>
              </div>
              <div className="form-group">
                <label htmlFor="inventory-add-stock">Quantity to add</label>
                <input
                  id="inventory-add-stock"
                  type="number"
                  min="1"
                  step="1"
                  required
                  autoFocus
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                  disabled={adjustingStock}
                />
              </div>
              <div className="modal-footer">
                <button type="button" className="btn-cancel" onClick={() => setStockProduct(null)} disabled={adjustingStock}>Cancel</button>
                <button type="submit" className="btn-save update-btn" disabled={adjustingStock || !stockQuantity}>
                  <Plus size={16} /> {adjustingStock ? "Adding..." : "Add Stock"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* ── ADD MODAL ── */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content modal-lg">
            <div className="modal-header">
              <div className="modal-title-group">
                <Plus size={18} className="modal-title-icon" />
                <div>
                  <h3>Add New Product</h3>
                  <p className="modal-subtitle">
                    Add a new product to your inventory catalog
                  </p>
                </div>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setIsModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleAddProduct} className="modal-form">
              <div className="form-row">
                <div className="form-group">
                  <label>
                    Product Name <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., School id, Bangus"
                    value={newProduct.product_name}
                    onChange={(e) =>
                      setNewProduct({
                        ...newProduct,
                        product_name: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>
                    Category <span className="required">*</span>
                  </label>
                  <select
                    value={newProduct.product_category_id}
                    onChange={(e) =>
                      setNewProduct({ ...newProduct, product_category_id: e.target.value })
                    }
                    className="modal-select"
                  >
                    <option value="">Select Category</option>
                    {categories.map(cat => (
                      <option key={cat.product_category_id} value={cat.product_category_id}>
                        {cat.category_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group grid-2">
                  <div>
                    <label>
                      Cost Price (₱) <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      min="0"
                      value={newProduct.cost_price}
                      onChange={(e) =>
                        setNewProduct({ ...newProduct, cost_price: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label>
                      Selling Price (₱) <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      min="0"
                      value={newProduct.price}
                      onChange={(e) =>
                        setNewProduct({ ...newProduct, price: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label>
                    Unit <span className="required">*</span>
                  </label>
                  <select
                    required
                    value={newProduct.unit}
                    onChange={(e) =>
                      setNewProduct({ ...newProduct, unit: e.target.value })
                    }
                    className="modal-select"
                  >
                    <option value="">Select Unit</option>
                    <option value="kg">kg (Kilogram)</option>
                    <option value="pcs">pcs (Pieces)</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>
                    Stock Quantity <span className="required">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={newProduct.stock_quantity}
                    onChange={(e) =>
                      setNewProduct({
                        ...newProduct,
                        stock_quantity: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Expiration Date</label>
                  <input
                    type="date"
                    value={newProduct.expiration_date || ""}
                    onChange={(e) =>
                      setNewProduct({
                        ...newProduct,
                        expiration_date: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label>
                  Description <span className="required">*</span>
                </label>
                <textarea
                  required
                  placeholder="Provide a detailed description of the product..."
                  value={newProduct.description}
                  onChange={(e) =>
                    setNewProduct({
                      ...newProduct,
                      description: e.target.value,
                    })
                  }
                  className="form-textarea"
                  rows={3}
                />
              </div>

              <div className="form-group">
                <label>Product Image (Optional)</label>
                <div
                  className={`dropzone${isDragging ? " dropzone-active" : ""}`}
                  onDrop={(e) => handleDrop(e, false)}
                  onDragOver={(e) => handleDragOver(e, false)}
                  onDragLeave={() => handleDragLeave(false)}
                  onClick={() => addFileInputRef.current?.click()}
                >
                  {imagePreview ? (
                    <div className="dropzone-preview">
                      <img
                        src={imagePreview}
                        alt="Preview"
                        className="dropzone-img"
                      />
                      <button
                        type="button"
                        className="dropzone-remove"
                        onClick={(e) => {
                          e.stopPropagation();
                          setImageFile(null);
                          setImagePreview(null);
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="dropzone-placeholder">
                      <Upload size={28} className="dropzone-icon" />
                      <p className="dropzone-text">
                        Click to upload or drag and drop
                      </p>
                      <p className="dropzone-hint">
                        PNG, JPG or WEBP (MAX. 5MB)
                      </p>
                    </div>
                  )}
                </div>
                <input
                  ref={addFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageChange(e, false)}
                  style={{ display: "none" }}
                />
              </div>

              <div className="form-group">
                <label>Harvest Date (Optional)</label>
                <div className="date-input-wrapper">
                  <input
                    type="date"
                    value={newProduct.harvest_date}
                    onChange={(e) =>
                      setNewProduct({
                        ...newProduct,
                        harvest_date: e.target.value,
                      })
                    }
                    className="date-input"
                  />
                  <Calendar size={16} className="date-icon" />
                </div>
              </div>

              <div className="modal-note">
                <span className="modal-note-text">
                  <strong>Note:</strong> Fields marked with{" "}
                  <span className="required">*</span> are required. The product
                  will be immediately visible to customers once added.
                </span>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setIsModalOpen(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-save" disabled={uploading}>
                  <Plus size={16} />
                  {uploading ? "Saving..." : "Add Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT MODAL ── */}
      {isEditModalOpen && editingProduct && (
        <div className="modal-overlay">
          <div className="modal-content modal-lg">
            <div className="modal-header">
              <div className="modal-title-group">
                <Edit size={18} className="modal-title-icon" />
                <div>
                  <h3>Edit Product</h3>
                  <p className="modal-subtitle">
                    {editingProduct.product_name}
                  </p>
                </div>
              </div>
              <button
                className="modal-close-btn"
                onClick={() => setIsEditModalOpen(false)}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleUpdateProduct} className="modal-form">
              <div className="form-row">
                <div className="form-group">
                  <label>
                    Product Name <span className="required">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProduct.product_name}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        product_name: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>
                    Category <span className="required">*</span>
                  </label>
                  <select
                    value={editingProduct.product_category_id || ""}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        product_category_id: e.target.value,
                      })
                    }
                    className="modal-select"
                  >
                    <option value="">Select Category</option>
                    {categories.map(cat => (
                      <option key={cat.product_category_id} value={cat.product_category_id}>
                        {cat.category_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group grid-2">
                  <div>
                    <label>
                      Cost Price (₱) <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      min="0"
                      value={editingProduct.cost_price}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, cost_price: e.target.value })
                      }
                    />
                  </div>
                  <div>
                    <label>
                      Selling Price (₱) <span className="required">*</span>
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      min="0"
                      value={editingProduct.price}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, price: e.target.value })
                      }
                    />
                  </div>
                </div>

                <div className="form-group">
                  <label>Unit</label>
                  <select
                    value={editingProduct.unit}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        unit: e.target.value,
                      })
                    }
                    className="modal-select"
                  >
                    <option value="">Select Unit</option>
                    <option value="kg">kg (Kilogram)</option>
                    <option value="pcs">pcs (Pieces)</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>
                    Stock Quantity <span className="required">*</span>
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={editingProduct.stock_quantity}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        stock_quantity: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Status</label>
                  <select
                    value={editingProduct.status}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        status: e.target.value,
                      })
                    }
                    className="modal-select"
                  >
                    <option value="Active">Active</option>
                    <option value="Inactive">Inactive</option>
                    <option value="Out of Stock">Out of Stock</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Expiration Date</label>
                  <input
                    type="date"
                    value={editingProduct.expiration_date || ""}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        expiration_date: e.target.value,
                      })
                    }
                  />
                </div>
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea
                  placeholder="Provide a detailed description of the product..."
                  value={editingProduct.description}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      description: e.target.value,
                    })
                  }
                  className="form-textarea"
                  rows={3}
                />
              </div>

              <div className="form-group">
                <label>Product Image (Optional)</label>
                <div
                  className={`dropzone${isEditDragging ? " dropzone-active" : ""
                    }`}
                  onDrop={(e) => handleDrop(e, true)}
                  onDragOver={(e) => handleDragOver(e, true)}
                  onDragLeave={() => handleDragLeave(true)}
                  onClick={() => editFileInputRef.current?.click()}
                >
                  {editImagePreview ? (
                    <div className="dropzone-preview">
                      <img
                        src={editImagePreview}
                        alt="Preview"
                        className="dropzone-img"
                      />
                      <button
                        type="button"
                        className="dropzone-remove"
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditImageFile(null);
                          setEditImagePreview(null);
                        }}
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="dropzone-placeholder">
                      <Upload size={28} className="dropzone-icon" />
                      <p className="dropzone-text">
                        Click to upload or drag and drop
                      </p>
                      <p className="dropzone-hint">
                        PNG, JPG or WEBP (MAX. 5MB)
                      </p>
                    </div>
                  )}
                </div>
                <input
                  ref={editFileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageChange(e, true)}
                  style={{ display: "none" }}
                />
              </div>

              <div className="form-group">
                <label>Harvest Date (Optional)</label>
                <div className="date-input-wrapper">
                  <input
                    type="date"
                    value={editingProduct.harvest_date}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        harvest_date: e.target.value,
                      })
                    }
                    className="date-input"
                  />
                  <Calendar size={16} className="date-icon" />
                </div>
              </div>

              <div className="modal-note">
                <span className="modal-note-text">
                  <strong>Note:</strong> Fields marked with{" "}
                  <span className="required">*</span> are required. Changes will
                  be immediately visible to customers.
                </span>
              </div>

              <div className="modal-footer">
                <button
                  type="button"
                  className="btn-cancel"
                  onClick={() => setIsEditModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-save update-btn"
                  disabled={uploading}
                >
                  <Edit size={16} />
                  {uploading ? "Updating..." : "Update Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <NiceModal
        {...modalConfig}
        onClose={closeModal}
      />
    </div>
  );
}


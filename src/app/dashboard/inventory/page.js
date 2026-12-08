"use client";
import { appFetch } from "@/lib/clientAuth";
import { useCallback, useEffect, useState, useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useCategories } from "@/hooks/useCategories";
import { useInventoryProducts } from "@/hooks/useProducts";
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
  Package,
  Megaphone,
  TrendingUp
} from "lucide-react";
import { uploadToCloudinary } from "@/lib/cloudinary";
import "./inventory.styles.css";
import NiceModal from "@/components/ui/nice-modal";
import { queryKeys } from "@/lib/queryKeys";

export default function Inventory() {
  const queryClient = useQueryClient();
  const { data: products = [], isLoading: loading, error: productsError, refetch: retryProducts } = useInventoryProducts();
  const { data: categories = [], error: categoriesError } = useCategories();
  const isFishProductCategory = (categoryId) => {
    const category = categories.find((item) => String(item.product_category_id) === String(categoryId));
    return /fish/i.test(category?.category_name || category?.name || "");
  };
  const [searchTerm, setSearchTerm] = useState("");
  const [stockFilter, setStockFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [priceHistoryOpen, setPriceHistoryOpen] = useState(false);
  const [priceHistory, setPriceHistory] = useState([]);
  const [priceHistoryLoading, setPriceHistoryLoading] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({
    product_name: "",
    stock_quantity: 0,
    cost_price: 0,
    price: 0,
    product_category_id: "",
    unit: "",
    description: "",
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

  const openPriceHistory = async () => {
    setPriceHistoryOpen(true);
    setPriceHistoryLoading(true);
    try {
      const response = await appFetch("/api/products/price-history");
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Unable to load price history.");
      setPriceHistory(Array.isArray(result) ? result : []);
    } catch (error) {
      showToast(error.message || "Unable to load price history.");
    } finally {
      setPriceHistoryLoading(false);
    }
  };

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

  useEffect(() => {
    if (productsError) showToast("Failed to load products: " + productsError.message, "error");
    if (categoriesError) showToast("Failed to load categories: " + categoriesError.message, "error");
  }, [productsError, categoriesError, showToast]);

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
      await queryClient.invalidateQueries({ queryKey: queryKeys.inventoryProducts });
    } catch (error) {
      showToast(error.message || "Unable to add stock.");
    } finally {
      setAdjustingStock(false);
    }
  };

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
            expiration_date: isFishProductCategory(newProduct.product_category_id) ? newProduct.expiration_date || null : null,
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
      queryClient.invalidateQueries({ queryKey: queryKeys.inventoryProducts });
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

          queryClient.invalidateQueries({ queryKey: queryKeys.inventoryProducts });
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
          expiration_date: isFishProductCategory(editingProduct.product_category_id) ? editingProduct.expiration_date || null : null,
          image_url,
          updated_at: new Date().toISOString(),
        })
        .eq("product_id", editingProduct.product_id);

      if (error) throw error;

      setIsEditModalOpen(false);
      queryClient.invalidateQueries({ queryKey: queryKeys.inventoryProducts });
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
              type="button"
              className={`price-compare-toggle ${priceHistoryOpen ? "active" : ""}`}
              onClick={openPriceHistory}
              aria-haspopup="dialog"
            >
              <TrendingUp size={16} /> Price Changes
            </button>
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
                    {[...Array(12)].map((_, j) => (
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
                    <td colSpan={12} className="empty-state">
                      {productsError ? (
                        <span>
                          Could not load products. <button type="button" onClick={() => retryProducts()}>Retry</button>
                        </span>
                      ) : searchTerm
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
                          if (!isFishProductCategory(item.category_id)) return <span className="text-gray-400">—</span>;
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
                        <span className="price-badge">₱{parseFloat(item.price).toFixed(2)}</span>
                      </td>
                      <td data-label="Sold" className="font-medium text-gray-700">
                        {item.sold_qty}
                      </td>
                      <td data-label="Revenue" className="font-semibold text-green-600">
                        ₱{item.revenue.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td data-label="Net Profit" className="font-bold" style={{ color: item.net_profit > 0 ? "var(--color-success)" : item.net_profit < 0 ? "var(--color-danger)" : "var(--color-text)" }}>
                        {item.net_profit > 0 ? '+' : ''}₱{item.net_profit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                      </td>
                      <td data-label="Action" className="action-cell">
                        <div className="action-buttons">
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
                        {isFishProductCategory(item.category_id) && item.expiration_date && (() => {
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
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            )}
          </table>
        </div>
      </div>

      {priceHistoryOpen && (
        <div className="modal-overlay price-history-overlay" onClick={() => setPriceHistoryOpen(false)}>
          <section
            className="modal-content price-history-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="price-history-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="modal-header">
              <div className="modal-title-group">
                <TrendingUp size={18} className="modal-title-icon" />
                <div>
                  <h3 id="price-history-title">Price Change History</h3>
                  <p className="modal-subtitle">Products with recorded selling-price changes</p>
                </div>
              </div>
              <button type="button" className="modal-close-btn price-history-close" onClick={() => setPriceHistoryOpen(false)} aria-label="Close price history" title="Close">
                <X size={18} strokeWidth={2.5} />
              </button>
            </div>
            <div className="price-history-content">
              {priceHistoryLoading ? (
                <p className="price-history-empty">Loading price changes...</p>
              ) : priceHistory.length === 0 ? (
                <p className="price-history-empty">No price changes recorded yet. Changes made from now on will appear here.</p>
              ) : (
                <div className="table-container">
                  <table className="custom-table price-history-table">
                    <thead>
                      <tr><th>PRODUCT</th><th>PREVIOUS PRICE</th><th>NEW PRICE</th><th>CHANGED AT</th></tr>
                    </thead>
                    <tbody>
                      {priceHistory.map((change) => (
                        <tr key={change.price_history_id}>
                          <td className="font-semibold">{change.product_name_snapshot || "Deleted product"}</td>
                          <td>₱{Number(change.old_price).toFixed(2)}</td>
                          <td className={Number(change.new_price) > Number(change.old_price) ? "price-history-up" : "price-history-down"}>
                            ₱{Number(change.new_price).toFixed(2)}
                          </td>
                          <td>{new Date(change.changed_at).toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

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
                {isFishProductCategory(newProduct.product_category_id) && (
                  <div className="form-group">
                    <label>Expiration Date</label>
                    <input
                      type="date"
                      value={newProduct.expiration_date || ""}
                      onChange={(e) => setNewProduct({ ...newProduct, expiration_date: e.target.value })}
                    />
                  </div>
                )}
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
                {isFishProductCategory(editingProduct.product_category_id) && (
                  <div className="form-group">
                    <label>Expiration Date</label>
                    <input
                      type="date"
                      value={editingProduct.expiration_date || ""}
                      onChange={(e) => setEditingProduct({ ...editingProduct, expiration_date: e.target.value })}
                    />
                  </div>
                )}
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


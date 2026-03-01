"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Search, Plus, X, Trash2, Edit, CheckCircle, AlertCircle } from "lucide-react";
import "./inventory.styles.css";

export default function Inventory() {
  const [products, setProducts] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [newProduct, setNewProduct] = useState({
    product_name: "",
    stock_quantity: 0,
    price: 0,
    category: "Fish",
  });
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [uploading, setUploading] = useState(false);

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [editImageFile, setEditImageFile] = useState(null);
  const [editImagePreview, setEditImagePreview] = useState(null);

  // ── Toast state ──────────────────────────────────────────────────────────────
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "error") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };
  // ─────────────────────────────────────────────────────────────────────────────

  useEffect(() => {
    fetchProducts();
  }, []);

  async function fetchProducts() {
    setLoading(true);
    const { data, error } = await supabase
      .from("products")
      .select("*")
      .order("product_id", { ascending: false });

    if (error) {
      console.error("Error fetching products:", error.message);
      showToast("Failed to load products: " + error.message, "error");
    } else {
      setProducts(data || []);
    }
    setLoading(false);
  }

  async function uploadImage(file, fileName) {
    const { data, error } = await supabase.storage
      .from("product-images")
      .upload(`images/${fileName}`, file, {
        cacheControl: "3600",
        upsert: true,
      });

    if (error) throw error;

    const { data: urlData } = supabase.storage
      .from("product-images")
      .getPublicUrl(`images/${fileName}`);

    return urlData.publicUrl;
  }

  const handleAddProduct = async (e) => {
    e.preventDefault();
    setUploading(true);
    try {
      let image_url = null;

      if (imageFile) {
        const fileName = `${Date.now()}_${imageFile.name}`;
        image_url = await uploadImage(imageFile, fileName);
      }

      const { error } = await supabase.from("products").insert([
        {
          ...newProduct,
          stock_quantity: parseInt(newProduct.stock_quantity),
          price: parseFloat(newProduct.price),
          image_url,
        },
      ]);

      if (error) throw error;

      setIsModalOpen(false);
      setNewProduct({ product_name: "", stock_quantity: 0, price: 0, category: "Fish" });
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

  const handleDelete = async (id, name) => {
    const confirmDelete = confirm(`Are you sure you want to delete "${name}"?`);
    if (confirmDelete) {
      const { error } = await supabase
        .from("products")
        .delete()
        .eq("product_id", id);

      if (!error) {
        setProducts(products.filter((p) => p.product_id !== id));
        showToast(`"${name}" deleted successfully.`, "success");
      } else {
        showToast("Error deleting product: " + error.message, "error");
      }
    }
  };

  const openEditModal = (product) => {
    setEditingProduct(product);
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
        const fileName = `${Date.now()}_${editImageFile.name}`;
        image_url = await uploadImage(editImageFile, fileName);
      }

      const { error } = await supabase
        .from("products")
        .update({
          product_name: editingProduct.product_name,
          stock_quantity: parseInt(editingProduct.stock_quantity),
          price: parseFloat(editingProduct.price),
          category: editingProduct.category,
          image_url,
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

  const handleImageChange = (e, isEdit = false) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file size (max 5MB)
    if (file.size > 5 * 1024 * 1024) {
      showToast("Image must be smaller than 5MB.", "error");
      e.target.value = "";
      return;
    }

    // Validate file type
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file.", "error");
      e.target.value = "";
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

  const filteredProducts = products.filter((item) =>
    item.product_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="inventory-section">

      {/* ── Toast Notification ─────────────────────────────────────────────── */}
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
      {/* ─────────────────────────────────────────────────────────────────────── */}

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
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
            <button className="add-product-btn" onClick={() => setIsModalOpen(true)}>
              <Plus size={18} /> Add Product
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
                <th>PRICE</th>
                <th>ACTION</th>
              </tr>
            </thead>

            {/* ── Skeleton Loader ──────────────────────────────────────────── */}
            {loading ? (
              <tbody>
                {[...Array(5)].map((_, i) => (
                  <tr key={i}>
                    {[...Array(6)].map((_, j) => (
                      <td key={j}>
                        <div className="skeleton-cell" />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            ) : (
              <tbody>
                {/* ── Empty State ─────────────────────────────────────────── */}
                {filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="empty-state">
                      {searchTerm
                        ? `No products found for "${searchTerm}"`
                        : "No products yet. Click Add Product to get started!"}
                    </td>
                  </tr>
                ) : (
                  filteredProducts.map((item) => (
                    <tr key={item.product_id}>
                      <td>#PROD-{item.product_id}</td>
                      <td>
                        <img
                          src={item.image_url || "/placeholder.png"}
                          alt={item.product_name}
                          className="product-thumb"
                          onError={(e) => {
                            e.target.src = "/placeholder.png";
                          }}
                        />
                      </td>
                      <td className="font-semibold">{item.product_name}</td>
                      <td>{item.stock_quantity}</td>
                      <td>₱{parseFloat(item.price).toFixed(2)}</td>
                      <td className="action-cell">
                        <button
                          className="edit-icon-btn"
                          onClick={() => openEditModal(item)}
                        >
                          <Edit size={18} />
                        </button>
                        <button
                          className="delete-icon-btn"
                          onClick={() => handleDelete(item.product_id, item.product_name)}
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

      {/* ── ADD PRODUCT MODAL ──────────────────────────────────────────────── */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Add New Product</h3>
              <button onClick={() => setIsModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleAddProduct}>
              <div className="form-group">
                <label>Product Name</label>
                <input
                  type="text"
                  required
                  value={newProduct.product_name}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, product_name: e.target.value })
                  }
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Stock</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={newProduct.stock_quantity}
                    onChange={(e) =>
                      setNewProduct({ ...newProduct, stock_quantity: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Price (₱)</label>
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
                <label>Category</label>
                <select
                  value={newProduct.category}
                  onChange={(e) =>
                    setNewProduct({ ...newProduct, category: e.target.value })
                  }
                  className="modal-select"
                >
                  <option value="Fish">Fish</option>
                  <option value="Auxiliary">Auxiliary</option>
                </select>
              </div>
              <div className="form-group">
                <label>Product Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageChange(e)}
                  className="file-input"
                />
                {imagePreview && (
                  <img src={imagePreview} alt="Preview" className="image-preview" />
                )}
              </div>
              <button type="submit" className="btn-save" disabled={uploading}>
                {uploading ? "Saving..." : "Save Product"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ── EDIT PRODUCT MODAL ─────────────────────────────────────────────── */}
      {isEditModalOpen && editingProduct && (
        <div className="modal-overlay">
          <div className="modal-content">
            <div className="modal-header">
              <h3>Edit: {editingProduct.product_name}</h3>
              <button onClick={() => setIsEditModalOpen(false)}>
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleUpdateProduct}>
              <div className="form-group">
                <label>Product Name</label>
                <input
                  type="text"
                  value={editingProduct.product_name}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, product_name: e.target.value })
                  }
                />
              </div>
              <div className="form-row">
                <div className="form-group">
                  <label>Stock</label>
                  <input
                    type="number"
                    min="0"
                    value={editingProduct.stock_quantity}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, stock_quantity: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label>Price (₱)</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={editingProduct.price}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, price: e.target.value })
                    }
                  />
                </div>
              </div>
              <div className="form-group">
                <label>Category</label>
                <select
                  value={editingProduct.category}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, category: e.target.value })
                  }
                  className="modal-select"
                >
                  <option value="Fish">Fish</option>
                  <option value="Auxiliary">Auxiliary</option>
                </select>
              </div>
              <div className="form-group">
                <label>Product Image</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageChange(e, true)}
                  className="file-input"
                />
                {editImagePreview && (
                  <img src={editImagePreview} alt="Preview" className="image-preview" />
                )}
              </div>
              <button type="submit" className="btn-save update-btn" disabled={uploading}>
                {uploading ? "Updating..." : "Update Product"}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
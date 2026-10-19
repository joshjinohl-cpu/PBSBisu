"use client";

import { useCallback, useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { 
  Plus, Search, X, Edit, Trash2, 
  Settings, Save, Upload, AlertCircle, 
  CheckCircle, FileText
} from "lucide-react";
import { uploadToCloudinary } from "@/lib/cloudinary";
import "./auxiliary_services.styles.css";
import NiceModal from "@/components/ui/nice-modal";

const DEFAULT_SIZES = ["Small", "Medium", "Large", "XL", "XXL", "XXXL"];

const getDefaultVariants = () => DEFAULT_SIZES.map(name => ({ name, price: "", stock: "" }));

export default function AuxiliaryServices() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);
  const [hasSizes, setHasSizes] = useState(false);

  // Confirmation modal state for delete actions
  const [modalConfig, setModalConfig] = useState({ 
    isOpen: false, 
    title: "", 
    message: "", 
    type: "info", 
    onConfirm: null,
    onCancel: null
  });

  const closeNiceModal = () => setModalConfig(prev => ({ ...prev, isOpen: false }));

  // Open confirmation modal for destructive actions
  const openConfirmModal = (title, message, onConfirm) => {
    setModalConfig({
      isOpen: true,
      title,
      message,
      type: "warning",
      onConfirm,
      onCancel: () => {}
    });
  };

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    service_category_id: "4",
    image_url: "",
    variants: []
  });

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const fileInputRef = useRef(null);

  const [categories, setCategories] = useState([]);

  // Show a toast notification for success or error feedback
  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  const fetchCategories = async () => {
    try {
      const { data, error } = await supabase.from("service_categories").select("*");
      if (!error && data) setCategories(data);
    } catch (err) {}
  };

  // Fetch all active (non-deleted) services
  const fetchServices = useCallback(async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("auxiliary_services")
        .select(`*, service_categories(category_name)`)
        .eq("is_deleted", false)
        .order("created_at", { ascending: false });
      if (error) throw error;
      setServices((data || []).map(s => ({
        ...s,
        category: s.service_categories?.category_name || "Others"
      })));
    } catch (err) {
      showToast("Error loading services: " + err.message, "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    fetchServices();
    fetchCategories();
  }, [fetchServices]);

  // Open the add/edit service modal and pre-fill form if editing
  const handleOpenModal = (service = null) => {
    if (service) {
      setEditingService(service);
      const savedVariants = service.variants || [];
      const isUniform = savedVariants.length > 0;
      setHasSizes(isUniform);

      const mergedVariants = isUniform ? DEFAULT_SIZES.map(size => {
        const existing = savedVariants.find(v => v.name === size);
        return existing ? { ...existing } : { name: size, price: "", stock: "" };
      }) : getDefaultVariants();

      setFormData({
        name: service.name,
        description: service.description || "",
        price: service.price,
        service_category_id: service.service_category_id || "4",
        image_url: service.image_url || "",
        variants: mergedVariants
      });
      setImagePreview(service.image_url);
    } else {
      setEditingService(null);
      setHasSizes(false);
      setFormData({
        name: "",
        description: "",
        price: "",
        service_category_id: "4",
        image_url: "",
        variants: getDefaultVariants()
      });
      setImagePreview(null);
    }
    setImageFile(null);
    setIsModalOpen(true);
  };

  // Close the add/edit service modal and reset state
  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingService(null);
    setHasSizes(false);
    setImageFile(null);
    setImagePreview(null);
    setFormData({
      name: "",
      description: "",
      price: "",
      service_category_id: "4",
      image_url: "",
      variants: getDefaultVariants()
    });
  };

  // Handle changes in size/variant row
  const handleVariantChange = (index, field, value) => {
    const newVariants = [...(formData.variants || [])];
    newVariants[index][field] = value;
    setFormData({ ...formData, variants: newVariants });
  };

  // Handle image file selection and validate size and type
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      showToast("Image size must be less than 5MB", "error");
      return;
    }
    if (!file.type.startsWith("image/")) {
      showToast("Please select a valid image file.", "error");
      return;
    }
    setImageFile(file);
    setImagePreview(URL.createObjectURL(file));
  };

  // Handle form submission for adding or updating a service
  const handleSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);
    try {
      let finalImageUrl = formData.image_url;

      // Upload image to Cloudinary if a new file was selected
      if (imageFile) {
        finalImageUrl = await uploadToCloudinary(imageFile);
      }

      let finalPrice = parseFloat(formData.price || 0);
      let finalVariants = [];
      
      if (hasSizes) {
        const validVariants = (formData.variants || []).filter(v => v.price !== "");
        finalPrice = validVariants.length > 0 
          ? Math.min(...validVariants.map(v => parseFloat(v.price || 0)))
          : 0;
        finalVariants = formData.variants;
      }

      const payload = {
        name: formData.name,
        description: formData.description,
        price: finalPrice,
        service_category_id: parseInt(formData.service_category_id, 10) || 3,
        image_url: finalImageUrl,
        variants: finalVariants
      };

      if (editingService) {
        // Update existing service
        const { error } = await supabase
          .from("auxiliary_services")
          .update(payload)
          .eq("id", editingService.id);
        if (error) throw error;
        showToast("Service updated successfully");
      } else {
        // Insert new service
        const { error } = await supabase
          .from("auxiliary_services")
          .insert([payload]);
        if (error) throw error;
        showToast("Service added successfully");
      }

      handleCloseModal();
      fetchServices();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUploading(false);
    }
  };

  // Soft delete a service — moves it to Trash & Archive
  const handleDelete = async (id, name) => {
    openConfirmModal(
      "Move to Trash",
      `Are you sure you want to move "${name}" to the trash? You can restore it later from the Trash & Archive section.`,
      async () => {
        try {
          const { error } = await supabase
            .from("auxiliary_services")
            .update({ 
              is_deleted: true,
              deleted_at: new Date().toISOString()
            })
            .eq("id", id);
          
          if (error) throw error;
          
          showToast("Service moved to trash");
          fetchServices();
        } catch (err) {
          showToast("Error moving to trash: " + err.message, "error");
        }
      }
    );
  };

  // Filter services by name or category based on search input
  const filteredServices = services.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getPriceDisplay = (service) => {
    if (service.variants && service.variants.length > 0) {
      const prices = service.variants.map(v => parseFloat(v.price || 0));
      const minPrice = Math.min(...prices);
      const maxPrice = Math.max(...prices);
      if (minPrice === maxPrice) return `₱${minPrice.toFixed(2)}`;
      return `₱${minPrice.toFixed(2)} - ₱${maxPrice.toFixed(2)}`;
    }
    return `₱${parseFloat(service.price || 0).toFixed(2)}`;
  };

  return (
    <div className="services-manage-container">

      {/* Toast Notification */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === "success" 
            ? <CheckCircle size={16} /> 
            : <AlertCircle size={16} />}
          <span>{toast.message}</span>
          <button className="toast-close" onClick={() => setToast(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Page Header with Tabs and Controls */}
      <div className="table-header-container">
        <div className="header-title-section">
          <h2 className="header-main-title">Auxiliary Services</h2>
          <p className="header-sub-desc">Manage printing, binding, and other campus services</p>
        </div>

        {/* Search and Add Service Controls */}
        <div className="header-controls">
          <div className="search-wrapper">
            <Search size={18} className="search-icon" />
            <input 
              type="text" 
              placeholder="Search services..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>
          {/* ✅ type="button" added to prevent accidental form submission */}
          <button 
            type="button"
            className="add-product-btn" 
            onClick={() => handleOpenModal()}
          >
            <Plus size={18} /> Add Service
          </button>
        </div>
      </div>

      {/* Services Tab Content */}
      {loading ? (
          <div className="services-grid">
            {[1, 2, 3].map(i => (
              <div key={i} className="service-card skeleton" style={{ height: "300px" }} />
            ))}
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="empty-state" style={{ background: "var(--color-surface)", borderRadius: '12px', padding: '60px' }}>
            <FileText size={48} style={{ margin: '0 auto 16px', color: "var(--color-text-muted)" }} />
            <p>No services found. Add your first auxiliary service to get started!</p>
          </div>
        ) : (
          <div className="services-grid">
            {filteredServices.map(service => (
              <div key={service.id} className="service-card">
                <div className="service-image">
                  {service.image_url ? (
                    <img src={service.image_url} alt={service.name} />
                  ) : (
                    <FileText size={40} color="#94a3b8" />
                  )}
                  <span className="service-category-badge">{service.category}</span>
                </div>
                <div className="service-details">
                  <h3 className="service-name">{service.name}</h3>
                  <p className="service-desc">
                    {service.description || "No description provided."}
                  </p>
                  {/* Sizes & Stock Display */}
                  {service.variants && service.variants.length > 0 && (
                    <div className="service-sizes-display">
                      {service.variants
                        .filter(v => v.price)
                        .map((v, i) => (
                        <div key={i} className="size-badge-item">
                          <span className="size-badge-name">{v.name}</span>
                          <span className="size-badge-price">₱{parseFloat(v.price).toFixed(0)}</span>
                          <span className={`size-badge-stock ${parseInt(v.stock || 0) === 0 ? 'out-of-stock' : ''}`}>
                            {parseInt(v.stock || 0) > 0 ? `${v.stock} pcs` : 'Out'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="service-footer">
                    <span className="service-price">
                      {getPriceDisplay(service)}
                    </span>
                    <div className="service-actions">
                      {/* Edit service button */}
                      <button 
                        type="button"
                        className="icon-btn" 
                        onClick={() => handleOpenModal(service)}
                      >
                        <Edit size={16} />
                      </button>
                      {/* Soft delete service button */}
                      <button 
                        type="button"
                        className="icon-btn delete" 
                        onClick={() => handleDelete(service.id, service.name)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      {/* Add / Edit Service Modal */}
      {isModalOpen && (
        // ✅ Using a portal-style overlay with high z-index to appear above everything
        <div 
          className="modal-overlay" 
          style={{ zIndex: 9999 }}
          onClick={(e) => {
            // Close modal when clicking outside the modal content
            if (e.target === e.currentTarget) handleCloseModal();
          }}
        >
          <div className="modal-content modal-lg" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <div className="modal-title-group">
                <Settings size={18} className="modal-title-icon" />
                <div>
                  <h3>{editingService ? "Edit Service" : "Add New Service"}</h3>
                  <p className="modal-subtitle">Configure your auxiliary service details</p>
                </div>
              </div>
              <button 
                type="button"
                className="modal-close-btn" 
                onClick={handleCloseModal}
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
              {/* Service Name */}
              <div className="form-group">
                <label>Service Name <span className="required">*</span></label>
                <input 
                  type="text" 
                  required 
                  placeholder="e.g., Document Printing"
                  value={formData.name}
                  onChange={(e) => setFormData({...formData, name: e.target.value})}
                />
              </div>

              {/* Category and Price Row */}
              <div className="form-row">
                <div className="form-group" style={{ width: '100%' }}>
                  <label>Category <span className="required">*</span></label>
                  <select 
                    value={formData.service_category_id || ""}
                    onChange={(e) => setFormData({...formData, service_category_id: e.target.value})}
                    className="modal-select"
                  >
                    {!categories.length && <option value="3">Others</option>}
                    {categories.map(c => (
                      <option key={c.service_category_id} value={c.service_category_id}>
                        {c.category_name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Sizes Toggle */}
              <div className="form-group" style={{ flexDirection: 'row', alignItems: 'center', gap: '8px', marginTop: '10px' }}>
                <input 
                  type="checkbox" 
                  id="hasSizesToggle"
                  checked={hasSizes}
                  onChange={(e) => setHasSizes(e.target.checked)}
                  style={{ width: 'auto', transform: 'scale(1.2)' }}
                />
                <label htmlFor="hasSizesToggle" style={{ cursor: 'pointer', userSelect: 'none', fontWeight: '600' }}>
                  This service has different sizes (e.g. Uniforms)
                </label>
              </div>

              {/* Single Price if no sizes */}
              {!hasSizes && (
                <div className="form-group">
                  <label>Base Price <span className="required">*</span></label>
                  <div className="price-input-group" style={{ maxWidth: '200px' }}>
                    <span className="price-prefix">₱</span>
                    <input 
                      type="number" 
                      step="0.01" 
                      required 
                      min="0"
                      placeholder="0.00"
                      value={formData.price}
                      onChange={(e) => setFormData({...formData, price: e.target.value})}
                    />
                  </div>
                </div>
              )}

              {/* Description */}
              <div className="form-group">
                <label>Description</label>
                <textarea 
                  placeholder="Describe what's included in this service..."
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  rows={3}
                />
              </div>

              {/* Sizes & Pricing Table */}
              {hasSizes && (
                <div className="form-group variants-section">
                  <label>Sizes, Prices & Stock <span className="required">*</span></label>
                  <div className="sizes-table">
                    <div className="sizes-table-header">
                      <span>Size</span>
                      <span>Price (₱)</span>
                      <span>Stock</span>
                    </div>
                    {(formData.variants || []).map((variant, index) => (
                      <div key={variant.name} className="sizes-table-row">
                        <span className="size-label">{variant.name}</span>
                        <div className="table-price-group">
                          <span className="table-price-prefix">₱</span>
                          <input 
                            type="number" 
                            step="0.01"
                            min="0"
                            placeholder="0.00" 
                            value={variant.price}
                            onChange={(e) => handleVariantChange(index, 'price', e.target.value)}
                            required={hasSizes}
                          />
                        </div>
                        <input 
                          type="number" 
                          min="0"
                          placeholder="0" 
                          value={variant.stock || ''}
                          onChange={(e) => handleVariantChange(index, 'stock', e.target.value)}
                          required={hasSizes}
                          className="stock-input"
                        />
                      </div>
                    ))}
                  </div>
                  <p style={{ fontSize: '12px', color: "var(--color-text-muted)", marginTop: '8px' }}>
                    Set the price and available stock for each size.
                  </p>
                </div>
              )}

              {/* Image Upload */}
              <div className="form-group">
                <label>Service Image</label>
                <div 
                  className="dropzone" 
                  onClick={() => fileInputRef.current.click()}
                >
                  {imagePreview ? (
                    <div className="dropzone-preview">
                      <img src={imagePreview} alt="Preview" />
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
                      <Upload size={24} className="dropzone-icon" />
                      <p>Click to upload service image</p>
                      <p style={{ fontSize: '12px', color: "var(--color-text-muted)" }}>
                        PNG, JPG or WEBP (MAX. 5MB)
                      </p>
                    </div>
                  )}
                </div>
                <input 
                  type="file" 
                  ref={fileInputRef} 
                  hidden 
                  onChange={handleImageChange}
                  accept="image/*"
                />
              </div>

              {/* Form Action Buttons */}
              <div className="modal-footer">
                <button 
                  type="button" 
                  className="btn-cancel" 
                  onClick={handleCloseModal}
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  className="btn-save" 
                  disabled={uploading}
                >
                  <Save size={16} />
                  {uploading 
                    ? "Saving..." 
                    : editingService ? "Update" : "Add Service"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirmation Modal for Delete Actions */}
      <NiceModal
        {...modalConfig}
        onClose={closeNiceModal}
      />
    </div>
  );
}

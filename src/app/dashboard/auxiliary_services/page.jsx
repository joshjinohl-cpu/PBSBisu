"use client";

import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { 
  Plus, Search, X, Edit, Trash2, 
  Settings, Save, Upload, AlertCircle, 
  CheckCircle, FileText, Printer, Book, MoreHorizontal
} from "lucide-react";
import { uploadToCloudinary } from "@/lib/cloudinary";
import "./auxiliary_services.styles.css";

export default function AuxiliaryServices() {
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState(null);
  const [activeTab, setActiveTab] = useState("services");
  const [inquiries, setInquiries] = useState([]);
  const [inquiryLoading, setInquiryLoading] = useState(false);

  const [formData, setFormData] = useState({
    name: "",
    description: "",
    price: "",
    category: "Printing",
    image_url: ""
  });

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    fetchServices();
    fetchInquiries();
  }, []);

  const fetchInquiries = async () => {
    setInquiryLoading(true);
    try {
      const res = await fetch("/api/service-inquiries");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to fetch inquiries");
      setInquiries(data || []);
    } catch (err) {
      showToast("Error loading inquiries: " + (err.message || "Unknown error"), "error");
    } finally {
      setInquiryLoading(false);
    }
  };

  const handleUpdateInquiryStatus = async (id, newStatus) => {
    try {
      const res = await fetch(`/api/service-inquiries/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus })
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Failed to update status");
      }
      showToast("Inquiry status updated");
      fetchInquiries();
    } catch (err) {
      showToast("Error updating status: " + err.message, "error");
    }
  };

  const fetchServices = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("auxiliary_services")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      setServices(data || []);
    } catch (err) {
      showToast("Error loading services: " + err.message, "error");
    } finally {
      setLoading(false);
    }
  };

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  // ── CLOUDINARY UPLOAD ──
  // Replaced with shared helper from @/lib/cloudinary

  const handleOpenModal = (service = null) => {
    if (service) {
      setEditingService(service);
      setFormData({
        name: service.name,
        description: service.description || "",
        price: service.price,
        category: service.category || "Printing",
        image_url: service.image_url || ""
      });
      setImagePreview(service.image_url);
    } else {
      setEditingService(null);
      setFormData({
        name: "",
        description: "",
        price: "",
        category: "Printing",
        image_url: ""
      });
      setImagePreview(null);
    }
    setImageFile(null);
    setIsModalOpen(true);
  };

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    setUploading(true);
    try {
      let finalImageUrl = formData.image_url;

      // ── Use Cloudinary shared helper ──
      if (imageFile) {
        finalImageUrl = await uploadToCloudinary(imageFile);
      }

      const payload = {
        name: formData.name,
        description: formData.description,
        price: parseFloat(formData.price),
        category: formData.category,
        image_url: finalImageUrl
      };

      if (editingService) {
        const { error } = await supabase
          .from("auxiliary_services")
          .update(payload)
          .eq("id", editingService.id);
        if (error) throw error;
        showToast("Service updated successfully");
      } else {
        const { error } = await supabase
          .from("auxiliary_services")
          .insert([payload]);
        if (error) throw error;
        showToast("Service added successfully");
      }

      setIsModalOpen(false);
      setImageFile(null);
      setImagePreview(null);
      fetchServices();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id, name, imageUrl) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    try {
      // Delete image from Cloudinary if it exists
      if (imageUrl && !imageUrl.includes("placeholder")) {
        await fetch("/api/cloudinary/delete", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageUrl })
        });
      }

      const { error } = await supabase
        .from("auxiliary_services")
        .delete()
        .eq("id", id);
      if (error) throw error;
      showToast("Service deleted");
      fetchServices();
    } catch (err) {
      showToast(err.message, "error");
    }
  };

  const filteredServices = services.filter(s => 
    s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.category.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="services-manage-container">
      {/* Toast Notification */}
      {toast && (
        <div className={`toast toast-${toast.type}`}>
          {toast.type === "success" ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          <span>{toast.message}</span>
          <button className="toast-close" onClick={() => setToast(null)}><X size={14} /></button>
        </div>
      )}

      {/* Header section */}
      <div className="table-header-container">
        <div className="header-title-section">
          <h2 className="header-main-title">Auxiliary Services</h2>
          <p className="header-sub-desc">Manage printing, binding, and other campus services</p>
        </div>
        <div className="modern-tab-switcher">
          <button 
            className={`modern-tab-btn ${activeTab === "services" ? "active" : ""}`}
            onClick={() => setActiveTab("services")}
          >
            Manage Services
          </button>
          <button 
            className={`modern-tab-btn ${activeTab === "inquiries" ? "active" : ""}`}
            onClick={() => setActiveTab("inquiries")}
          >
            Customer Inquiries
          </button>
        </div>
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
          <button className="add-product-btn" onClick={() => handleOpenModal()}>
            <Plus size={18} /> Add Service
          </button>
        </div>
      </div>

      {/* Tab Content */}
      {activeTab === "services" ? (
        loading ? (
          <div className="services-grid">
            {[1,2,3].map(i => (
              <div key={i} className="service-card skeleton" style={{ height: "300px" }} />
            ))}
          </div>
        ) : filteredServices.length === 0 ? (
          <div className="empty-state" style={{ background: 'white', borderRadius: '12px', padding: '60px' }}>
            <FileText size={48} style={{ margin: '0 auto 16px', color: '#cbd5e1' }} />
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
                  <p className="service-desc">{service.description || "No description provided."}</p>
                  <div className="service-footer">
                    <span className="service-price">₱{parseFloat(service.price).toFixed(2)}</span>
                    <div className="service-actions">
                      <button className="icon-btn" onClick={() => handleOpenModal(service)}>
                        <Edit size={16} />
                      </button>
                      {/* Pass imageUrl to handleDelete for Cloudinary cleanup */}
                      <button className="icon-btn delete" onClick={() => handleDelete(service.id, service.name, service.image_url)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        /* Inquiries Tab */
        <div className="modern-table-card">
          {inquiryLoading ? (
            <div className="loading-container">
              <div className="om-spinner" />
              <p>Loading inquiries...</p>
            </div>
          ) : (
            <table className="modern-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Service</th>
                  <th>Message</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {inquiries.length === 0 ? (
                  <tr>
                    <td colSpan="6" style={{ padding: '40px', textAlign: 'center', color: '#94a3b8' }}>No inquiries found.</td>
                  </tr>
                ) : (
                  inquiries.map(inq => (
                    <tr key={inq.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '16px' }}>
                        <div style={{ fontWeight: '600', color: '#1e293b' }}>{inq.users?.fullname || "Unknown User"}</div>
                        <div style={{ fontSize: '12px', color: '#64748b' }}>{inq.users?.email}</div>
                      </td>
                      <td style={{ padding: '16px' }}>
                        <div style={{ fontWeight: '500' }}>{inq.auxiliary_services?.name}</div>
                        <div style={{ fontSize: '11px', color: '#6366f1', textTransform: 'uppercase', fontWeight: 'bold' }}>{inq.auxiliary_services?.category}</div>
                      </td>
                      <td style={{ padding: '16px' }}>
                        <p style={{ fontSize: '13px', color: '#475569', maxWidth: '300px', whiteSpace: 'normal', lineBreak: 'anywhere' }}>{inq.notes}</p>
                      </td>
                      <td style={{ padding: '16px', fontSize: '13px', color: '#64748b' }}>
                        {new Date(inq.created_at).toLocaleDateString()}
                      </td>
                      <td className="status-cell">
                        <span className={`status-badge st-${inq.status}`}>
                          {inq.status}
                        </span>
                      </td>
                      <td style={{ padding: '16px' }}>
                        <select 
                          value={inq.status} 
                          onChange={(e) => handleUpdateInquiryStatus(inq.id, e.target.value)}
                          style={{ fontSize: '12px', padding: '4px', borderRadius: '6px', border: '1px solid #e2e8f0' }}
                        >
                          <option value="pending">Pending</option>
                          <option value="processing">Processing</option>
                          <option value="completed">Completed</option>
                          <option value="cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Add/Edit Modal */}
      {isModalOpen && (
        <div className="modal-overlay">
          <div className="modal-content modal-lg">
            <div className="modal-header">
              <div className="modal-title-group">
                <Settings size={18} className="modal-title-icon" />
                <div>
                  <h3>{editingService ? "Edit Service" : "Add New Service"}</h3>
                  <p className="modal-subtitle">Configure your auxiliary service details</p>
                </div>
              </div>
              <button className="modal-close-btn" onClick={() => setIsModalOpen(false)}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="modal-form">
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

              <div className="form-row">
                <div className="form-group">
                  <label>Category <span className="required">*</span></label>
                  <select 
                    value={formData.category}
                    onChange={(e) => setFormData({...formData, category: e.target.value})}
                    className="modal-select"
                  >
                    <option value="Printing">Printing</option>
                    <option value="Binding">Book Binding</option>
                    <option value="School Supplies">School Supplies</option>
                    <option value="Others">Others</option>
                  </select>
                </div>
                <div className="form-group">
                  <label>Price <span className="required">*</span></label>
                  <div className="price-input-group">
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
              </div>

              <div className="form-group">
                <label>Description</label>
                <textarea 
                  placeholder="Describe what's included in this service..."
                  value={formData.description}
                  onChange={(e) => setFormData({...formData, description: e.target.value})}
                  rows={3}
                />
              </div>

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
                      <p style={{ fontSize: '12px', color: '#94a3b8' }}>PNG, JPG or WEBP (MAX. 5MB)</p>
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

              <div className="modal-footer">
                <button type="button" className="btn-cancel" onClick={() => setIsModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-save" disabled={uploading}>
                  <Save size={16} />
                  {uploading ? "Saving..." : editingService ? "Update" : "Add Service"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
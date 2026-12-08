"use client";
import { appFetch } from "@/lib/clientAuth";
import { useState, useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useAnnouncements } from "@/hooks/useAnnouncements";
import { useProducts } from "@/hooks/useProducts";
import { useServices } from "@/hooks/useServices";
import { queryKeys } from "@/lib/queryKeys";
import { useRouter } from "next/navigation";
import {
  Megaphone, Send, Clock, Type,
  Calendar, Tag, Trash2,
  Edit3, CheckCircle, AlertCircle,
  Globe, GraduationCap, Briefcase, ChevronDown,
  CheckCircle2
} from "lucide-react";
import "./announcements.styles.css";
import NiceModal from "@/components/ui/nice-modal";

export default function PostAnnouncement() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: products = [] } = useProducts();
  const { data: services = [] } = useServices();
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [selectedService, setSelectedService] = useState("");
  const [harvestDate, setHarvestDate] = useState("");
  const { data: announcementsData = [] } = useAnnouncements();
  const announcements = announcementsData.filter(ann => !ann.is_deleted);
  const [currentEditingId, setCurrentEditingId] = useState(null);
  const [isReservationEnabled, setIsReservationEnabled] = useState(false);
  const [maxReservationLimit, setMaxReservationLimit] = useState("");
  const [preorderDeadline, setPreorderDeadline] = useState("");
  const [targetAudience, setTargetAudience] = useState("all");
  const [isAudienceOpen, setIsAudienceOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [marking, setMarking] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [toast, setToast] = useState(null);

  // Modal state for confirmation dialogs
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


  // Close custom dropdowns if clicking outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (!e.target.closest('.ann-custom-select-container')) {
        setIsAudienceOpen(false);
      }
    };
    document.addEventListener('click', handleClickOutside);
    return () => document.removeEventListener('click', handleClickOutside);
  }, []);

  // Show toast notification for success or error
  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };


  // Publish or update an announcement
  const handlePublish = async () => {
    if (!message.trim()) {
      showToast("error", "Message is required!");
      return;
    }

    if (isReservationEnabled && !selectedProduct && !selectedService) {
      showToast("error", "Please link a Product or Service to enable reservations.");
      return;
    }

    if (selectedProduct) {
      const linkedProduct = products.find((product) => String(product.product_id) === String(selectedProduct));
      if (linkedProduct && Number(linkedProduct.stock_quantity) <= 0) {
        setModalConfig({
          isOpen: true,
          title: "Stock Required",
          message: `${linkedProduct.product_name} has no available stock. Add stock in Inventory before publishing an announcement for this product.`,
          type: "warning",
          confirmText: "Go to Inventory",
          onConfirm: () => router.push("/dashboard?tab=Inventory"),
          onCancel: null
        });
        return;
      }
    }

    setLoading(true);

    // Build payload without estimated_stock — stock is managed by products table
    const payload = {
      title: title.trim() || (selectedService ? "Service Update" : "Harvest Update"),
      message: message.trim(),
      product_id: selectedProduct || null,
      service_id: selectedService || null,
      available_date: harvestDate || null,
      max_reservation_limit: maxReservationLimit || null,
      preorder_deadline: preorderDeadline || null,
      is_reservation_enabled: isReservationEnabled,
      target_audience: targetAudience,
      announcement_type: (selectedProduct || selectedService) ? "harvest_update" : "general"
    };

    try {
      const id = currentEditingId;
      const method = isEditing && id ? "PATCH" : "POST";
      const url = isEditing && id
        ? `/api/announcements/${id}`
        : "/api/announcements";

      const res = await appFetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        showToast("success", isEditing ? "Announcement Updated!" : "Announcement Published!");
        resetForm();
        queryClient.invalidateQueries({ queryKey: queryKeys.announcements });
      } else {
        const err = await res.json();
        showToast("error", err.error || "Failed to save.");
      }
    } catch (e) {
      console.error("Publish error:", e);
      showToast("error", e.message || "Network error.");
    } finally {
      setLoading(false);
    }
  };

  // Pre-fill the form with existing announcement data for editing
  const handleEditStart = (ann) => {
    if (currentEditingId === ann.announcement_id) {
      // Toggle off if already editing the same announcement
      resetForm();
      return;
    }

    setTitle(ann.title || "");
    setMessage(ann.message || "");
    setSelectedProduct(ann.product_id || "");
    setSelectedService(ann.service_id || "");

    if (ann.available_date) {
      setHarvestDate(new Date(ann.available_date).toISOString().split('T')[0]);
    } else {
      setHarvestDate("");
    }

    setMaxReservationLimit(ann.max_reservation_limit || "");

    if (ann.preorder_deadline) {
      const d = new Date(ann.preorder_deadline);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      setPreorderDeadline(`${year}-${month}-${day}T${hours}:${mins}`);
    } else {
      setPreorderDeadline("");
    }

    setIsReservationEnabled(ann.is_reservation_enabled || false);
    setTargetAudience(ann.target_audience || "all");
    setCurrentEditingId(ann.announcement_id);
    setIsEditing(true);

    // Scroll to compose card smoothly
    const composeCard = document.querySelector('.compose-card');
    if (composeCard) {
      composeCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Soft delete announcement — moves to archive instead of permanent delete
  const handleRemove = async (id) => {
    openConfirmModal(
      "Archive Announcement",
      "Are you sure you want to remove this announcement? It will be moved to the Trash & Archive.",
      async () => {
        setRemoving(id);
        try {
          const res = await appFetch(`/api/announcements/${id}`, { method: "DELETE" });
          if (res.ok) {
            showToast("success", "Announcement moved to archive.");
            queryClient.invalidateQueries({ queryKey: queryKeys.announcements });
          } else {
            showToast("error", "Failed to remove.");
          }
        } catch (e) {
          showToast("error", "Something went wrong.");
        } finally {
          setRemoving(null);
        }
      }
    );
  };

  // Mark announcement as done/finished — soft archives it
  const handleMarkDone = async (id) => {
    openConfirmModal(
      "Mark as Done",
      "This announcement will be marked as finished and removed from the active list. Continue?",
      async () => {
        setMarking(id);
        try {
          const res = await appFetch(`/api/announcements/${id}`, { method: "DELETE" });
          if (res.ok) {
            showToast("success", "Announcement marked as done!");
            queryClient.invalidateQueries({ queryKey: queryKeys.announcements });
          } else {
            showToast("error", "Failed to mark as done.");
          }
        } catch (e) {
          showToast("error", "Something went wrong.");
        } finally {
          setMarking(null);
        }
      }
    );
  };

  // Reset all form fields to default
  const resetForm = () => {
    setTitle("");
    setMessage("");
    setSelectedProduct("");
    setSelectedService("");
    setHarvestDate("");
    setMaxReservationLimit("");
    setPreorderDeadline("");
    setIsReservationEnabled(false);
    setTargetAudience("all");
    setCurrentEditingId(null);
    setIsEditing(false);
  };

  return (
    <div className="ann-page">
      {/* Toast Notification */}
      {toast && (
        <div className={`ann-toast ann-toast-${toast.type}`}>
          {toast.type === "success"
            ? <CheckCircle size={16} />
            : <AlertCircle size={16} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Page Header */}
      <div className="ann-page-header">
        <div className="ann-header-icon">
          <Megaphone size={22} />
        </div>
        <div>
          <h1 className="ann-page-title">Post Announcement</h1>
          <p className="ann-page-subtitle">Broadcast smart updates and harvest schedules</p>
        </div>
      </div>

      <div className="ann-layout-landscape">

        {/* Compose/Edit Announcement Card */}
        <div className="ann-card compose-card">
          <div className="ann-card-header">
            <div className="ann-card-title-row">
              <div className="ann-card-icon"><Type size={15} /></div>
              <span className="ann-card-title">
                {isEditing ? "Edit Smart Announcement" : "Compose Smart Announcement"}
              </span>
            </div>
            {isEditing && (
              <button className="ann-cancel-btn" onClick={resetForm}>Cancel</button>
            )}
          </div>

          <div className="ann-card-body">
            {/* Row 1: Title and Product Selection */}
            <div className="ann-form-row">
              <div className="ann-field">
                <label className="ann-label">
                  <Type size={13} /> Title
                  <span className="ann-label-optional">(optional)</span>
                </label>
                <input
                  type="text"
                  className="ann-input"
                  placeholder="e.g. Fresh Harvest Available!"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  maxLength={80}
                />
              </div>
              <div className="ann-field">
                <label className="ann-label">
                  <Tag size={13} /> Link to Product
                </label>
                <select
                  className="ann-input"
                  value={selectedProduct ? `prod-${selectedProduct}` : (selectedService ? `serv-${selectedService}` : "")}
                  onChange={(e) => {
                    const val = e.target.value;
                    if (val.startsWith("prod-")) {
                      setSelectedProduct(val.replace("prod-", ""));
                      setSelectedService("");
                    } else if (val.startsWith("serv-")) {
                      setSelectedService(val.replace("serv-", ""));
                      setSelectedProduct("");
                    } else {
                      setSelectedProduct("");
                      setSelectedService("");
                    }
                  }}
                >
                  <option value="">-- Select Item (Optional) --</option>
                  <optgroup label="Products">
                    {products.map(p => (
                      <option key={`p-${p.product_id}`} value={`prod-${p.product_id}`}>
                        {p.product_name}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Services">
                    {services.map(s => (
                      <option key={`s-${s.id}`} value={`serv-${s.id}`}>
                        {s.name} ({s.category})
                      </option>
                    ))}
                  </optgroup>
                </select>
                <small className="ann-field-hint">Manage product quantities in Inventory; this page is for the harvest announcement.</small>
              </div>
            </div>

            {/* Row 2: Harvest Date and Reservation Toggle */}
            <div className="ann-form-row ann-form-row-3">
              <div className="ann-field">
                <label className="ann-label">
                  <Calendar size={13} /> Harvest Date
                </label>
                <input
                  type="date"
                  className="ann-input"
                  value={harvestDate}
                  onChange={(e) => setHarvestDate(e.target.value)}
                />
              </div>
              <div className="ann-field">
                <label className="ann-label" style={{ visibility: 'hidden' }}>Toggle</label>
                <label className="ann-toggle-field">
                  <input
                    type="checkbox"
                    checked={isReservationEnabled}
                    onChange={(e) => setIsReservationEnabled(e.target.checked)}
                  />
                  <span className="ann-toggle-label">Enable Reservation</span>
                </label>
              </div>
            </div>

            {/* Row 3: Reservation Deadline and Stock Add */}
            <div className="ann-form-row">
              <div className="ann-field">
                <label className="ann-label">
                  <Clock size={13} /> Pre-order Deadline
                </label>
                <input
                  type="datetime-local"
                  className="ann-input"
                  value={preorderDeadline}
                  onChange={(e) => setPreorderDeadline(e.target.value)}
                />
              </div>
            </div>

            {/* Row 4: Message and Publish Button */}
            <div className="ann-form-row ann-form-row-msg">
              <div className="ann-field" style={{ flex: 1 }}>
                <label className="ann-label">
                  <Type size={13} /> Message
                  <span className="ann-label-required">*</span>
                </label>
                <textarea
                  className="ann-textarea"
                  placeholder="e.g. Fresh Bangus harvest tomorrow! Limited stocks only."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>

              <div className="ann-field ann-custom-select-container" style={{ flex: 0.5, position: 'relative' }}>
                <label className="ann-label">
                  <Tag size={13} /> Target Audience
                </label>
                <div 
                  className="ann-input ann-custom-select"
                  onClick={() => setIsAudienceOpen(!isAudienceOpen)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', userSelect: 'none' }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    {targetAudience === 'all' && <><Globe size={15} style={{color: "var(--color-info)"}}/> All Users</>}
                    {targetAudience === 'student' && <><GraduationCap size={15} style={{color: "var(--color-text)"}}/> Students Only</>}
                    {targetAudience === 'external' && <><Briefcase size={15} style={{color: "var(--color-purple)"}}/> Faculty & External Only</>}
                  </div>
                  <ChevronDown size={14} style={{ color: "var(--color-text-muted)" }} />
                </div>
                
                {isAudienceOpen && (
                  <div className="ann-custom-select-menu" style={{
                    position: 'absolute', top: 'auto', bottom: 'calc(100% + 4px)', left: 0, right: 0,
                    background: "var(--color-surface)", border: "1px solid var(--color-border)",
                    borderRadius: '8px', zIndex: 50,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.1)', overflow: 'hidden'
                  }}>
                    <div 
                      className="ann-custom-option"
                      onClick={() => { setTargetAudience('all'); setIsAudienceOpen(false); }}
                      style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}
                    >
                      <Globe size={15} style={{color: "var(--color-info)"}} /> All Users
                    </div>
                    <div 
                      className="ann-custom-option"
                      onClick={() => { setTargetAudience('student'); setIsAudienceOpen(false); }}
                      style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}
                    >
                      <GraduationCap size={15} style={{color: "var(--color-text)"}} /> Students Only
                    </div>
                    <div 
                      className="ann-custom-option"
                      onClick={() => { setTargetAudience('external'); setIsAudienceOpen(false); }}
                      style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '13px' }}
                    >
                      <Briefcase size={15} style={{color: "var(--color-purple)"}} /> Faculty & External Only
                    </div>
                  </div>
                )}
              </div>

              <div className="ann-field ann-publish-col">
                <button
                  className={`ann-btn ${isEditing ? 'ann-btn-update' : 'ann-btn-publish'}`}
                  onClick={handlePublish}
                  disabled={loading}
                >
                  {loading
                    ? <span className="ann-spinner" />
                    : (isEditing ? <Clock size={15} /> : <Send size={15} />)}
                  {loading
                    ? (isEditing ? "Saving..." : "Publishing...")
                    : (isEditing ? "Update" : "Publish")}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Active Announcements Table */}
        <div className="ann-card">
          <div className="ann-card-header">
            <div className="ann-card-title-row">
              <div className="ann-card-icon"><Clock size={15} /></div>
              <span className="ann-card-title">Active Announcements</span>
            </div>
            <span className="ann-count-badge">{announcements.length}</span>
          </div>

          <div className="ann-table-wrapper">
            {announcements.length === 0 ? (
              <div className="ann-table-empty">
                <div className="ann-table-empty-inner">
                  <div className="ann-table-empty-icon">
                    <Megaphone size={20} />
                  </div>
                  <p className="ann-table-empty-text">No active announcements</p>
                  <p className="ann-table-empty-sub">Publish an announcement to see it here.</p>
                </div>
              </div>
            ) : (
              <table className="ann-table">
                <thead>
                  <tr>
                    <th>Status</th>
                    <th>Audience</th>
                    <th>Title</th>
                    <th>Message</th>
                    <th>Date</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {announcements.map((ann) => (
                    <tr
                      key={ann.announcement_id}
                      className={currentEditingId === ann.announcement_id ? 'editing-row' : ''}
                    >
                      <td className="td-status">
                        <div className="ann-status-badge live">
                          <span className="ann-live-dot" /> Live
                        </div>
                      </td>
                      <td className="td-audience">
                        <span className={`ann-audience-badge ${ann.target_audience || 'all'}`}>
                          {ann.target_audience === 'student' ? '🎓 Students' : 
                           ann.target_audience === 'external' ? '💼 Faculty/Ext' : '🌐 All Users'}
                        </span>
                      </td>
                      <td className="td-title">
                        {ann.title || (
                          <span style={{ color: "var(--color-text-muted)", fontStyle: 'italic' }}>
                            No title
                          </span>
                        )}
                      </td>
                      <td className="td-message">{ann.message}</td>
                      <td className="td-date">
                        {new Date(ann.created_at).toLocaleDateString('en-PH', {
                          month: 'short', day: 'numeric', year: 'numeric'
                        })}
                      </td>
                      <td className="td-actions">
                        <div className="ann-table-actions">
                          {/* Mark as Done Button */}
                          <button
                            className="ann-tbl-done-btn"
                            onClick={() => handleMarkDone(ann.announcement_id)}
                            disabled={marking === ann.announcement_id}
                          >
                            {marking === ann.announcement_id
                              ? <span className="ann-spinner ann-spinner-green" />
                              : <CheckCircle2 size={12} />}
                            Done
                          </button>

                          {/* Edit Button */}
                          <button
                            className={`ann-tbl-edit-btn ${currentEditingId === ann.announcement_id ? 'active' : ''}`}
                            onClick={() => handleEditStart(ann)}
                          >
                            <Edit3 size={12} />
                            {currentEditingId === ann.announcement_id ? "Editing" : "Edit"}
                          </button>

                          {/* Delete/Archive Button */}
                          <button
                            className="ann-tbl-delete-btn"
                            onClick={() => handleRemove(ann.announcement_id)}
                            disabled={removing === ann.announcement_id}
                          >
                            {removing === ann.announcement_id
                              ? <span className="ann-spinner ann-spinner-red" />
                              : <Trash2 size={12} />}
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      <NiceModal
        {...modalConfig}
        onClose={closeModal}
      />
    </div>
  );
}

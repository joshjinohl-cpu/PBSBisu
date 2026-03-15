"use client";
import { useState, useEffect } from "react";
import { Megaphone, Send, Clock, Type, Calendar, Package, Tag } from "lucide-react";
import "./announcements.styles.css";

export default function PostAnnouncement() {
  const [products, setProducts] = useState([]);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [selectedProduct, setSelectedProduct] = useState("");
  const [harvestDate, setHarvestDate] = useState("");
  const [kilos, setKilos] = useState("");
  const [announcements, setAnnouncements] = useState([]);
  const [currentEditingId, setCurrentEditingId] = useState(null);
  const [isReservationEnabled, setIsReservationEnabled] = useState(false);
  const [maxReservationLimit, setMaxReservationLimit] = useState("");
  const [preorderDeadline, setPreorderDeadline] = useState("");
  const [loading, setLoading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    fetchProducts();
    fetchAnnouncements();
  }, []);

  const showToast = (type, msg) => {
    setToast({ type, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchProducts = async () => {
    try {
      const res = await fetch("/api/products");
      const data = await res.json();
      setProducts(data);
    } catch (e) {
      console.error("Failed to fetch products", e);
    }
  };

  const fetchAnnouncements = async () => {
    try {
      const res = await fetch("/api/announcements");
      if (res.ok) {
        const data = await res.json();
        setAnnouncements(Array.isArray(data) ? data : []);
      }
    } catch (e) {
      console.error("Failed to fetch announcements", e);
    }
  };

  const handlePublish = async () => {
    if (!message.trim()) {
      showToast("error", "Message is required!");
      return;
    }
    setLoading(true);

    const payload = {
      title: title.trim() || "Harvest Update",
      message: message.trim(),
      product_id: selectedProduct || null,
      available_date: harvestDate || null,
      estimated_stock: kilos || null,
      max_reservation_limit: maxReservationLimit || null,
      preorder_deadline: preorderDeadline || null,
      is_reservation_enabled: isReservationEnabled,
      status: "active",
      announcement_type: selectedProduct ? "harvest_update" : "general"
    };

    try {
      const id = currentEditingId;
      const method = isEditing && id ? "PATCH" : "POST";
      const url = isEditing && id ? `/api/announcements/${id}` : "/api/announcements";

      const res = await fetch(url, {
        method: method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      if (res.ok) {
        showToast("success", isEditing ? "Announcement Updated!" : "Announcement Published!");
        resetForm();
        fetchAnnouncements();
      } else {
        const err = await res.json();
        showToast("error", err.error || "Failed to save.");
      }
    } catch (e) {
      showToast("error", "Network error.");
    } finally {
      setLoading(false);
    }
  };

  const handleEditStart = (ann) => {
    setTitle(ann.title || "");
    setMessage(ann.message || "");
    setSelectedProduct(ann.product_id || "");

    // Format Available Date (YYYY-MM-DD)
    if (ann.available_date) {
      setHarvestDate(new Date(ann.available_date).toISOString().split('T')[0]);
    } else {
      setHarvestDate("");
    }

    setKilos(ann.estimated_stock || "");
    setMaxReservationLimit(ann.max_reservation_limit || "");

    // Format Pre-order Deadline (YYYY-MM-DDTHH:mm)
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
    setCurrentEditingId(ann.announcement_id);
    setIsEditing(true);

    // Scroll to the compose card
    const composeCard = document.querySelector('.compose-card');
    if (composeCard) {
      composeCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleRemove = async (id) => {
    if (!confirm("Are you sure you want to remove this announcement?")) return;
    
    setRemoving(true);
    try {
      const res = await fetch(`/api/announcements/${id}`, { method: "DELETE" });

      if (res.ok) {
        showToast("success", "Announcement removed.");
        fetchAnnouncements();
      } else {
        showToast("error", "Failed to remove.");
      }
    } catch (e) {
      showToast("error", "Something went wrong.");
    } finally {
      setRemoving(false);
    }
  };

  const resetForm = () => {
    setTitle("");
    setMessage("");
    setSelectedProduct("");
    setHarvestDate("");
    setKilos("");
    setMaxReservationLimit("");
    setPreorderDeadline("");
    setIsReservationEnabled(false);
    setCurrentEditingId(null);
    setIsEditing(false);
  };

  return (
    <div className="ann-page">
      {toast && (
        <div className={`ann-toast ann-toast-${toast.type}`}>
          {toast.type === "success" ? <Clock size={16} /> : <Clock size={16} />}
          <span>{toast.msg}</span>
        </div>
      )}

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
        {/* ── COMPOSE CARD (Full Width, Landscape) ── */}
        <div className="ann-card compose-card">
          <div className="ann-card-header">
            <div className="ann-card-title-row">
              <div className="ann-card-icon"><Type size={15} /></div>
              <span className="ann-card-title">{isEditing ? "Edit Smart Announcement" : "Compose Smart Announcement"}</span>
            </div>
            {isEditing && (
              <button className="ann-cancel-btn" onClick={resetForm}>Cancel</button>
            )}
          </div>
          
          <div className="ann-card-body">
            {/* Row 1: Title + Product */}
            <div className="ann-form-row">
              <div className="ann-field">
                <label className="ann-label"><Type size={13} /> Title <span className="ann-label-optional">(optional)</span></label>
                <input type="text" className="ann-input" placeholder="e.g. Fresh Harvest Available!" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} />
              </div>
              <div className="ann-field">
                <label className="ann-label"><Tag size={13}/> Link to Product</label>
                <select 
                  className="ann-input" 
                  value={selectedProduct} 
                  onChange={(e) => setSelectedProduct(e.target.value)}
                >
                  <option value="">-- Select Product (Optional) --</option>
                  {products.map(p => (
                    <option key={p.product_id} value={p.product_id}>
                      {p.product_name} (Current Stock: {p.stock_quantity})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Row 2: Harvest Date + Kilos + Toggle */}
            <div className="ann-form-row ann-form-row-3">
              <div className="ann-field">
                <label className="ann-label"><Calendar size={13}/> Harvest Date</label>
                <input type="date" className="ann-input" value={harvestDate} onChange={(e)=>setHarvestDate(e.target.value)} />
              </div>
              <div className="ann-field">
                <label className="ann-label"><Package size={13}/> Available Kilos/Units</label>
                <input type="number" className="ann-input" placeholder="e.g. 50" value={kilos} onChange={(e)=>setKilos(e.target.value)} />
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

            {/* Row 2.5: Reservation fields (conditional) */}
            {isReservationEnabled && (
              <div className="ann-form-row">
                <div className="ann-field">
                  <label className="ann-label"><Package size={13}/> Max Reservation Limit</label>
                  <input 
                    type="number" 
                    className="ann-input" 
                    placeholder="e.g. 100" 
                    value={maxReservationLimit} 
                    onChange={(e)=>setMaxReservationLimit(e.target.value)} 
                  />
                </div>
                <div className="ann-field">
                  <label className="ann-label"><Clock size={13}/> Pre-order Deadline</label>
                  <input 
                    type="datetime-local" 
                    className="ann-input" 
                    value={preorderDeadline} 
                    onChange={(e)=>setPreorderDeadline(e.target.value)} 
                  />
                </div>
              </div>
            )}

            {/* Row 3: Message + Publish */}
            <div className="ann-form-row ann-form-row-msg">
              <div className="ann-field" style={{ flex: 1 }}>
                <label className="ann-label"><Type size={13}/> Message <span className="ann-label-required">*</span></label>
                <textarea 
                  className="ann-textarea" 
                  placeholder="Ex: Magha-harvest kami ng Bangus bukas! 50kg lang available."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
              <div className="ann-field ann-publish-col">
                <button 
                  className={`ann-btn ${isEditing ? 'ann-btn-update' : 'ann-btn-publish'}`} 
                  onClick={handlePublish} 
                  disabled={loading}
                >
                  {loading ? <span className="ann-spinner" /> : (isEditing ? <Clock size={15} /> : <Send size={15} />)}
                  {loading ? (isEditing ? "Saving..." : "Publishing...") : (isEditing ? "Update" : "Publish")}
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* ── ACTIVE ANNOUNCEMENTS (Horizontal Cards Row) ── */}
        <div className="ann-card status-card">
          <div className="ann-card-header">
            <div className="ann-card-title-row">
              <div className="ann-card-icon"><Clock size={15} /></div>
              <span className="ann-card-title">Active Announcements</span>
            </div>
            <span className="ann-count-badge">{announcements.length}</span>
          </div>
          <div className="ann-card-body ann-history-horizontal">
            {announcements.length > 0 ? (
              announcements.map((ann) => (
                <div 
                  key={ann.announcement_id} 
                  className={`ann-history-card ${currentEditingId === ann.announcement_id ? 'editing' : ''}`}
                >
                  <div className="ann-status-top">
                    <div className="ann-status-badge live small"><span className="ann-live-dot" /> Live</div>
                    <span className="ann-date-small">{new Date(ann.created_at).toLocaleDateString()}</span>
                  </div>
                  <div className="ann-current-preview mini">
                    {ann.title && <p className="ann-current-title">{ann.title}</p>}
                    <p className="ann-current-msg">{ann.message}</p>
                  </div>
                  <div className="ann-status-actions">
                    <button 
                      className={`ann-status-btn ann-edit-btn ${currentEditingId === ann.announcement_id ? 'active' : ''}`} 
                      onClick={() => handleEditStart(ann)}
                    >
                      <Type size={12} /> {currentEditingId === ann.announcement_id ? "Editing" : "Edit"}
                    </button>
                    <button className="ann-status-btn ann-delete-btn" onClick={() => handleRemove(ann.announcement_id)} disabled={removing}>
                      {removing ? <span className="ann-spinner ann-spinner-red" /> : <Clock size={12} />}
                      Delete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="ann-status-empty">
                <div className="ann-status-badge offline">No Active Announcement</div>
                <p className="ann-status-note">Publish an announcement to see it here and on the homepage.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

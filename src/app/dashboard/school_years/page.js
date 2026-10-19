"use client";
import { appFetch } from "@/lib/clientAuth";

import { authHeaders } from "@/lib/clientAuth";
import { useEffect, useState } from "react";
import { Plus, Edit, Trash2, X, Save, CheckCircle, AlertCircle, GraduationCap } from "lucide-react";
import "./school_years.styles.css";

export default function SchoolYearsPage() {
  const [schoolYears, setSchoolYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [form, setForm] = useState({ year_label: "", start_date: "", end_date: "", is_active: false });

  useEffect(() => { fetchData(); }, []);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await appFetch("/api/school-years");
      const data = await res.json();
      if (res.ok) setSchoolYears(data);
    } catch (e) { console.error(e); }
    setLoading(false);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ year_label: "", start_date: "", end_date: "", is_active: false });
    setModalOpen(true);
  };

  const openEdit = (sy) => {
    setEditing(sy);
    setForm({
      year_label: sy.year_label || "",
      start_date: sy.start_date || "",
      end_date: sy.end_date || "",
      is_active: !!sy.is_active
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/school-years/${editing.school_year_id}` : "/api/school-years";
      const method = editing ? "PATCH" : "POST";
      const res = await appFetch(url, {
        method,
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(form)
      });
      if (!res.ok) {
        const d = await res.json();
        throw new Error(d.error || "Failed");
      }
      showToast(editing ? "School year updated!" : "School year added!");
      setModalOpen(false);
      fetchData();
    } catch (err) {
      showToast(err.message, "error");
    }
    setSaving(false);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this school year?")) return;
    try {
      const res = await appFetch(`/api/school-years/${id}`, { method: "DELETE", headers: authHeaders() });
      if (res.ok) {
        showToast("School year deleted!");
        fetchData();
      } else {
        const d = await res.json();
        showToast(d.error || "Delete failed", "error");
      }
    } catch (err) {
      showToast("Delete failed", "error");
    }
  };

  return (
    <div className="sy-container">
      {toast && (
        <div className={`sy-toast ${toast.type}`}>
          {toast.type === "success" ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}

      <div className="sy-header">
        <div className="sy-header-titles">
          <h2>School Year Management</h2>
          <p>Create and manage academic school years for data partitioning</p>
          <button className="sy-add-btn" onClick={openAdd}>
            <Plus size={16} /> Add School Year
          </button>
        </div>
      </div>

      <div className="sy-table-card">
        <table className="sy-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>School Year</th>
              <th>Start Date</th>
              <th>End Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="6" className="sy-empty">Loading...</td></tr>
            ) : schoolYears.length === 0 ? (
              <tr><td colSpan="6" className="sy-empty">
                <GraduationCap size={40} style={{ opacity: 0.3, marginBottom: 8 }} />
                 <p>No school years yet. Click &quot;Add School Year&quot; to create one.</p>
              </td></tr>
            ) : schoolYears.map(sy => (
              <tr key={sy.school_year_id}>
                <td>#{sy.school_year_id}</td>
                <td style={{ fontWeight: 700 }}>{sy.year_label}</td>
                <td>{sy.start_date ? new Date(sy.start_date).toLocaleDateString() : "—"}</td>
                <td>{sy.end_date ? new Date(sy.end_date).toLocaleDateString() : "—"}</td>
                <td>
                  <span className={`sy-active-badge ${sy.is_active ? "active" : "inactive"}`}>
                    {sy.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
                <td>
                  <div className="sy-actions">
                    <button onClick={() => openEdit(sy)} title="Edit"><Edit size={15} /></button>
                    <button className="delete" onClick={() => handleDelete(sy.school_year_id)} title="Delete"><Trash2 size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="sy-modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setModalOpen(false); }}>
          <div className="sy-modal" onClick={e => e.stopPropagation()}>
            <div className="sy-modal-header">
              <h3>{editing ? "Edit School Year" : "Add School Year"}</h3>
              <button className="sy-modal-close" onClick={() => setModalOpen(false)}><X size={18} /></button>
            </div>
            <form onSubmit={handleSubmit}>
              <div className="sy-modal-body">
                <div className="sy-field">
                  <label>School Year Label <span style={{color:"var(--color-danger)"}}>*</span></label>
                  <input
                    type="text" required placeholder="e.g., 2025-2026"
                    value={form.year_label}
                    onChange={e => setForm({...form, year_label: e.target.value})}
                  />
                </div>
                <div className="sy-field">
                  <label>Start Date</label>
                  <input type="date" value={form.start_date} onChange={e => setForm({...form, start_date: e.target.value})} />
                </div>
                <div className="sy-field">
                  <label>End Date</label>
                  <input type="date" value={form.end_date} onChange={e => setForm({...form, end_date: e.target.value})} />
                </div>
                <div className="sy-toggle-row">
                  <span>Set as Active School Year</span>
                  <label className="sy-toggle">
                    <input type="checkbox" checked={form.is_active} onChange={e => setForm({...form, is_active: e.target.checked})} />
                    <span className="sy-toggle-slider" />
                  </label>
                </div>
              </div>
              <div className="sy-modal-footer">
                <button type="button" className="sy-btn-cancel" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="sy-btn-save" disabled={saving}>
                  <Save size={15} /> {saving ? "Saving..." : editing ? "Update" : "Add"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

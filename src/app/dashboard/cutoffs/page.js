"use client";
import { appFetch } from "@/lib/clientAuth";
// Forced rebuild to resolve ChunkLoadError

import { useState } from "react";
import { useCutoffs } from "@/hooks/useCutoffs";
import { useSchoolYears } from "@/hooks/useSchoolYears";
import { useResourceMutation } from "@/hooks/useResourceQuery";
import { queryKeys } from "@/lib/queryKeys";
import { Plus, Edit, Trash2, Lock, CalendarRange, TrendingUp, Hash, CheckCircle, AlertCircle } from "lucide-react";
import "./cutoffs.styles.css";

export default function CutoffsPage() {
  const { data = [], isLoading: loading, error, refetch } = useCutoffs();
  const { data: schoolYears = [] } = useSchoolYears();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [filterSY, setFilterSY] = useState("all");
  const [filterStatus, setFilterStatus] = useState("all");
  const [form, setForm] = useState({
    cutoff_name: "", start_date: "", end_date: "", school_year_id: "", notes: "", cutoff_time: "16:00"
  });

  const saveMutation = useResourceMutation(async ({ editing, form }) => {
    const res = await appFetch(editing ? `/api/cutoffs/${editing.id}` : "/api/cutoffs", {
      method: editing ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) throw new Error("Failed to save");
    return res.json();
  }, [queryKeys.cutoffs]);
  const deleteMutation = useResourceMutation(async (id) => {
    const res = await appFetch(`/api/cutoffs/${id}`, { method: "DELETE" });
    if (!res.ok) throw new Error("Failed to delete");
    return id;
  }, [queryKeys.cutoffs]);
  const closeMutation = useResourceMutation(async (item) => {
    const res = await appFetch(`/api/cutoffs/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "closed" }),
    });
    if (!res.ok) throw new Error("Failed to close cutoff");
    return item.id;
  }, [queryKeys.cutoffs]);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveMutation.mutateAsync({ editing, form });
      showToast(editing ? "Cutoff updated!" : "Cutoff created!");
      setModalOpen(false);
    } catch (err) { showToast(err.message, "error"); }
    setSaving(false);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ cutoff_name: "", start_date: "", end_date: "", school_year_id: "", notes: "", cutoff_time: "16:00" });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      cutoff_name: item.cutoff_name || "",
      start_date: item.start_date || "",
      end_date: item.end_date || "",
      school_year_id: item.school_year_id || "",
      notes: item.notes || "",
      cutoff_time: item.cutoff_time ? item.cutoff_time.slice(0,5) : "16:00"
    });
    setModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this cutoff period?")) return;
    try {
      await deleteMutation.mutateAsync(id);
      showToast("Cutoff deleted!");
    } catch (e) {}
  };

  const handleClose = async (item) => {
    if (!window.confirm(`Close "${item.cutoff_name}"? This marks the period as finalized.`)) return;
    try {
      await closeMutation.mutateAsync(item);
      showToast("Cutoff closed!");
    } catch (e) {}
  };

  const openCount = data.filter(d => d.status === "open").length;
  const closedCount = data.filter(d => d.status === "closed").length;
  const totalSales = data.reduce((s, d) => s + Number(d.total_sales || 0), 0);

  const filtered = data.filter(d => {
    if (filterSY !== "all" && String(d.school_year_id) !== filterSY) return false;
    if (filterStatus !== "all" && d.status !== filterStatus) return false;
    return true;
  });

  return (
    <div className="co-container">
      {toast && (
        <div style={{ position: "fixed", top: 20, right: 20, zIndex: 10000, background: toast.type === "success" ? "var(--color-success-surface)" : "var(--color-danger-surface)", color: toast.type === "success" ? "var(--color-success)" : "var(--color-danger)", padding: "12px 20px", borderRadius: 12, fontWeight: 700, fontSize: "0.85rem", display: "flex", alignItems: "center", gap: 8, boxShadow: "0 4px 12px rgba(0,0,0,0.1)" }}>
          {toast.type === "success" ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
          {toast.msg}
        </div>
      )}

      <div className="co-header">
        <div>
          <h2>Cutoff Periods</h2>
          <p>Manage sales cutoff periods for accounting and reporting</p>
        </div>
        <button className="co-add-btn" onClick={openAdd}>
          <Plus size={16} /> New Cutoff
        </button>
      </div>

      <div className="co-summary-row">
        <div className="co-summary-card">
          <span className="co-summary-val" style={{ color: "var(--color-success)" }}>{openCount}</span>
          <span className="co-summary-label"><CalendarRange size={13} /> Open Periods</span>
        </div>
        <div className="co-summary-card">
          <span className="co-summary-val" style={{ color: "var(--color-danger)" }}>{closedCount}</span>
          <span className="co-summary-label"><Lock size={13} /> Closed Periods</span>
        </div>
        <div className="co-summary-card">
          <span className="co-summary-val" style={{ color: "var(--color-purple)" }}>₱{totalSales.toLocaleString()}</span>
          <span className="co-summary-label"><TrendingUp size={13} /> Total Sales (All Cutoffs)</span>
        </div>
        <div className="co-summary-card">
          <span className="co-summary-val" style={{ color: "var(--color-info)" }}>{data.length}</span>
          <span className="co-summary-label"><Hash size={13} /> Total Cutoffs</span>
        </div>
      </div>

      <div className="co-controls">
        <select className="co-filter" value={filterSY} onChange={e => setFilterSY(e.target.value)}>
          <option value="all">All School Years</option>
          {schoolYears.map(sy => <option key={sy.school_year_id} value={sy.school_year_id}>{sy.year_label}</option>)}
        </select>
        <select className="co-filter" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="all">All Status</option>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
        </select>
      </div>

      <div className="co-table-card">
        <table className="co-table">
          <thead>
            <tr>
              <th>Name</th>
              <th>Period</th>
              <th>Cutoff Time</th>
              <th>School Year</th>
              <th>Sales</th>
              <th>Orders</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" style={{ textAlign: "center", padding: "40px" }}>Loading...</td></tr>
            ) : error ? (
              <tr><td colSpan="7" role="alert" style={{ textAlign: "center", padding: "40px" }}>Could not load cutoff periods. <button type="button" onClick={() => refetch()}>Retry</button></td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan="7" style={{ textAlign: "center", padding: "40px", color: "var(--color-text-muted)" }}>No cutoff periods found.</td></tr>
            ) : filtered.map(item => (
              <tr key={item.id}>
                <td style={{ fontWeight: 700 }}>{item.cutoff_name}</td>
                <td>{new Date(item.start_date).toLocaleDateString()} — {new Date(item.end_date).toLocaleDateString()}</td>
                <td style={{ fontWeight: 700, color: "var(--color-purple)" }}>{item.cutoff_time ? item.cutoff_time.slice(0,5) : "—"}</td>
                <td>{item.school_years?.year_label || "—"}</td>
                <td style={{ fontWeight: 800, color: "var(--color-success)" }}>₱{Number(item.total_sales || 0).toLocaleString()}</td>
                <td>{item.total_orders || 0}</td>
                <td><span className={`co-badge ${item.status}`}>{item.status}</span></td>
                <td>
                  <div className="co-actions">
                    <button onClick={() => openEdit(item)} title="Edit"><Edit size={14} /></button>
                    {item.status === "open" && <button className="close-btn" onClick={() => handleClose(item)} title="Close Period"><Lock size={14} /></button>}
                    <button className="delete" onClick={() => handleDelete(item.id)} title="Delete"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="co-modal-overlay" onClick={e => e.target === e.currentTarget && setModalOpen(false)}>
          <div className="co-modal">
            <h3 style={{ fontWeight: 800, marginBottom: 4 }}>{editing ? "Edit Cutoff Period" : "New Cutoff Period"}</h3>
            <p style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: 16 }}>Define a sales cutoff period for accounting</p>
            <form onSubmit={handleSubmit} className="co-form-grid">
              <div className="co-field full">
                <label>Cutoff Name *</label>
                <input type="text" required placeholder="e.g. January 1-15 Cutoff" value={form.cutoff_name} onChange={e => setForm({ ...form, cutoff_name: e.target.value })} />
              </div>
              <div className="co-field">
                <label>Start Date *</label>
                <input type="date" required value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} />
              </div>
              <div className="co-field">
                <label>End Date *</label>
                <input type="date" required value={form.end_date} onChange={e => setForm({ ...form, end_date: e.target.value })} />
              </div>
              <div className="co-field">
                <label>School Year</label>
                <select value={form.school_year_id} onChange={e => setForm({ ...form, school_year_id: e.target.value })}>
                  <option value="">— None —</option>
                  {schoolYears.map(sy => <option key={sy.school_year_id} value={sy.school_year_id}>{sy.year_label}</option>)}
                </select>
              </div>
              <div className="co-field">
                <label>Cutoff Time</label>
                <input type="time" value={form.cutoff_time} onChange={e => setForm({ ...form, cutoff_time: e.target.value })} />
              </div>
              <div className="co-field full">
                <label>Notes</label>
                <textarea rows="2" value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} />
              </div>
              <div className="co-modal-footer full">
                <button type="button" className="co-btn-cancel" onClick={() => setModalOpen(false)}>Cancel</button>
                <button type="submit" className="co-btn-save" disabled={saving}>{saving ? "Saving..." : "Save Cutoff"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

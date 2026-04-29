"use client";

import { useEffect, useState } from "react";
import { Plus, Edit, Trash2, X, Save, CheckCircle, AlertCircle, Waves, TrendingUp, Anchor } from "lucide-react";
import "./fishpond_income.styles.css";

export default function FishpondIncomePage() {
  const [data, setData] = useState([]);
  const [schoolYears, setSchoolYears] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);
  const [filterSY, setFilterSY] = useState("all");
  const [form, setForm] = useState({
    harvest_date: "", species: "", total_weight: "", quantity: "", amount: "", unit: "kg", notes: "", school_year_id: ""
  });

  useEffect(() => { fetchData(); fetchSchoolYears(); }, []);

  const showToast = (msg, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fishpond-income");
      const json = await res.json();
      if (res.ok) {
        // Map database columns to match frontend form state
        const mappedData = json.map(item => ({
          ...item,
          id: item.income_id,
          species: item.fish_type,
          total_weight: item.quantity_kg,
          amount: item.total_amount
        }));
        setData(mappedData);
      }
    } catch (e) {}
    setLoading(false);
  };

  const fetchSchoolYears = async () => {
    try {
      const res = await fetch("/api/school-years");
      const json = await res.json();
      if (res.ok) setSchoolYears(json);
    } catch (e) {}
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editing ? `/api/fishpond-income/${editing.income_id}` : "/api/fishpond-income";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form)
      });
      if (!res.ok) throw new Error("Failed to save");
      showToast(editing ? "Record updated!" : "Record added!");
      setModalOpen(false);
      fetchData();
    } catch (err) { showToast(err.message, "error"); }
    setSaving(false);
  };

  const openAdd = () => {
    setEditing(null);
    setForm({ harvest_date: "", species: "", total_weight: "", quantity: "", amount: "", unit: "kg", notes: "", school_year_id: "" });
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      harvest_date: item.harvest_date || "",
      species: item.species || "",
      total_weight: item.total_weight || "",
      quantity: item.quantity || "",
      amount: item.amount || "",
      unit: item.unit || "kg",
      notes: item.notes || "",
      school_year_id: item.school_year_id || ""
    });
    setModalOpen(true);
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this record?")) return;
    try {
      const res = await fetch(`/api/fishpond-income/${id}`, { method: "DELETE" });
      if (res.ok) { showToast("Record deleted!"); fetchData(); }
    } catch (e) {}
  };

  const totalRevenue = data.reduce((s, d) => s + Number(d.amount || 0), 0);
  const totalWeight = data.reduce((s, d) => s + Number(d.total_weight || 0), 0);
  const filtered = filterSY === "all" ? data : data.filter(d => String(d.school_year_id) === filterSY);

  return (
    <div className="fi-container">
      {toast && (
        <div className={`fi-toast ${toast.type}`}>
          {toast.type === "success" ? <CheckCircle size={14} /> : <AlertCircle size={14} />}
          {toast.msg}
        </div>
      )}

      <div className="fi-header">
        <div>
          <h2>Fishpond Income Tracking</h2>
          <p>Monitor harvest logs and revenue from school fishponds</p>
        </div>
        <button className="fi-add-btn" onClick={openAdd}>
          <Plus size={16} /> Add Harvest Log
        </button>
      </div>

      <div className="fi-summary-row">
        <div className="fi-summary-card">
          <span className="fi-summary-val" style={{ color: "#10b981" }}>₱{totalRevenue.toLocaleString()}</span>
          <span className="fi-summary-label"><TrendingUp size={13} />Total Revenue</span>
        </div>
        <div className="fi-summary-card">
          <span className="fi-summary-val" style={{ color: "#3b82f6" }}>{totalWeight.toLocaleString()} {data[0]?.unit || "kg"}</span>
          <span className="fi-summary-label"><Waves size={13} />Total Harvest Weight</span>
        </div>
        <div className="fi-summary-card">
          <span className="fi-summary-val" style={{ color: "#6366f1" }}>{data.length}</span>
          <span className="fi-summary-label"><Anchor size={13} />Total Harvests</span>
        </div>
      </div>

      <div className="fi-controls">
        <select className="fi-filter" value={filterSY} onChange={e => setFilterSY(e.target.value)}>
          <option value="all">All School Years</option>
          {schoolYears.map(sy => <option key={sy.school_year_id} value={sy.school_year_id}>{sy.year_label}</option>)}
        </select>
      </div>

      <div className="fi-table-card">
        <table className="fi-table">
          <thead>
            <tr>
              <th>Date</th>
              <th>Species</th>
              <th>Weight / Qty</th>
              <th>Amount</th>
              <th>SY</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? <tr><td colSpan="6" style={{textAlign:"center",padding:"40px"}}>Loading...</td></tr> : filtered.length === 0 ? <tr><td colSpan="6" style={{textAlign:"center",padding:"40px"}}>No records found.</td></tr> :
              filtered.map(item => (
                <tr key={item.income_id}>
                  <td>{new Date(item.harvest_date).toLocaleDateString()}</td>
                  <td style={{fontWeight:700}}>{item.fish_type || "—"}</td>
                  <td>{item.quantity_kg}kg</td>
                  <td style={{fontWeight:800, color:"#059669"}}>₱{Number(item.amount || 0).toLocaleString()}</td>
                  <td>{item.school_years?.year_label || "—"}</td>
                  <td>
                    <div className="fi-actions">
                      <button onClick={() => openEdit(item)}><Edit size={14} /></button>
                      <button className="delete" onClick={() => handleDelete(item.income_id)}><Trash2 size={14} /></button>
                    </div>
                  </td>
                </tr>
              ))
            }
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div className="fi-modal-overlay" onClick={e => e.target === e.currentTarget && setModalOpen(false)}>
          <div className="fi-modal">
            <h3 style={{fontWeight:800,marginBottom:16}}>{editing ? "Edit Harvest Log" : "Add Harvest Log"}</h3>
            <form onSubmit={handleSubmit} className="fi-form-grid">
              <div className="fi-field">
                <label>Harvest Date *</label>
                <input type="date" required value={form.harvest_date} onChange={e => setForm({...form, harvest_date: e.target.value})} />
              </div>
              <div className="fi-field">
                <label>Species</label>
                <input type="text" placeholder="e.g., Tilapia, Bangus" value={form.species} onChange={e => setForm({...form, species: e.target.value})} />
              </div>
              <div className="fi-field">
                <label>Total Weight ({form.unit})</label>
                <input type="number" step="0.01" value={form.total_weight} onChange={e => setForm({...form, total_weight: e.target.value})} />
              </div>
              <div className="fi-field">
                <label>Quantity (pcs)</label>
                <input type="number" value={form.quantity} onChange={e => setForm({...form, quantity: e.target.value})} />
              </div>
              <div className="fi-field">
                <label>Total Amount (₱) *</label>
                <input type="number" step="0.01" required value={form.amount} onChange={e => setForm({...form, amount: e.target.value})} />
              </div>
              <div className="fi-field">
                <label>Unit</label>
                <select value={form.unit} onChange={e => setForm({...form, unit: e.target.value})}>
                  <option value="kg">kg</option>
                  <option value="pcs">pcs</option>
                  <option value="tabs">tabs</option>
                </select>
              </div>
              <div className="fi-field">
                <label>School Year</label>
                <select value={form.school_year_id} onChange={e => setForm({...form, school_year_id: e.target.value})}>
                  <option value="">— None —</option>
                  {schoolYears.map(sy => <option key={sy.school_year_id} value={sy.school_year_id}>{sy.year_label}</option>)}
                </select>
              </div>
              <div className="fi-field full">
                <label>Notes</label>
                <textarea rows="2" value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} />
              </div>
              <div className="fi-modal-footer full">
                <button type="button" onClick={() => setModalOpen(false)} style={{padding:"10px 20px",borderRadius:10,border:"1px solid #e2e8f0",background:"#fff",cursor:"pointer"}}>Cancel</button>
                <button type="submit" className="fi-btn-save" disabled={saving}>{saving ? "Saving..." : "Save Log"}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

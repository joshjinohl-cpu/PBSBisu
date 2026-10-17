"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Plus, RefreshCcw, Search } from "lucide-react";
import "../customers/customers.styles.css";

export default function StaffPage() {
  const [staffList, setStaffList] = useState([]);
  const [roles, setRoles] = useState([]); // Added roles state
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");

  const [editModal, setEditModal] = useState(false);
  const [editStaff, setEditStaff] = useState(null);
  const [editRoleId, setEditRoleId] = useState(""); // Changed to roleId
  const [editLoading, setEditLoading] = useState(false);

  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteStaff, setDeleteStaff] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  // Add Staff modal state
  const [addModal, setAddModal] = useState(false);
  const [addLoading, setAddLoading] = useState(false);
  const [addForm, setAddForm] = useState({
    fullname: "",
    email: "",
    password: "",
    role: "staff",
    status: "active",
    phone: "",
  });

  useEffect(() => { 
    fetchRoles();
    fetchStaff(); 
  }, []);

  async function fetchRoles() {
    const { data } = await supabase.from("user_roles").select("*");
    if (data) setRoles(data);
  }

  async function fetchStaff() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("users")
        .select(`
          user_id, fname, mname, lname, ext, email, status, created_at,
          user_roles!inner(user_role_id, role_name)
        `)
        .eq("user_roles.role_name", "staff")
        .not("fname", "is", null)
        .not("email", "is", null);
      if (error) throw error;
      setStaffList((data || []).map(s => ({...s, fullname: [s.fname, s.mname, s.lname, s.ext].filter(Boolean).join(" ")})));
    } catch (error) {
      console.error("Error fetching staff:", error.message);
    } finally {
      setLoading(false);
    }
  }

  function openEditModal(staff) {
    setEditStaff(staff);
    setEditRoleId(staff.user_role_id || "");
    setEditModal(true);
  }

  async function handleEditSave() {
    setEditLoading(true);
    try {
      const { error } = await supabase
        .from("users")
        .update({ user_role_id: editRoleId })
        .eq("user_id", editStaff.user_id);
      if (error) throw error;

      const newRoleName = roles.find(r => r.user_role_id === Number(editRoleId))?.role_name || "";

      if (newRoleName !== "staff") {
        setStaffList((prev) => prev.filter((s) => s.user_id !== editStaff.user_id));
      } else {
        setStaffList((prev) =>
          prev.map((s) =>
            s.user_id === editStaff.user_id 
              ? { ...s, user_role_id: editRoleId, user_roles: { ...s.user_roles, role_name: newRoleName } } 
              : s
          )
        );
      }
      setEditModal(false);
    } catch (error) {
      alert("Error updating role: " + error.message);
    } finally {
      setEditLoading(false);
    }
  }

  function openDeleteModal(staff) {
    setDeleteStaff(staff);
    setDeleteModal(true);
  }

  async function handleDelete() {
    setDeleteLoading(true);
    try {
      const { error } = await supabase
        .from("users")
        .delete()
        .eq("user_id", deleteStaff.user_id);
      if (error) throw error;
      setStaffList((prev) => prev.filter((s) => s.user_id !== deleteStaff.user_id));
      setDeleteModal(false);
    } catch (error) {
      alert("Error deleting staff: " + error.message);
    } finally {
      setDeleteLoading(false);
    }
  }

  // Add Staff handler
  function openAddModal() {
    setAddForm({ fullname: "", email: "", password: "", role: "staff", status: "active", phone: "" });
    setAddModal(true);
  }

  async function handleAddStaff() {
    if (!addForm.fullname || !addForm.email || !addForm.password) {
      alert("Please fill in Full Name, Email, and Password.");
      return;
    }
    setAddLoading(true);
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fname: addForm.fullname.split(' ')[0],
          lname: addForm.fullname.split(' ').slice(1).join(' ') || 'Staff',
          email: addForm.email,
          password: addForm.password,
          userType: addForm.role,
        }),
      });
      const result = await res.json();

      if (!res.ok) {
        alert(result.message || "Failed to create staff account.");
        return;
      }

      // If status needs to be updated (the signup defaults to 'active')
      // Update phone if provided
      if (addForm.phone && result.user?.id) {
        await supabase
          .from("users")
          .update({ contact_number: addForm.phone, status: addForm.status })
          .eq("user_id", result.user.id);
      } else if (addForm.status !== "active" && result.user?.id) {
        await supabase
          .from("users")
          .update({ status: addForm.status })
          .eq("user_id", result.user.id);
      }

      // Refresh staff list
      await fetchStaff();
      setAddModal(false);
    } catch (error) {
      alert("Error creating staff: " + error.message);
    } finally {
      setAddLoading(false);
    }
  }

  const filteredStaff = staffList.filter((staff) => {
    return (
      staff.fullname?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      staff.email?.toLowerCase().includes(searchTerm.toLowerCase())
    );
  });

  if (loading)
    return (
      <div className="loading-state">
        <div className="spinner" />
        <p>Loading staff records…</p>
      </div>
    );

  return (
    <div className="customers-section">
      <div className="customers-header">
        <div>
          <h2 className="customers-title">
            Staff Members
            <span className="count-pill">{filteredStaff.length}</span>
          </h2>
          <p className="customers-subtitle">Manage PBS staff accounts, roles, and system access.</p>
        </div>
        <button className="refresh-btn" onClick={fetchStaff} disabled={loading}>
          <RefreshCcw size={16} className={loading ? "spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="customers-controls">
        <div className="search-box">
          <Search size={18} />
          <input
            type="text"
            placeholder="Search by name or email…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>
        <button className="btn-add-staff" onClick={openAddModal}>
          <Plus size={16} /> Add Staff
        </button>
      </div>

      <div className="table-card">
        {/* TABLE */}
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>Full Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredStaff.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-row">
                    No staff members found.
                  </td>
                </tr>
              ) : (
                filteredStaff.map((staff) => (
                  <tr key={staff.user_id}>
                    <td data-label="Full Name" className="font-semibold">
                      {staff.fullname}
                    </td>
                    <td data-label="Email" className="text-secondary">
                      {staff.email}
                    </td>
                    <td data-label="Role" className="role-cell">
                      <span className={`role-badge role-${staff.user_roles?.role_name?.toLowerCase()}`}>
                        {staff.user_roles?.role_name}
                      </span>
                    </td>
                    <td data-label="Status">
                      <span className={`badge ${
                        staff.status === "active" || !staff.status
                          ? "badge-active"
                          : "badge-inactive"
                      }`}>
                        {staff.status || "active"}
                      </span>
                    </td>
                    <td data-label="Joined" className="text-secondary">
                      {staff.created_at
                        ? new Date(staff.created_at).toLocaleDateString("en-US", {
                            year: "numeric", month: "short", day: "numeric",
                          })
                        : "—"}
                    </td>
                    <td data-label="Actions">
                      <div className="action-buttons">
                        <button className="btn-edit" onClick={() => openEditModal(staff)}>Edit</button>
                        <button className="btn-delete" onClick={() => openDeleteModal(staff)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD STAFF MODAL */}
      {addModal && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="modal-header-row">
              <div>
                <h3 className="modal-title"><Plus size={18} style={{ display: 'inline', verticalAlign: 'middle', marginRight: 6 }} />Add PBS Staff</h3>
                <p className="modal-subtitle">Add a new staff</p>
              </div>
              <button className="modal-close-x" onClick={() => setAddModal(false)}>✕</button>
            </div>

            <div className="modal-form-grid">
              <div className="modal-field">
                <label>Full Name</label>
                <input
                  type="text"
                  placeholder="Enter full name"
                  value={addForm.fullname}
                  onChange={(e) => setAddForm({ ...addForm, fullname: e.target.value })}
                  className="modal-input"
                />
              </div>
              <div className="modal-field">
                <label>Select Role</label>
                <select
                  value={addForm.role}
                  onChange={(e) => setAddForm({ ...addForm, role: e.target.value })}
                  className="modal-select"
                >
                  <option value="staff">Staff</option>
                </select>
              </div>
              <div className="modal-field">
                <label>Email</label>
                <input
                  type="email"
                  placeholder="Enter email address"
                  value={addForm.email}
                  onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                  className="modal-input"
                />
              </div>
              <div className="modal-field">
                <label>Password</label>
                <input
                  type="password"
                  placeholder="Enter password"
                  value={addForm.password}
                  onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                  className="modal-input"
                />
              </div>
              <div className="modal-field">
                <label>Status</label>
                <select
                  value={addForm.status}
                  onChange={(e) => setAddForm({ ...addForm, status: e.target.value })}
                  className="modal-select"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                </select>
              </div>
              <div className="modal-field">
                <label>Phone Number</label>
                <input
                  type="text"
                  placeholder="Enter phone number"
                  value={addForm.phone}
                  onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                  className="modal-input"
                />
              </div>
            </div>

            <div className="modal-note">
              <strong>Note:</strong> Please ensure all staff information is correct before adding.
            </div>

            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setAddModal(false)}>Cancel</button>
              <button className="btn-save btn-add-confirm" onClick={handleAddStaff} disabled={addLoading}>
                {addLoading ? "Adding…" : <><Plus size={14} /> Add Staff</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editModal && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3 className="modal-title">Edit Staff Role</h3>
            <p className="modal-subtitle">
              Updating role for <strong>{editStaff?.fullname}</strong>
            </p>
            <div className="modal-field">
              <label>Select Role</label>
              <select
                value={editRoleId}
                onChange={(e) => setEditRoleId(e.target.value)}
                className="modal-select"
              >
                {roles.filter(r => r.role_name !== 'admin').map(role => (
                  <option key={role.user_role_id} value={role.user_role_id}>
                    {role.role_name.charAt(0).toUpperCase() + role.role_name.slice(1)}
                  </option>
                ))}
              </select>
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setEditModal(false)}>Cancel</button>
              <button className="btn-save" onClick={handleEditSave} disabled={editLoading}>
                {editLoading ? "Saving…" : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE MODAL */}
      {deleteModal && (
        <div className="modal-overlay">
          <div className="modal-box modal-danger">
            <span className="delete-icon">🗑️</span>
            <h3 className="modal-title">Delete Staff Member</h3>
            <p className="modal-subtitle">
               You&apos;re about to permanently remove{" "}
              <strong>{deleteStaff?.fullname}</strong>. This cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setDeleteModal(false)}>Cancel</button>
              <button className="btn-confirm-delete" onClick={handleDelete} disabled={deleteLoading}>
                {deleteLoading ? "Deleting…" : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

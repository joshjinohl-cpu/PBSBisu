"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import "./customers.styles.css"; 

export default function Customers() {
  const [customerList, setCustomerList] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const [editModal, setEditModal] = useState(false);
  const [editCustomer, setEditCustomer] = useState(null);
  const [editRole, setEditRole] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteCustomer, setDeleteCustomer] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  useEffect(() => {
    fetchCustomers();
  }, []);

  async function fetchCustomers() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('users')
        .select('user_id, fullname, email, role, status, created_at') 
        .neq('role', 'admin')
        .not('fullname', 'is', null)
        .not('email', 'is', null);

      if (error) throw error;
      setCustomerList(data || []);
    } catch (error) {
      console.error("Error fetching customers:", error.message);
    } finally {
      setLoading(false);
    }
  }

  function openEditModal(customer) {
    setEditCustomer(customer);
    setEditRole(customer.role || "student");
    setEditModal(true);
  }

  async function handleEditSave() {
    setEditLoading(true);
    try {
      const { error } = await supabase
        .from('users')
        .update({ role: editRole })
        .eq('user_id', editCustomer.user_id);

      if (error) throw error;

      setCustomerList(prev =>
        prev.map(c => c.user_id === editCustomer.user_id ? { ...c, role: editRole } : c)
      );
      setEditModal(false);
    } catch (error) {
      alert("Error updating role: " + error.message);
    } finally {
      setEditLoading(false);
    }
  }

  function openDeleteModal(customer) {
    setDeleteCustomer(customer);
    setDeleteModal(true);
  }

  async function handleDelete() {
    setDeleteLoading(true);
    try {
      const { error } = await supabase
        .from('users')
        .delete()
        .eq('user_id', deleteCustomer.user_id);

      if (error) throw error;

      setCustomerList(prev => prev.filter(c => c.user_id !== deleteCustomer.user_id));
      setDeleteModal(false);
    } catch (error) {
      alert("Error deleting customer: " + error.message);
    } finally {
      setDeleteLoading(false);
    }
  }

  const filteredCustomers = customerList.filter(customer => {
    const matchesSearch = 
      customer.fullname?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === "all" || customer.role?.toLowerCase() === roleFilter.toLowerCase();
    return matchesSearch && matchesRole;
  });

  const uniqueRoles = [...new Set(customerList.map(c => c.role).filter(Boolean))];

  if (loading) return (
    <div className="loading-state">
      <div className="spinner"></div>
      <p>Loading customer records...</p>
    </div>
  );

  return (
    <div className="customers-section">
      <div className="table-card">
        <div className="table-header-top">
          <h2>Registered Customers</h2>
          <div className="header-controls">
            <div className="search-box">
              <svg className="search-icon" xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>
              </svg>
              <input
                type="text"
                placeholder="Search Customer..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="search-input"
              />
            </div>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="role-filter"
            >
              <option value="all">User Type</option>
              {uniqueRoles.map(role => (
                <option key={role} value={role}>{role}</option>
              ))}
            </select>
          </div>
        </div>
        
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>FULL NAME</th>
                <th>EMAIL</th>
                <th>ROLE</th>
                <th>STATUS</th>
                <th>CREATED AT</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-row">
                    No customers found in the system.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer.user_id}>
                    <td data-label="Full Name" className="font-semibold">{customer.fullname}</td>
                    <td data-label="Email" className="text-secondary">{customer.email}</td>
                    <td data-label="Role" className="role-cell">
                      <span className={`role-badge role-${customer.role?.toLowerCase()}`}>
                        {customer.role}
                      </span>
                    </td>
                    <td data-label="Status">
                      <span className={`badge ${customer.status === 'active' || !customer.status ? 'badge-active' : 'badge-inactive'}`}>
                        {customer.status || 'active'}
                      </span>
                    </td>
                    <td data-label="Created At" className="text-secondary">
                      {customer.created_at ? new Date(customer.created_at).toLocaleDateString() : '—'}
                    </td>
                    <td data-label="Actions">
                      <div className="action-buttons">
                        <button className="btn-edit" onClick={() => openEditModal(customer)}>Edit</button>
                        <button className="btn-delete" onClick={() => openDeleteModal(customer)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* EDIT MODAL */}
      {editModal && (
        <div className="modal-overlay">
          <div className="modal-box">
            <h3 className="modal-title">Edit Customer Role</h3>
            <p className="modal-subtitle">Customer: <strong>{editCustomer?.fullname}</strong></p>
            <div className="modal-field">
              <label>Select Role</label>
              <select
                value={editRole}
                onChange={(e) => setEditRole(e.target.value)}
                className="modal-select"
              >
                <option value="student">Student</option>
                <option value="faculty">Faculty</option>
                <option value="external">External Customer</option>
                <option value="staff">Staff</option>
              </select>
            </div>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setEditModal(false)}>Cancel</button>
              <button className="btn-save" onClick={handleEditSave} disabled={editLoading}>
                {editLoading ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE MODAL */}
      {deleteModal && (
        <div className="modal-overlay">
          <div className="modal-box">
            <div className="delete-icon">🗑️</div>
            <h3 className="modal-title">Confirm Delete</h3>
            <p className="modal-subtitle">
              Are you sure you want to delete <strong>{deleteCustomer?.fullname}</strong>? This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setDeleteModal(false)}>Cancel</button>
              <button className="btn-confirm-delete" onClick={handleDelete} disabled={deleteLoading}>
                {deleteLoading ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
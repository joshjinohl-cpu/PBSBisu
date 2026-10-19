"use client";
import { appFetch } from "@/lib/clientAuth";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { authHeaders } from "@/lib/clientAuth";
import { RefreshCcw, Search, Filter, CheckCircle, XCircle, Clock, UserCheck, UserX, Undo2 } from "lucide-react";
import "./customers.styles.css";

export default function Customers() {
  const [customerList, setCustomerList] = useState([]);
  const [roles, setRoles] = useState([]); // Added roles state
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("active"); // active | pending | rejected | deactivated
  const [notification, setNotification] = useState(null); // { type: "success" | "error", message: "" }

  const [editModal, setEditModal] = useState(false);
  const [editCustomer, setEditCustomer] = useState(null);
  const [editRoleId, setEditRoleId] = useState("");
  const [editProfile, setEditProfile] = useState({ studentId: "", department: "", employeeId: "" }); // Added profile state
  const [editLoading, setEditLoading] = useState(false);

  const [deleteModal, setDeleteModal] = useState(false);
  const [deleteCustomer, setDeleteCustomer] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [coursesList, setCoursesList] = useState([]);
  const [departmentsList, setDepartmentsList] = useState([]);

  useEffect(() => { 
    fetchRoles();
    fetchCustomers();
    fetchLookups();
  }, []);

  async function fetchLookups() {
    const [coursesRes, deptsRes] = await Promise.all([
      supabase.from("courses").select("course_id, course_name, college").order("college"),
      supabase.from("departments").select("department_id, department_name").order("department_name"),
    ]);
    if (coursesRes.data) setCoursesList(coursesRes.data);
    if (deptsRes.data) setDepartmentsList(deptsRes.data);
  }

  async function fetchRoles() {
    const { data } = await supabase.from("user_roles").select("*");
    if (data) setRoles(data);
  }

  async function fetchCustomers() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from("users")
        .select(`
          user_id, fname, mname, lname, ext, email, status, deleted_at, created_at,
          user_roles!inner(user_role_id, role_name),
          student_profiles(student_id_number, course_id),
          faculty_profiles(employee_id, department_id)
        `)
        .neq("user_roles.role_name", "admin")
        .neq("user_roles.role_name", "staff")
        .not("fname", "is", null)
        .not("email", "is", null);
      if (error) throw error;
      setCustomerList((data || []).map(c => ({...c, fullname: [c.fname, c.mname, c.lname, c.ext].filter(Boolean).join(" ")})));
    } catch (error) {
      console.error("Error fetching customers:", error.message);
    } finally {
      setLoading(false);
    }
  }

  function openEditModal(customer) {
    const sp = Array.isArray(customer.student_profiles) ? customer.student_profiles[0] : customer.student_profiles;
    const fp = Array.isArray(customer.faculty_profiles) ? customer.faculty_profiles[0] : customer.faculty_profiles;
    setEditCustomer(customer);
    setEditRoleId(customer.user_roles?.user_role_id || "");
    setEditProfile({
      name: customer.fullname,
      email: customer.email,
      role: customer.user_roles?.role_name || "customer",
      studentId: sp?.student_id_number || "",
      courseId: sp?.course_id || "",
      department: fp?.department_id ? departmentsList.find(d => d.department_id === fp.department_id)?.department_name || "" : "",
      employeeId: fp?.employee_id || ""
    });
    setEditModal(true);
  }

  async function handleEditSave() {
    setEditLoading(true);
    try {
      const roleIdNum = editRoleId ? Number(editRoleId) : null;
      const { error } = await supabase
        .from("users")
        .update({ user_role_id: roleIdNum })
        .eq("user_id", editCustomer.user_id);
      if (error) throw error;
      
      const newRoleName = roles.find(r => r.user_role_id.toString() === editRoleId.toString())?.role_name || "";

      // Update role-specific profile
      if (newRoleName === "student") {
        await supabase
          .from("student_profiles")
          .upsert({ 
            user_id: editCustomer.user_id, 
            student_id_number: editProfile.studentId,
            course_id: editProfile.courseId ? Number(editProfile.courseId) : null
          }, { onConflict: 'user_id' });
      } else if (newRoleName === "faculty") {
        let deptId = null;
        if (editProfile.department) {
          const { data: deptData } = await supabase.from('departments').select('department_id').ilike('department_name', editProfile.department).single();
          if (deptData) {
            deptId = deptData.department_id;
          } else {
            const { data: newDept } = await supabase.from('departments').insert([{ department_name: editProfile.department }]).select('department_id').single();
            if (newDept) deptId = newDept.department_id;
          }
        }
        await supabase
          .from("faculty_profiles")
          .upsert({ 
            user_id: editCustomer.user_id, 
            department_id: deptId, 
            employee_id: editProfile.employeeId 
          }, { onConflict: 'user_id' });
      }

      setCustomerList((prev) =>
        prev.map((c) =>
          c.user_id === editCustomer.user_id 
            ? { 
                ...c, 
                user_role_id: roleIdNum, 
                user_roles: { ...c.user_roles, role_name: newRoleName },
                student_profiles: newRoleName === "student" ? { student_id_number: editProfile.studentId, course_id: editProfile.courseId ? Number(editProfile.courseId) : null } : c.student_profiles,
                faculty_profiles: newRoleName === "faculty" ? { department_id: deptId, employee_id: editProfile.employeeId } : c.faculty_profiles
              } 
            : c
        )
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
      if (deleteCustomer.status === "rejected") {
        const response = await appFetch(`/api/admin/customers/${deleteCustomer.user_id}`, {
          method: "DELETE",
          headers: authHeaders(),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error || "Unable to permanently delete customer.");
        setCustomerList((prev) => prev.filter((c) => c.user_id !== deleteCustomer.user_id));
        setNotification({ type: "success", message: "Customer and related credit records permanently deleted." });
      } else {
        const { error } = await supabase
          .from("users")
          .update({ status: "rejected", deleted_at: new Date().toISOString() })
          .eq("user_id", deleteCustomer.user_id);
        if (error) throw error;
        setCustomerList((prev) => prev.map((c) => c.user_id === deleteCustomer.user_id ? { ...c, status: "rejected", deleted_at: new Date().toISOString() } : c));
        setNotification({ type: "success", message: "Customer moved to Deactivated. Their database record and history have been retained." });
      }
      setDeleteModal(false);
    } catch (error) {
      alert("Error processing customer: " + error.message);
    } finally {
      setDeleteLoading(false);
    }
  }

  const filteredCustomers = customerList.filter((customer) => {
    const isDeactivated = Boolean(customer.deleted_at);
    const matchesDeleted = statusFilter === "deactivated" ? isDeactivated : !isDeactivated;
    const matchesSearch =
      customer.fullname?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      customer.email?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole =
      roleFilter === "all" ||
      customer.user_roles?.role_name?.toLowerCase() === roleFilter.toLowerCase();
    const matchesStatus = matchesDeleted && (statusFilter === "deactivated" ||
      statusFilter === "all" ||
      (customer.status || "active").toLowerCase() === statusFilter.toLowerCase());
    return matchesSearch && matchesRole && matchesStatus;
  });

  const pendingCount = customerList.filter(c => c.status === "pending").length;
  const deactivatedCount = customerList.filter(c => c.deleted_at).length;

  const uniqueRoles = roles.map(r => r.role_name).filter(r => r !== 'admin' && r !== 'staff');

  // Auto-dismiss notifications
  useEffect(() => {
    if (notification) {
      const timer = setTimeout(() => setNotification(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [notification]);

  async function handleApprove(customer) {
    try {
      const { error } = await supabase
        .from("users")
        .update({ status: "active" })
        .eq("user_id", customer.user_id);
      if (error) throw error;

      // Update local state
      setCustomerList((prev) =>
        prev.map((c) =>
          c.user_id === customer.user_id ? { ...c, status: "active" } : c
        )
      );

      // Send approval email
      try {
        await appFetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            type: "account_approved",
            customerName: customer.fullname,
            customerEmail: customer.email,
          }),
        });
        setNotification({ type: "success", message: `${customer.fullname}'s account has been approved. An email notification has been sent to ${customer.email}.` });
      } catch (emailErr) {
        // Account approved but email failed
        setNotification({ type: "success", message: `${customer.fullname}'s account has been approved, but the email notification could not be sent.` });
      }
    } catch (error) {
      setNotification({ type: "error", message: "Failed to approve account: " + error.message });
    }
  }

  async function handleReject(customer) {
    if (!window.confirm(`Are you sure you want to reject ${customer.fullname}'s account?`)) return;
    try {
      const { error } = await supabase
        .from("users")
        .update({ status: "rejected" })
        .eq("user_id", customer.user_id);
      if (error) throw error;

      setCustomerList((prev) =>
        prev.map((c) =>
          c.user_id === customer.user_id ? { ...c, status: "rejected" } : c
        )
      );
      setNotification({ type: "success", message: `${customer.fullname}'s account has been rejected.` });
    } catch (error) {
      setNotification({ type: "error", message: "Failed to reject account: " + error.message });
    }
  }

  async function handleBackToPending(customer) {
    try {
      const { error } = await supabase
        .from("users")
        .update({ status: "pending", deleted_at: null })
        .eq("user_id", customer.user_id);
      if (error) throw error;

      setCustomerList((prev) => prev.map((c) =>
        c.user_id === customer.user_id ? { ...c, status: "pending", deleted_at: null } : c
      ));
      setNotification({ type: "success", message: `${customer.fullname}'s account was moved back to Pending Approval.` });
    } catch (error) {
      setNotification({ type: "error", message: "Failed to move account to pending: " + error.message });
    }
  }

  if (loading)
    return (
      <div className="loading-state">
        <div className="spinner" />
        <p>Loading customer records…</p>
      </div>
    );

  return (
    <div className="customers-section">
      {/* NOTIFICATION TOAST */}
      {notification && (
        <div className={`cs-toast cs-toast-${notification.type}`}>
          {notification.type === "success" ? <CheckCircle size={18} /> : <XCircle size={18} />}
          <span>{notification.message}</span>
          <button className="cs-toast-close" onClick={() => setNotification(null)}>&times;</button>
        </div>
      )}

      <div className="customers-header">
        <div>
          <h2 className="customers-title">
            Registered Customers
            <span className="count-pill">{filteredCustomers.length}</span>
          </h2>
          <p className="customers-subtitle">Manage and track all registered users and their roles.</p>
        </div>
        <button className="refresh-btn" onClick={fetchCustomers} disabled={loading}>
          <RefreshCcw size={16} className={loading ? "spin" : ""} />
          Refresh
        </button>
      </div>

      {/* STATUS FILTER TABS */}
      <div className="cs-status-tabs">
        {[
          { key: "active", label: "Active Accounts", icon: <CheckCircle size={14} /> },
          { key: "pending", label: "Pending Approval", icon: <Clock size={14} />, count: pendingCount },
          { key: "rejected", label: "Rejected", icon: <XCircle size={14} /> },
          { key: "deactivated", label: "Deactivated", icon: <XCircle size={14} />, count: deactivatedCount },
        ].map((tab) => (
          <button
            key={tab.key}
            className={`cs-tab-pill ${statusFilter === tab.key ? "cs-tab-active" : ""} ${tab.key === "pending" && pendingCount > 0 ? "cs-tab-pending-highlight" : ""}`}
            onClick={() => setStatusFilter(tab.key)}
          >
            {tab.icon}
            {tab.label}
            {tab.count > 0 && <span className="cs-tab-counter">{tab.count}</span>}
          </button>
        ))}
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
        <div className="filter-group">
          <Filter size={18} />
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="role-filter-select"
          >
            <option value="all">All roles</option>
            {uniqueRoles.map((role) => (
              <option key={role} value={role}>
                {role.charAt(0).toUpperCase() + role.slice(1)}
              </option>
            ))}
          </select>
        </div>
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
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="empty-row">
                    No customers match your search.
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((customer) => (
                  <tr key={customer.user_id} className={customer.status === "pending" ? "cs-row-pending" : ""}>
                    <td data-label="Full Name" className="font-semibold">
                      {customer.fullname}
                    </td>
                    <td data-label="Email" className="text-secondary">
                      {customer.email}
                    </td>
                    <td data-label="Role" className="role-cell">
                      <span className={`role-badge role-${customer.user_roles?.role_name?.toLowerCase()}`}>
                        {customer.user_roles?.role_name}
                      </span>
                      <div className="profile-id-hint" style={{ fontSize: '0.7em', color: "var(--color-text-muted)", marginTop: '4px' }}>
                        {(() => {
                          const sp = Array.isArray(customer.student_profiles) ? customer.student_profiles[0] : customer.student_profiles;
                          const fp = Array.isArray(customer.faculty_profiles) ? customer.faculty_profiles[0] : customer.faculty_profiles;
                          return (
                            <>
                              {customer.user_roles?.role_name === 'student' && (
                                <div>
                                  {sp?.student_id_number && <div>ID: {sp.student_id_number}</div>}
                                  {sp?.course_id && <div>{coursesList.find(c => c.course_id === sp.course_id)?.course_name}</div>}
                                </div>
                              )}
                              {customer.user_roles?.role_name === 'faculty' && (
                                <div className="cs-faculty-info">
                                  {fp?.department_id && <div>Dept: {departmentsList.find(d => d.department_id === fp.department_id)?.department_name}</div>}
                                  {fp?.employee_id && <div>ID: {fp.employee_id}</div>}
                                </div>
                              )}
                            </>
                          );
                        })()}
                      </div>
                    </td>
                    <td data-label="Status">
                      <span className={`badge ${
                        customer.deleted_at
                          ? "badge-inactive"
                          : customer.status === "pending"
                          ? "badge-pending"
                          : customer.status === "rejected"
                            ? "badge-rejected"
                            : customer.status === "active" || !customer.status
                              ? "badge-active"
                              : "badge-inactive"
                      }`}>
                        {customer.deleted_at ? "deactivated" : customer.status || "active"}
                      </span>
                    </td>
                    <td data-label="Joined" className="text-secondary">
                      {customer.created_at
                        ? new Date(customer.created_at).toLocaleDateString("en-US", {
                            year: "numeric", month: "short", day: "numeric",
                          })
                        : "—"}
                    </td>
                    <td data-label="Actions">
                      <div className="action-buttons">
                        {customer.status === "pending" ? (
                          <>
                            <button className="btn-approve" onClick={() => handleApprove(customer)}>
                              <UserCheck size={13} />
                              Approve
                            </button>
                            <button className="btn-reject" onClick={() => handleReject(customer)}>
                              <UserX size={13} />
                              Reject
                            </button>
                          </>
                        ) : (
                          <>
                            {customer.deleted_at || customer.status === "rejected" ? (
                              <button
                                className="btn-edit"
                                onClick={() => handleBackToPending(customer)}
                                title="Back to Pending Account"
                                aria-label={`Move ${customer.fullname} back to pending approval`}
                              >
                                <Undo2 size={14} />
                              </button>
                            ) : (
                              <button className="btn-edit" onClick={() => openEditModal(customer)}>Edit</button>
                            )}
                            {(customer.deleted_at || customer.status === "rejected") && (
                              <button className="btn-delete" onClick={() => openDeleteModal(customer)}>Permanently Delete</button>
                            )}
                            {!customer.deleted_at && customer.status !== "rejected" && (
                              <button className="btn-delete" onClick={() => openDeleteModal(customer)}>Deactivate</button>
                            )}
                          </>
                        )}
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
            <p className="modal-subtitle">
              Updating role for <strong>{editCustomer?.fullname}</strong>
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

            {roles.find(r => r.user_role_id === Number(editRoleId))?.role_name === "student" && (
              <>
                <div className="modal-field">
                  <label>Student ID</label>
                  <input
                    type="text"
                    value={editProfile.studentId}
                    onChange={(e) => setEditProfile({ ...editProfile, studentId: e.target.value })}
                    className="modal-input"
                    placeholder="6-digit ID"
                  />
                </div>
                <div className="modal-field">
                  <label>Course / Program</label>
                  <select
                    value={editProfile.courseId}
                    onChange={(e) => setEditProfile({ ...editProfile, courseId: e.target.value })}
                    className="modal-select"
                  >
                    <option value="">— Select course —</option>
                    {(() => {
                      const grouped = {};
                      coursesList.forEach(c => {
                        if (!grouped[c.college]) grouped[c.college] = [];
                        grouped[c.college].push(c);
                      });
                      return Object.entries(grouped).map(([college, courses]) => (
                        <optgroup key={college} label={college}>
                          {courses.map(c => (
                            <option key={c.course_id} value={c.course_id}>{c.course_name}</option>
                          ))}
                        </optgroup>
                      ));
                    })()}
                  </select>
                </div>
              </>
            )}

            {roles.find(r => r.user_role_id === Number(editRoleId))?.role_name === "faculty" && (
              <>
                <div className="modal-field">
                  <label>Department / Office</label>
                  <select
                    value={editProfile.department}
                    onChange={(e) => setEditProfile({ ...editProfile, department: e.target.value })}
                    className="modal-select"
                  >
                    <option value="">— Select department —</option>
                    {departmentsList.map(d => (
                      <option key={d.department_id} value={d.department_name}>{d.department_name}</option>
                    ))}
                  </select>
                </div>
                <div className="modal-field">
                  <label>Employee ID</label>
                  <input
                    type="text"
                    value={editProfile.employeeId}
                    onChange={(e) => setEditProfile({ ...editProfile, employeeId: e.target.value })}
                    className="modal-input"
                    placeholder="Employee ID"
                  />
                </div>
              </>
            )}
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
            <h3 className="modal-title">{deleteCustomer?.status === "rejected" ? "Permanently Delete Customer" : "Deactivate Customer"}</h3>
            <p className="modal-subtitle">
              {deleteCustomer?.status === "rejected" ? (
                <>Permanently delete <strong>{deleteCustomer?.fullname}</strong>? Their account and credit records will be erased from the database. This cannot be undone.</>
              ) : (
                <>Deactivate <strong>{deleteCustomer?.fullname}</strong>? Their account will be marked rejected, and their credit and order history will be retained.</>
              )}
            </p>
            <div className="modal-actions">
              <button className="btn-cancel" onClick={() => setDeleteModal(false)}>Cancel</button>
              <button className="btn-confirm-delete" onClick={handleDelete} disabled={deleteLoading}>
                {deleteLoading ? (deleteCustomer?.status === "rejected" ? "Deleting permanently…" : "Deactivating…") : (deleteCustomer?.status === "rejected" ? "Permanently Delete" : "Yes, Deactivate")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

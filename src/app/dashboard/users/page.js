"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Pencil, Trash2 } from "lucide-react";
import styles from "./users.styles.css";


export default function Users() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [users, setUsers] = useState([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterRole, setFilterRole] = useState("all");
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);

  // Form state
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "customer",
    status: "active",
    phone: "",
    address: "",
  });

  useEffect(() => {
    const token = localStorage.getItem("token");
    if (!token) {
      router.push("/signin");
      return;
    }

    setUser({ name: "PBS Administrator" });

    // Sample users data - Replace with API call
    setUsers([
      {
        id: 1,
        name: "Juan Dela Cruz",
        email: "juan.delacruz@bisu.edu.ph",
        role: "admin",
        status: "active",
        phone: "+63 912 345 6789",
        address: "Candijay, Bohol",
        joinedDate: "2024-01-15",
        lastActive: "2026-02-10",
      },
      {
        id: 2,
        name: "Maria Santos",
        email: "maria.santos@bisu.edu.ph",
        role: "staff",
        status: "active",
        phone: "+63 923 456 7890",
        address: "Cogtong, Candijay",
        joinedDate: "2024-03-20",
        lastActive: "2026-02-09",
      },
      {
        id: 3,
        name: "Pedro Reyes",
        email: "pedro.reyes@gmail.com",
        role: "customer",
        status: "active",
        phone: "+63 934 567 8901",
        address: "Tagbilaran City, Bohol",
        joinedDate: "2024-05-10",
        lastActive: "2026-02-08",
      },
      {
        id: 4,
        name: "Ana Garcia",
        email: "ana.garcia@yahoo.com",
        role: "customer",
        status: "inactive",
        phone: "+63 945 678 9012",
        address: "Ubay, Bohol",
        joinedDate: "2024-07-05",
        lastActive: "2025-12-15",
      },
      {
        id: 5,
        name: "Carlos Mendoza",
        email: "carlos.m@bisu.edu.ph",
        role: "staff",
        status: "active",
        phone: "+63 956 789 0123",
        address: "Candijay, Bohol",
        joinedDate: "2024-08-12",
        lastActive: "2026-02-10",
      },
    ]);
  }, [router]);

  // Filter users
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = filterRole === "all" || u.role === filterRole;
    return matchesSearch && matchesRole;
  });

  // User stats
  const stats = {
    total: users.length,
    active: users.filter((u) => u.status === "active").length,
    inactive: users.filter((u) => u.status === "inactive").length,
    admins: users.filter((u) => u.role === "admin").length,
    staff: users.filter((u) => u.role === "staff").length,
    customers: users.filter((u) => u.role === "customer").length,
  };

  // Handle form input
  const handleInputChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  // Add user
  const handleAddUser = (e) => {
    e.preventDefault();
    const newUser = {
      id: users.length + 1,
      ...formData,
      joinedDate: new Date().toISOString().split("T")[0],
      lastActive: new Date().toISOString().split("T")[0],
    };
    setUsers([...users, newUser]);
    setShowAddModal(false);
    resetForm();
  };

  // Edit user
  const handleEditUser = (e) => {
    e.preventDefault();
    setUsers(
      users.map((u) => (u.id === selectedUser.id ? { ...u, ...formData } : u))
    );
    setShowEditModal(false);
    setSelectedUser(null);
    resetForm();
  };

  // Delete user
  const handleDeleteUser = (id) => {
    if (confirm("Are you sure you want to delete this user?")) {
      setUsers(users.filter((u) => u.id !== id));
    }
  };

  // Open edit modal
  const openEditModal = (user) => {
    setSelectedUser(user);
    setFormData({
      name: user.name,
      email: user.email,
      role: user.role,
      status: user.status,
      phone: user.phone,
      address: user.address,
    });
    setShowEditModal(true);
  };

  // Reset form
  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      role: "customer",
      status: "active",
      phone: "",
      address: "",
    });
  };

  // Get role badge class
  const getRoleBadge = (role) => {
    const badges = {
      admin: "badge-admin",
      staff: "badge-staff",
      customer: "badge-customer",
    };
    return badges[role] || "badge-customer";
  };

  // Get status badge class
  const getStatusBadge = (status) => {
    return status === "active" ? "badge-active" : "badge-inactive";
  };

  return (
    <>
      {/* Main Content */}
      <main className="usermgmt-main">
        <div className="header-content">
          <div className="header-top">
            <div className="header-text">
              <h1 className="page-title">User Management</h1>
              <p className="page-subtitle">
                Manage all users and their permissions
              </p>
            </div>
            <div className="header-actions">
              <button
                className="btn-primary"
                onClick={() => setShowAddModal(true)}
              >
                <Plus size={18} className="mr-2" />
                Add New User
              </button>
            </div>
          </div>
        </div>
        {/* Filters and Search */}
        <div className="filters-section">
          <div className="search-box">
            <span className="search-icon">
              <Search size={18} />
            </span>
            <input
              type="text"
              placeholder="Search by name or email..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="search-input"
            />
          </div>

          <div className="filter-buttons">
            <button
              className={`filter-btn ${
                filterRole === "all" ? "filter-active" : ""
              }`}
              onClick={() => setFilterRole("all")}
            >
              All Users
            </button>
            <button
              className={`filter-btn ${
                filterRole === "admin" ? "filter-active" : ""
              }`}
              onClick={() => setFilterRole("admin")}
            >
              Admins
            </button>
            <button
              className={`filter-btn ${
                filterRole === "staff" ? "filter-active" : ""
              }`}
              onClick={() => setFilterRole("staff")}
            >
              Staff
            </button>
            <button
              className={`filter-btn ${
                filterRole === "customer" ? "filter-active" : ""
              }`}
              onClick={() => setFilterRole("customer")}
            >
              Customers
            </button>
          </div>
        </div>

        {/* Users Table */}
        <div className="table-container">
          <table className="users-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Contact</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined Date</th>
                <th>Last Active</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.map((user) => (
                <tr key={user.id}>
                  <td>
                    <div className="user-info">
                      <div className="user-avatar">
                        {user.name.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="user-name">{user.name}</div>
                        <div className="user-email">{user.email}</div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div className="contact-info">
                      <div>{user.phone}</div>
                      <div className="user-address">{user.address}</div>
                    </div>
                  </td>
                  <td>
                    <span className={`badge ${getRoleBadge(user.role)}`}>
                      {user.role.toUpperCase()}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${getStatusBadge(user.status)}`}>
                      {user.status.toUpperCase()}
                    </span>
                  </td>
                  <td>{user.joinedDate}</td>
                  <td>{user.lastActive}</td>
                  <td>
                    <div className="action-buttons">
                      <button
                        className="btn-icon btn-edit"
                        onClick={() => openEditModal(user)}
                        title="Edit"
                      >
                        <Pencil size={18} />
                      </button>
                      <button
                        className="btn-icon btn-delete"
                        onClick={() => handleDeleteUser(user.id)}
                        title="Delete"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          {filteredUsers.length === 0 && (
            <div className="no-results">
              <p>No users found matching your criteria.</p>
            </div>
          )}
        </div>
      </main>

      {/* Add User Modal */}
      {showAddModal && (
        <div className="modal-overlay" onClick={() => setShowAddModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Add New User</h2>
              <button
                className="modal-close"
                onClick={() => setShowAddModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleAddUser}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                    placeholder="Enter full name"
                  />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                    placeholder="Enter email address"
                  />
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    placeholder="+63 XXX XXX XXXX"
                  />
                </div>
                <div className="form-group">
                  <label>Role *</label>
                  <select
                    name="role"
                    value={formData.role}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="customer">Customer</option>
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="form-group full-width">
                  <label>Address</label>
                  <input
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                    placeholder="Enter address"
                  />
                </div>
                <div className="form-group">
                  <label>Status *</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowAddModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Add User
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && (
        <div className="modal-overlay" onClick={() => setShowEditModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2>Edit User</h2>
              <button
                className="modal-close"
                onClick={() => setShowEditModal(false)}
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleEditUser}>
              <div className="form-grid">
                <div className="form-group">
                  <label>Full Name *</label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Email *</label>
                  <input
                    type="email"
                    name="email"
                    value={formData.email}
                    onChange={handleInputChange}
                    required
                  />
                </div>
                <div className="form-group">
                  <label>Phone</label>
                  <input
                    type="tel"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                  />
                </div>
                <div className="form-group">
                  <label>Role *</label>
                  <select
                    name="role"
                    value={formData.role}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="customer">Customer</option>
                    <option value="staff">Staff</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>
                <div className="form-group full-width">
                  <label>Address</label>
                  <input
                    type="text"
                    name="address"
                    value={formData.address}
                    onChange={handleInputChange}
                  />
                </div>
                <div className="form-group">
                  <label>Status *</label>
                  <select
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                    required
                  >
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-secondary"
                  onClick={() => setShowEditModal(false)}
                >
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}

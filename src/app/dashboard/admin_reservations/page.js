"use client";
import { appFetch } from "@/lib/clientAuth";

import { authHeaders } from "@/lib/clientAuth";
import { useState } from "react";
import { useReservations } from "@/hooks/useReservations";
import { useResourceMutation } from "@/hooks/useResourceQuery";
import { queryKeys } from "@/lib/queryKeys";
import { 
  CheckCircle2, XCircle, Clock, Package, 
  User, Calendar, RefreshCcw, Search,
  Filter, MoreVertical, ShoppingBag, Banknote, Trash2
} from "lucide-react";
import "./admin_reservations.styles.css";

export default function AdminReservations() {
  const { data: reservations = [], isLoading: loading, error, refetch: fetchReservations } = useReservations();
  const [filterStatus, setFilterStatus] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [scheduleReservation, setScheduleReservation] = useState(null);
  const [pickupSchedule, setPickupSchedule] = useState("");

  const updateMutation = useResourceMutation(async ({ id, payload }) => {
    const res = await appFetch(`/api/admin/reservations/${id}`, {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error((await res.json()).error || "Update failed");
    return res.json();
  }, [queryKeys.reservations, ["orders"]]);
  const deleteMutation = useResourceMutation(async (id) => {
    const res = await appFetch(`/api/admin/reservations/${id}`, { method: "DELETE", headers: authHeaders() });
    if (!res.ok) throw new Error((await res.json()).error || "Delete failed");
    return id;
  }, [queryKeys.reservations]);

  const updateReservation = async (id, payload) => {
    try {
      await updateMutation.mutateAsync({ id, payload });
      return true;
    } catch (err) {
      console.error("Error updating reservation:", err);
      window.alert(err.message);
      return false;
    }
  };

  const updateStatus = async (id, newStatus) => {
    if (newStatus === "approved") {
      const reservation = reservations.find(r => r.reservation_id === id);
      setScheduleReservation(reservation || null);
      setPickupSchedule("");
    } else if (newStatus === "claimed") {
      // Auto-set payment to Paid when marking as claimed
      updateReservation(id, { status: newStatus, payment_status: "Paid" });
    } else {
      updateReservation(id, { status: newStatus });
    }
  };

  const confirmApproval = async (event) => {
    event.preventDefault();
    if (!scheduleReservation || !pickupSchedule) return;
    const reservation = scheduleReservation;
    const schedule = new Date(pickupSchedule).toISOString();
    if (!await updateReservation(reservation.reservation_id, { status: "approved", admin_schedule: schedule })) return;
    setScheduleReservation(null);
    if (reservation.users?.email) {
      const formattedSchedule = new Date(schedule).toLocaleString("en-PH", {
        dateStyle: "full", timeStyle: "short", timeZone: "Asia/Manila",
      });
      appFetch("/api/send-email", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify({
          type: "fish_request",
          userId: reservation.user_id,
          customerName: reservation.users?.fullname || "Customer",
          productName: reservation.products?.product_name || "Fish",
          quantity: reservation.quantity,
          pickupSchedule: formattedSchedule,
          directEmail: reservation.users.email,
        }),
      }).catch(err => console.error("Email notification failed:", err));
    }
  };

  const formatPickupSchedule = (value) => {
    if (!value) return "Not scheduled";
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? value
      : date.toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
  };
  const togglePayment = (id, current) => updateReservation(id, { payment_status: current === 'Paid' ? 'Pending' : 'Paid' });

  const deleteReservation = async (id) => {
    if (!window.confirm("Move this reservation to trash?")) return;
    try {
      await deleteMutation.mutateAsync(id);
    } catch (err) {
      console.error("Error deleting reservation:", err);
      window.alert(err.message);
    }
  };

  const filtered = reservations.filter(res => {
    const matchesStatus = filterStatus === "all" || res.status === filterStatus;
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = 
      res.users?.fullname?.toLowerCase().includes(searchLower) ||
      res.products?.product_name?.toLowerCase().includes(searchLower);
    return matchesStatus && matchesSearch;
  });

  const getStatusIcon = (status) => {
    switch (status) {
      case 'approved': return <CheckCircle2 size={14} className="icon-approved" />;
      case 'rejected': return <XCircle size={14} className="icon-rejected" />;
      case 'claimed':  return <ShoppingBag size={14} className="icon-claimed" />;
      default:         return <Clock size={14} className="icon-pending" />;
    }
  };

  return (
    <div className="admin-res-container">
      <div className="admin-res-header">
        <div>
          <h2 className="admin-res-title">Manage Reservations</h2>
          <p className="admin-res-subtitle">Approve or track harvest pre-orders from customers.</p>
        </div>
        <button className="refresh-btn" onClick={fetchReservations} disabled={loading}>
          <RefreshCcw size={16} className={loading ? "spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="admin-res-controls">
        <div className="search-box">
          <Search size={18} />
          <input 
            type="text" 
            aria-label="Search reservations by customer or product"
            placeholder="Search by customer or product..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <Filter size={18} />
          <select aria-label="Filter reservations by status" value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="all">All Status</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="claimed">Claimed</option>
            <option value="rejected">Rejected</option>
          </select>
        </div>
      </div>

      <div className="admin-res-table-wrapper">
        <table className="admin-res-table">
          <thead>
            <tr>
              <th>Customer</th>
              <th>Product</th>
              <th>Quantity</th>
               <th>Pickup Date</th>
               <th>Payment</th>
               <th>Status</th>
               <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan="7" className="td-loading">Loading data...</td></tr>
            ) : error ? (
              <tr><td colSpan="7" className="td-empty" role="alert">Could not load reservations. <button type="button" onClick={() => fetchReservations()}>Retry</button></td></tr>
            ) : filtered.length === 0 ? (
              <tr><td colSpan="7" className="td-empty">No reservations found.</td></tr>
            ) : (
              filtered.map((res) => (
                <tr key={res.reservation_id}>
                  <td data-label="Customer">
                    <div className="td-user">
                      <div className="td-avatar"><User size={14} /></div>
                      <div>
                        <div className="td-name">{res.users?.fullname || 'Unknown'}</div>
                        <div className="td-email">{res.users?.email}</div>
                      </div>
                    </div>
                  </td>
                  <td data-label="Product">
                    <div className="td-product">
                      <Package size={14} />
                      {res.products?.product_name}
                    </div>
                  </td>
                  <td data-label="Quantity">{res.quantity} {res.products?.unit}</td>
                  <td data-label="Pickup Date">
                    <div className="td-date">
                      <Calendar size={14} />
                      {res.status === "approved" || res.status === "claimed"
                        ? formatPickupSchedule(res.admin_schedule)
                        : "Set after approval"}
                    </div>
                  </td>
                   <td data-label="Payment">
                    <button
                      type="button"
                      className={`td-payment-toggle ${(res.status?.toLowerCase() === 'claimed' || res.payment_status === 'Paid') ? 'paid' : 'unpaid'}`}
                      onClick={() => togglePayment(res.reservation_id, res.payment_status)}
                      aria-label={`Update payment status for ${res.users?.fullname || 'customer'}`}
                    >
                      <Banknote size={14} />
                      {res.status?.toLowerCase() === 'claimed' ? 'Paid' : (res.payment_status === 'Paid' ? 'Paid' : 'Unpaid')}
                    </button>
                  </td>
                  <td data-label="Status">
                    <span className={`status-pill ${res.status}`}>
                      {getStatusIcon(res.status)}
                      {res.status}
                    </span>
                  </td>
                  <td data-label="Actions">
                    <div className="td-actions">
                      {res.status === 'pending' && (
                        <>
                          <button className="action-btn approve" onClick={() => updateStatus(res.reservation_id, 'approved')}>Approve</button>
                          <button className="action-btn reject" onClick={() => updateStatus(res.reservation_id, 'rejected')}>Reject</button>
                        </>
                      )}
                      {res.status === 'approved' && (
                        <button className="action-btn claim" onClick={() => updateStatus(res.reservation_id, 'claimed')}>Mark Claimed</button>
                      )}
                      <button className="action-dots" onClick={() => deleteReservation(res.reservation_id)} title="Delete Reservation" aria-label={`Delete reservation for ${res.users?.fullname || 'customer'}`}>
                        <Trash2 size={16} color="#ef4444" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {scheduleReservation && (
        <div className="pickup-schedule-overlay" onClick={() => setScheduleReservation(null)}>
          <form className="pickup-schedule-modal" onSubmit={confirmApproval} onClick={(event) => event.stopPropagation()}>
            <h3>Approve Reservation</h3>
            <p>Choose the pickup date and time for {scheduleReservation.users?.fullname || "this customer"}.</p>
            <label htmlFor="reservation-pickup-schedule">Pickup date and time</label>
            <input
              id="reservation-pickup-schedule"
              type="datetime-local"
              value={pickupSchedule}
              onChange={(event) => setPickupSchedule(event.target.value)}
              required
            />
            <div className="pickup-schedule-actions">
              <button type="button" onClick={() => setScheduleReservation(null)}>Cancel</button>
              <button type="submit" disabled={!pickupSchedule || updateMutation.isPending}>Approve & Set Pickup</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

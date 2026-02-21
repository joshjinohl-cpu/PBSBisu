"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import "./customers.styles.css"; 

export default function Customers() {
  const [customerList, setCustomerList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchCustomers();
  }, []);

  async function fetchCustomers() {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('users')
        .select('user_id, fullname, email, role, status') 
        .neq('role', 'admin'); 

      if (error) throw error;
      setCustomerList(data || []);
    } catch (error) {
      console.error("Error fetching customers:", error.message);
    } finally {
      setLoading(false);
    }
  }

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
          <span className="count-badge">{customerList.length} Total</span>
        </div>
        
        <div className="table-container">
          <table className="custom-table">
            <thead>
              <tr>
                <th>NAME</th>
                <th>EMAIL</th>
                <th>ROLE</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {customerList.length === 0 ? (
                <tr>
                  <td colSpan="4" className="empty-row">
                    No customers found in the system.
                  </td>
                </tr>
              ) : (
                customerList.map((customer) => (
                  <tr key={customer.user_id}>
                    <td className="font-semibold">{customer.fullname}</td>
                    <td className="text-secondary">{customer.email}</td>
                    <td className="role-cell">
                      <span className="role-text">{customer.role}</span>
                    </td>
                    <td>
                      <span className={`badge ${customer.status === 'active' || !customer.status ? 'badge-active' : 'badge-inactive'}`}>
                        {customer.status || 'Active'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
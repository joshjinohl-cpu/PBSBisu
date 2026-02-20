"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import "./customers.styles.css"; 

export default function Customers() {
  const [customerList, setCustomerList] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchUsersAsCustomers() {
      // FIX: Tinanggal ang 'created_at' dahil wala ito sa iyong table
      // FIX: Ginamit ang tamang column names base sa iyong schema
      const { data, error } = await supabase
        .from('users')
        .select('user_id, fullname, email, role, status') 
        .neq('role', 'admin'); // Ipakita lang ang mga customers, hindi ang admin

      if (!error) {
        setCustomerList(data);
      } else {
        console.error("Error fetching:", error.message);
      }
      setLoading(false);
    }
    fetchUsersAsCustomers();
  }, []);

  if (loading) return <div className="loading-state">Loading records...</div>;

  return (
    <div className="customers-section">
      <div className="table-card">
        <div className="table-header-top">
          <h2>Registered Customers</h2>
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
                  <td colSpan="4" style={{textAlign: 'center', padding: '40px', color: '#64748b'}}>
                    No customers found. Try registering a new account.
                  </td>
                </tr>
              ) : (
                customerList.map((customer) => (
                  <tr key={customer.user_id}>
                    <td className="font-semibold">{customer.fullname}</td>
                    <td className="text-secondary">{customer.email}</td>
                    <td className="capitalize">{customer.role}</td>
                    <td>
                      <span className={`badge ${customer.status === 'active' ? 'badge-active' : 'badge-inactive'}`}>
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
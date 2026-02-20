"use client";
import Link from 'next/link';
import { CheckCircle } from 'lucide-react';

export default function SuccessPage() {
  return (
    <div style={{ textAlign: 'center', padding: '100px 20px' }}>
      <CheckCircle size={80} color="#22c55e" style={{ margin: '0 auto' }} />
      <h1 style={{ fontSize: '2rem', marginTop: '20px' }}>Thank you for your Order!</h1>
      <p>We are now preparing your fresh fish.</p>
      
      <div style={{ marginTop: '30px' }}>
        <Link href="/dashboard/orders" style={{ 
          padding: '10px 20px', 
          background: '#3b82f6', 
          color: 'white', 
          borderRadius: '8px',
          textDecoration: 'none',
          marginRight: '15px'
        }}>
          View Orders
        </Link>
        
        <Link href="/catalog" style={{ color: '#3b82f6' }}>
          Back to Store
        </Link>
      </div>
    </div>
  );
}
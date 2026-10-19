"use client";
import { appFetch } from "@/lib/clientAuth";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { authHeaders } from "@/lib/clientAuth";

export default function AuthCallback() {
  const router = useRouter();
  const [status, setStatus] = useState("Authenticating with Google...");
  const [showReservationSuccessModal, setShowReservationSuccessModal] = useState(false);
  const [reservationSuccessData, setReservationSuccessData] = useState(null);
  const [showIncompleteProfileModal, setShowIncompleteProfileModal] = useState(false);

  useEffect(() => {
    const handleGoogleCallback = async () => {
      try {
        // Wait for Supabase client to process the URL fragments and get the session
        const { data: { session }, error } = await supabase.auth.getSession();
        
        if (error) {
          throw error;
        }

        if (!session) {
          // Sometimes getSession takes a moment to initialize from URL on slow devices.
          // supabase.auth.onAuthStateChange will catch it if it's delayed.
          return;
        }

        setStatus("Syncing profile...");

        // Send the Google user details to our custom backend to sync with the 'users' table
        const res = await appFetch("/api/auth/google-sync", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${session.access_token}`
          }
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.message || "Failed to sync profile");
        }

        // Successfully synced, save custom JWT and user info
        localStorage.setItem("token", data.token);
        localStorage.setItem("userRole", data.role);
        localStorage.setItem("user_id", data.user?.id || "");
        localStorage.setItem("user", JSON.stringify({
          user_id: data.user?.id,
          id:      data.user?.id,
          fullname: data.user?.fullname,
          name:    data.user?.fullname,
          email:   data.user?.email,
          role:    data.role,
          user_role_id: data.user?.user_role_id,
        }));

        // Check for pending reservation
        const pendingRes = localStorage.getItem("pending_reservation");
        if (pendingRes) {
          try {
            const resData = JSON.parse(pendingRes);
            const address = data.user?.address;
            const contact = data.user?.contact_number;
            
            if (address && address.trim() !== '' && contact && contact.trim() !== '') {
               const reservationPayload = {
                 user_id: data.user?.id,
                 product_id: resData.product_id,
                 quantity: resData.quantity,
                 pickup_date: resData.pickup_date,
               };
               
               const resReq = await appFetch("/api/reservations", {
                 method: "POST",
                 headers: authHeaders({ "Content-Type": "application/json" }),
                 body: JSON.stringify(reservationPayload)
               });
               
               if (resReq.ok) {
                 localStorage.removeItem("pending_reservation");
                 setReservationSuccessData(resData);
                 setShowReservationSuccessModal(true);
                 setStatus("Reservation created! Please wait...");
                 return; // Skip normal redirect and let the modal handle it
               }
            } else {
               setShowIncompleteProfileModal(true);
               setStatus("Profile completing required...");
               return; // show modal instead of redirecting
            }
          } catch(e) {}
        }

        setStatus("Success! Redirecting...");

        // Redirect admin/staff to Overview, others to Home
        if (data.role === "admin" || data.role === "staff") {
          window.location.href = "/dashboard?tab=Overview";
        } else {
          window.location.href = "/dashboard?tab=Home";
        }

      } catch (err) {
        console.error("Callback error:", err);
        setStatus(`Authentication failed: ${err.message}`);
        setTimeout(() => {
          router.push("/signin");
        }, 3000);
      }
    };

    // Attempt immediately in case session is ready
    handleGoogleCallback();

    // Listen for state change in case it's delayed
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_IN' && session) {
        handleGoogleCallback();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, [router]);

  return (
    <div style={{
      display: 'flex', 
      flexDirection: 'column', 
      alignItems: 'center', 
      justifyContent: 'center', 
      minHeight: '100vh',
      backgroundColor: "var(--color-surface-muted)",
      fontFamily: 'system-ui, sans-serif'
    }}>
      <div className="spinner" style={{
        width: '40px',
        height: '40px',
        border: "4px solid var(--color-border)",
        borderTop: '4px solid #667eea',
        borderRadius: '50%',
        animation: 'spin 1s linear infinite',
        marginBottom: '20px'
      }}></div>
      <h2 style={{ color: "var(--color-text)", fontSize: '18px', fontWeight: '600' }}>{status}</h2>
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }
      `}} />
      {showReservationSuccessModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          backgroundColor: 'rgba(0, 0, 0, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000,
          animation: 'fadeIn 0.3s ease-out'
        }}>
          <div style={{
            backgroundColor: "var(--color-surface)", padding: '2.5rem 2rem', borderRadius: '1rem',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            maxWidth: '400px', width: '90%', textAlign: 'center',
            transform: 'scale(1)', animation: 'slideUp 0.3s ease-out'
          }}>
            <div style={{
              width: '64px', height: '64px', borderRadius: '50%', backgroundColor: "var(--color-success-surface)",
              display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 1.5rem'
            }}>
              <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="var(--color-success)" strokeWidth="2.5">
                <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', color: "var(--color-text)", fontWeight: 'bold' }}>
              Reservation Successful!
            </h3>
            <p style={{ color: "var(--color-text-muted)", lineHeight: '1.5', margin: '0 0 1.5rem', fontSize: '0.95rem' }}>
              Your reservation for <strong>{reservationSuccessData?.title || 'the item'}</strong> has been successfully placed. Wait for approval in your dashboard!
            </p>
            <button
              onClick={() => {
                setShowReservationSuccessModal(false);
                const role = localStorage.getItem("userRole") || "student";
                if (role === "admin" || role === "staff") {
                  window.location.href = "/dashboard?tab=Overview";
                } else {
                  window.location.href = "/dashboard?tab=Home";
                }
              }}
              style={{
                width: '100%', padding: '0.75rem', backgroundColor: '#F59E0B', color: 'white',
                border: 'none', borderRadius: '0.5rem', fontSize: '1rem', fontWeight: 'bold',
                cursor: 'pointer', transition: 'background-color 0.2s', boxShadow: '0 4px 6px rgba(245, 158, 11, 0.2)'
              }}
              onMouseOver={(e) => e.target.style.backgroundColor = '#D97706'}
              onMouseOut={(e) => e.target.style.backgroundColor = '#F59E0B'}
            >
              Continue to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Incomplete Profile Modal for Reservation */}
      {showIncompleteProfileModal && (
        <div style={{
          position: 'fixed', top: 0, left: 0, width: '100%', height: '100%',
          backgroundColor: 'rgba(0, 0, 0, 0.5)', backdropFilter: 'blur(4px)',
          display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 1000,
          animation: 'fadeIn 0.3s ease-out'
        }}>
          <div style={{
            backgroundColor: "var(--color-surface)", padding: '2.5rem 2rem', borderRadius: '1rem',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.1), 0 10px 10px -5px rgba(0, 0, 0, 0.04)',
            maxWidth: '400px', width: '90%', textAlign: 'center',
            transform: 'scale(1)', animation: 'slideUp 0.3s ease-out'
          }}>
            <div style={{
               width: '64px', height: '64px', borderRadius: '50%', backgroundColor: "var(--color-warning-surface)",
               display: 'flex', justifyContent: 'center', alignItems: 'center', margin: '0 auto 1.5rem',
               color: "var(--color-warning)"
            }}>
              <svg width="32" height="32" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
                 <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h3 style={{ margin: '0 0 0.5rem', fontSize: '1.25rem', color: "var(--color-text)", fontWeight: 'bold' }}>
              We Need More Info!
            </h3>
            <p style={{ color: "var(--color-text-muted)", lineHeight: '1.5', margin: '0 0 1.5rem', fontSize: '0.95rem' }}>
               Please fill up your complete contact information and address before we can process your reservation. We&apos;ll direct you to the Settings page now.
            </p>
            <button
              onClick={() => {
                setShowIncompleteProfileModal(false);
                window.location.href = "/dashboard?openSettings=true";
              }}
              style={{
                width: '100%', padding: '0.75rem', backgroundColor: '#F59E0B', color: 'white',
                border: 'none', borderRadius: '0.5rem', fontSize: '1rem', fontWeight: 'bold',
                cursor: 'pointer', transition: 'background-color 0.2s', boxShadow: '0 4px 6px rgba(245, 158, 11, 0.2)'
              }}
              onMouseOver={(e) => e.target.style.backgroundColor = '#D97706'}
              onMouseOut={(e) => e.target.style.backgroundColor = '#F59E0B'}
            >
              Okay
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

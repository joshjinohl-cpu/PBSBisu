"use client";
import { appFetch } from "@/lib/clientAuth";

import { authHeaders } from "@/lib/clientAuth";
import React, { useCallback, useEffect, useState } from "react";
import { Star, X, Send, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import "./rating-popup.styles.css";

/**
 * RatingPopup — Automatically detects unrated paid orders & claimed reservations
 * and prompts the customer to leave a rating when they open their dashboard.
 */
export default function RatingPopup({ userId }) {
  const [pendingItems, setPendingItems] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [stars, setStars] = useState(0);
  const [hoverStars, setHoverStars] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const checkUnratedItems = useCallback(async () => {
    try {
      // 1. Fetch all ratings by this user to know what's already rated
      const { data: existingRatings } = await supabase
        .from("ratings")
        .select("order_id, service_inquiry_id")
        .eq("user_id", userId);

      const ratedOrderIds = new Set((existingRatings || []).filter(r => r.order_id).map(r => r.order_id));
      const ratedInquiryIds = new Set((existingRatings || []).filter(r => r.service_inquiry_id).map(r => r.service_inquiry_id));

      const items = [];

      // 2. Fetch paid orders (status_type_id 14 or 15 = paid/delivered)
      const { data: paidOrders } = await supabase
        .from("orders")
        .select("order_id, total_amount, order_date")
        .eq("user_id", userId)
        .in("status_type_id", [14, 15])
        .order("order_date", { ascending: false })
        .limit(10);

      if (paidOrders) {
        for (const o of paidOrders) {
          if (!ratedOrderIds.has(o.order_id)) {
            items.push({
              type: "order",
              id: o.order_id,
              name: "Your Order",
              amount: o.total_amount,
              date: o.order_date,
            });
          }
        }
      }

      // 3. Fetch completed service inquiries. Status is normalized in status_types.
      const { data: completedInquiries } = await supabase
        .from("service_inquiries")
        .select("id, auxiliary_services(name), created_at")
        .eq("user_id", userId)
        .eq("status_type_id", 6)
        .order("created_at", { ascending: false })
        .limit(10);

      if (completedInquiries) {
        for (const inq of completedInquiries) {
          if (!ratedInquiryIds.has(inq.id)) {
            items.push({
              type: "inquiry",
              id: inq.id,
              name: inq.auxiliary_services?.name || "Service Inquiry",
              amount: null,
              date: inq.created_at,
            });
          }
        }
      }

      // Check session dismissals (only show once per login session)
      const dismissedKey = `rating_dismissed_${userId}`;
      const wasDismissed = sessionStorage.getItem(dismissedKey);

      if (items.length > 0 && !wasDismissed) {
        setPendingItems(items);
      }
    } catch (err) {
      console.error("Error checking unrated items:", err);
    }
  }, [userId]);

  useEffect(() => {
    if (!userId) return;
    checkUnratedItems();
  }, [userId, checkUnratedItems]);

  const currentItem = pendingItems[currentIndex];

  const handleSubmit = async () => {
    if (stars === 0 || !currentItem) return;
    setSubmitting(true);

    try {
      const payload = {
        user_id: userId,
        stars,
        comment,
      };

      if (currentItem.type === "inquiry") {
        payload.service_inquiry_id = currentItem.id;
      } else {
        payload.order_id = currentItem.id;
      }

      const res = await appFetch("/api/ratings", {
        method: "POST",
        headers: authHeaders({ "Content-Type": "application/json" }),
        body: JSON.stringify(payload),
      });

      if (res.ok || res.status === 409) {
        setSubmitted(true);
        setTimeout(() => {
          // Move to next item or close
          if (currentIndex < pendingItems.length - 1) {
            setCurrentIndex(prev => prev + 1);
            setStars(0);
            setHoverStars(0);
            setComment("");
            setSubmitted(false);
          } else {
            handleDismiss();
          }
        }, 1500);
      }
    } catch (err) {
      console.error("Error submitting rating:", err);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    const dismissedKey = `rating_dismissed_${userId}`;
    sessionStorage.setItem(dismissedKey, "true");
  };

  const handleSkip = () => {
    if (currentIndex < pendingItems.length - 1) {
      setCurrentIndex(prev => prev + 1);
      setStars(0);
      setHoverStars(0);
      setComment("");
    } else {
      handleDismiss();
    }
  };

  // Don't show if no items or dismissed
  if (dismissed || !currentItem) return null;

  const starLabels = ["", "Poor", "Fair", "Good", "Very Good", "Excellent"];

  return (
    <div className="rating-popup-overlay" onClick={handleDismiss}>
      <div className="rating-popup-modal" onClick={(e) => e.stopPropagation()}>
        {/* Close button */}
        <button className="rating-popup-close" onClick={handleDismiss}>
          <X size={20} />
        </button>

        {submitted ? (
          /* Success state */
          <div className="rating-popup-success">
            <div className="rating-success-icon">
              <Sparkles size={40} />
            </div>
            <h3>Thank You! 🎉</h3>
            <p>Your feedback helps us improve our services.</p>
          </div>
        ) : (
          /* Rating form */
          <>
            <div className="rating-popup-header">
              <div className="rating-popup-emoji">⭐</div>
              <h3>Rate Your Experience</h3>
              <p className="rating-popup-subtitle">
                How was your experience with <strong>{currentItem.name}</strong>?
              </p>
              {pendingItems.length > 1 && (
                <span className="rating-popup-counter">
                  {currentIndex + 1} of {pendingItems.length}
                </span>
              )}
            </div>

            {/* Star selector */}
            <div className="rating-popup-stars">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  className={`rating-star-btn ${s <= (hoverStars || stars) ? "active" : ""}`}
                  onMouseEnter={() => setHoverStars(s)}
                  onMouseLeave={() => setHoverStars(0)}
                  onClick={() => setStars(s)}
                >
                  <Star
                    size={36}
                    fill={s <= (hoverStars || stars) ? "currentColor" : "none"}
                  />
                </button>
              ))}
            </div>
            {(hoverStars || stars) > 0 && (
              <p className="rating-star-label">{starLabels[hoverStars || stars]}</p>
            )}

            {/* Comment */}
            <textarea
              className="rating-popup-comment"
              placeholder="Share your experience (optional)..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
            />

            {/* Actions */}
            <div className="rating-popup-actions">
              <button 
                className="rating-popup-skip" 
                onClick={handleSkip}
              >
                Skip
              </button>
              <button
                className="rating-popup-submit"
                onClick={handleSubmit}
                disabled={stars === 0 || submitting}
              >
                <Send size={16} />
                {submitting ? "Sending..." : "Submit Rating"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

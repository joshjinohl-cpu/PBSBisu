"use client";
import { appFetch } from "@/lib/clientAuth";

import { useEffect, useState } from "react";
import { Star } from "lucide-react";

export default function CustomerRatings() {
  const [ratings, setRatings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [visibleCount, setVisibleCount] = useState(5);

  useEffect(() => {
    async function fetchRatings() {
      try {
        const response = await appFetch("/api/ratings");
        if (response.ok) {
          const data = await response.json();
          // Filter to show only good ratings or all of them. Assuming we show all or just >= 4 stars.
          const goodRatings = data.filter((r) => r.stars >= 4);
          setRatings(goodRatings);
        }
      } catch (err) {
        console.error("Failed to fetch ratings:", err);
      } finally {
        setLoading(false);
      }
    }
    fetchRatings();
  }, []);

  if (loading) return null;
  if (ratings.length === 0) return null;

  const handleShowMore = () => {
    setVisibleCount(ratings.length);
  };

  const visibleRatings = ratings.slice(0, visibleCount);

  return (
    <section className="customer-ratings-section" id="reviews">
      <div className="cr-container">
        <div className="cr-header">
          <h2 className="cr-title">What Our Customers Say</h2>
          <p className="cr-subtitle">Real feedback from our valued BISU community.</p>
        </div>

        <div className="cr-grid">
          {visibleRatings.map((rating) => (
            <div key={rating.id} className="cr-card">
              <div className="cr-stars">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    size={16}
                    className={i < rating.stars ? "star-filled" : "star-empty"}
                  />
                ))}
              </div>
               <p className="cr-comment">&quot;{rating.comment || "Great service!"}&quot;</p>
              <div className="cr-author">
                - {rating.users ? `${rating.users.fname} ${rating.users.lname}` : "Anonymous"}
              </div>
            </div>
          ))}
        </div>

        {ratings.length > visibleCount && (
          <div className="cr-actions">
            <button className="btn-show-more" onClick={handleShowMore}>
              Show More Reviews
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

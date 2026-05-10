import React, { useState, useEffect } from 'react'
import Link from 'next/link';
import { X, Code } from "lucide-react";
import '../app/globals.css';
import '../app/page.styles.css';

function Footer() {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [currentSlide, setCurrentSlide] = useState(0);

  const developers = [
    { id: 1, img: "abcd.jfif", role: "Team Leader", name: "Member 1" },
    { id: 2, img: "abc.jfif", role: "Team Member", name: "Member 2" },
    { id: 3, img: "abcde.jfif", role: "Team Member", name: "Member 3" },
    { id: 4, img: "ab.jfif", role: "Team Member", name: "Member 4" },
    { id: 5, img: "abcdef.jfif", role: "Team Member", name: "Member 5" }
  ];

  const nextSlide = () => {
    setCurrentSlide((prev) => (prev + 1) % developers.length);
  };

  useEffect(() => {
    if (isModalOpen) {
      const timer = setInterval(nextSlide, 5000);
      return () => clearInterval(timer);
    }
  }, [isModalOpen]);

  return (
    <>
    {/* Footer */}
    <footer className="footer">
        <div className="footer-container">
          <div className="footer-section">
            <h3 className="footer-title">PBS - BISU Candijay</h3>
            <p className="footer-description">
              Production and Business Services Unit. Providing quality products and services to the BISU community and beyond.
            </p>
          </div>

          <div className="footer-section">
            <h4 className="footer-heading">Quick Links</h4>
            <ul className="footer-links">
              <li><Link href="/catalog">Catalog</Link></li>
              <li><Link href="/track-order">Track Order</Link></li>
              <li><Link href="/about">About Us</Link></li>
              <li><Link href="/contact">Contact</Link></li>
            </ul>
          </div>

          <div className="footer-section">
            <h4 className="footer-heading">Contact Us</h4>
            <ul className="footer-contact">
              <li>Cogtong, Candijay, Bohol</li>
              <li>pbs@bisu.edu.ph</li>
              <li>+63 912 345 6789</li>
            </ul>
          </div>

          <div className="footer-section">
            <h4 className="footer-heading">Project Credits</h4>
            <p className="footer-description" style={{ marginBottom: '10px' }}>
              Built with precision for the BISU community.
            </p>
            <button 
              className="show-team-btn" 
              onClick={() => setIsModalOpen(true)}
              style={{ transform: 'scale(0.9)', originX: '0' }}
            >
              <Code size={16} />
              Meet the Developers
            </button>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© 2026 BISU Candijay Campus. All rights reserved.</p>
        </div>
      </footer>

      {isModalOpen && (
        <div className="credits-overlay" onClick={() => setIsModalOpen(false)}>
          <div className="credits-modal-content" onClick={(e) => e.stopPropagation()}>
            <button className="modal-close-btn" onClick={() => setIsModalOpen(false)}>
              <X size={20} />
            </button>
            
            <div className="modal-inner">
              <div className="team-flex-layout">
                <div className="team-header">
                  <div className="team-banner-wrap">
                    <img src="/wowers.jpg" className="team-banner-img" alt="PBS Team" />
                  </div>
                  <h2 className="team-title">Meet the Developers</h2>
                  <p className="team-subtitle">
                    The creative minds behind the Production Business and Services system, 
                    dedicated to building innovative technological solutions for BISU Candijay Campus.
                  </p>
                </div>
                
                <div className="team-slider-wrapper">
                  <div className="team-slider-view">
                    <div 
                      className="team-slider-track"
                      style={{ transform: `translateX(-${currentSlide * 100}%)` }}
                    >
                      {developers.map(m => (
                        <div key={m.id} className="member-card-wrap">
                          <div className="member-card">
                            <div className="member-photo-wrap">
                              <img 
                                src={`/${m.img}`} 
                                className="member-img"
                                onError={(e) => e.target.src = '/wowers.jpg'}
                                alt={m.name}
                              />
                            </div>
                            <div className="member-info">
                              <h3 className="member-name">{m.name}</h3>
                              <p className="member-role">{m.role}</p>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  <div className="slider-dots">
                    {developers.map((_, i) => (
                      <div 
                        key={i} 
                        className={`slider-dot ${currentSlide === i ? 'active' : ''}`}
                        onClick={() => setCurrentSlide(i)}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

export default Footer
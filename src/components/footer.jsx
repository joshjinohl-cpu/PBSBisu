import React from 'react'
import Link from 'next/link';
import '../app/globals.css';

function Footer() {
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
        </div>

        <div className="footer-bottom">
          <p>© 2026 BISU Candijay Campus. All rights reserved.</p>
        </div>
      </footer>
    </>
  )
}

export default Footer
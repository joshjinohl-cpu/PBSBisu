"use client";

import React, { useState } from 'react';
import './catalog.styles.css';
import Navbar from '@/components/navbar';

// your full component code here...

// Sample icons (replace with real svg or icon lib)
const CartIcon = () => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    viewBox="0 0 24 24"
    strokeLinecap="round"
    strokeLinejoin="round"
    width="16"
    height="16"
  >
    <circle cx="9" cy="21" r="1" />
    <circle cx="20" cy="21" r="1" />
    <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
  </svg>
);

const productsData = [
  {
    id: 1,
    category: 'Fish',
    name: 'Fresh Bangus (Milkfish)',
    description: 'Freshly harvested Bangus from BISU fishponds.',
    price: 180,
    unit: 'kg',
    stock: 50,
    image: '/image/bangus.jpg', // replace with your real image path
  },
  {
    id: 2,
    category: 'Fish',
    name: 'Fresh Shrimp (Vannamei)',
    description: 'High-quality Vannamei shrimp.',
    price: 350,
    unit: 'kg',
    stock: 20,
    image: '/image/shrimp.png',
  },
  {
    id: 3,
    category: 'Fish',
    name: 'Fresh Tilapia',
    description: 'Farm-fresh Tilapia.',
    price: 140,
    unit: 'kg',
    stock: 30,
    image: '/image/tilapia.jpeg',
  },
  {
    id: 4,
    category: 'Fish',
    name: 'Bangus Fingerlings',
    description: 'Healthy Bangus fingerlings for farming.',
    price: 5,
    unit: 'pc',
    stock: 1000,
    image: '/image/bangus fingerlings.jpg',
  },
  {
    id: 5,
    category: 'Auxiliary',
    name: 'School ID Printing',
    description: 'Official BISU School ID printing service.',
    price: 150,
    unit: 'pc',
    stock: 30,
    image: '/image/schoolid.jpg',
  },
  {
    id: 6,
    category: 'Auxiliary',
    name: 'Bluebook',
    description: 'Standard examination bluebook.',
    price: 25,
    unit: 'pc',
    stock: 500,
    image: '/image/bluebook.avif',
  },
  {
    id: 7,
    category: 'Auxiliary',
    name: 'Bookbinding Service',
    description: 'Hardbound bookbinding for thesis and reports.',
    price: 300,
    unit: 'book',
    stock: 100,
    image: '/image/bookbinding.png',
  },
  {
    id: 8,
    category: 'Auxiliary',
    name: 'School Uniform',
    description: 'Complete set of school uniform.',
    price: 450,
    unit: 'set',
    stock: 10,
    image: '/image/school uniform.png',
  },
];

export default function Catalog() {
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState('All');
  const [quantities, setQuantities] = useState({});

  // Filter products by search and category
  const filteredProducts = productsData.filter((product) => {
    const matchesCategory = filter === 'All' || product.category === filter;
    const matchesSearch = product.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // Increase/decrease quantity for a product
  function updateQuantity(id, delta) {
    setQuantities((prev) => {
      const current = prev[id] || 1;
      let next = current + delta;
      if (next < 1) next = 1;
      if (next > filteredProducts.find((p) => p.id === id)?.stock) next = filteredProducts.find((p) => p.id === id)?.stock || next;
      return { ...prev, [id]: next };
    });
  }

  function handleAddToCart(id) {
    alert(`Added ${quantities[id] || 1} of product ID ${id} to cart!`);
    // Here you’d call your add-to-cart logic or Supabase mutation
  }

  return (
    <>
      <Navbar />

      <main className="catalog-page">
        <div className="catalog-container">
          <header className="catalog-header">
            <h1 className="catalog-title">Product & Services Catalog</h1>
            <p className="catalog-subtitle">Browse our fresh produce and auxiliary services.</p>
          </header>

          <section className="catalog-controls">
            <div className="search-box">
              <input
                type="search"
                placeholder="Search products..."
                className="search-input"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <span className="search-icon">🔍</span>
            </div>

            <div className="filter-buttons" role="group" aria-label="Filter products">
              {['All', 'Fish', 'Auxiliary'].map((cat) => (
                <button
                  key={cat}
                  className={`filter-btn ${filter === cat ? 'active' : ''}`}
                  onClick={() => setFilter(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </section>

          <section className="products-grid" aria-live="polite">
            {filteredProducts.length === 0 && (
              <p>No products match your search.</p>
            )}

            {filteredProducts.map((product) => (
              <article key={product.id} className="product-card" aria-label={product.name}>
                <div className="product-image-wrapper">
                  <img
                    src={product.image}
                    alt={product.name}
                    className="product-image"
                    loading="lazy"
                  />
                  <span className={`product-badge ${product.category.toLowerCase()}`}>
                    {product.category}
                  </span>
                </div>

                <div className="product-info">
                  <h2 className="product-name">{product.name}</h2>
                  <p className="product-description">{product.description}</p>
                  <p className="product-price">
                    ₱{product.price}/{product.unit}
                  </p>
                  <p className="product-stock">
                    Stock: {product.stock} {product.unit}
                  </p>

                  <div className="product-actions">
                    <div className="quantity-control" role="group" aria-label={`Quantity selector for ${product.name}`}>
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Decrease quantity for ${product.name}`}
                        onClick={() => updateQuantity(product.id, -1)}
                      >
                        −
                      </button>
                      <input
                        type="text"
                        aria-live="polite"
                        className="qty-input"
                        readOnly
                        value={quantities[product.id] || 1}
                      />
                      <button
                        type="button"
                        className="qty-btn"
                        aria-label={`Increase quantity for ${product.name}`}
                        onClick={() => updateQuantity(product.id, 1)}
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      className="add-to-cart-btn"
                      onClick={() => handleAddToCart(product.id)}
                      disabled={product.stock === 0}
                      aria-disabled={product.stock === 0}
                      title={product.stock === 0 ? 'Out of stock' : ''}
                    >
                      <CartIcon /> Add
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </section>
        </div>
      </main>
    </>
  );
}

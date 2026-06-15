"use client";

import React, { useState, useEffect, useRef } from "react";
import "./hero-slider-3d.styles.css";

export default function HeroSlider3D({ images = [] }) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });
  const containerRef = useRef(null);

  // Auto-play logic
  useEffect(() => {
    let interval;
    if (isPlaying && images.length > 0) {
      interval = setInterval(() => {
        setCurrentIndex((prev) => (prev + 1) % images.length);
      }, 3000);
    }
    return () => clearInterval(interval);
  }, [isPlaying, images.length]);

  // Mouse Parallax Logic
  const handleMouseMove = (e) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;

    // Calculate rotation (-15 to +15 degrees)
    const rotateX = ((y - centerY) / centerY) * -15;
    const rotateY = ((x - centerX) / centerX) * 15;

    setMousePos({ x: rotateY, y: rotateX });
  };

  const handleMouseLeave = () => {
    setMousePos({ x: 0, y: 0 });
  };

  const togglePlay = () => {
    setIsPlaying(!isPlaying);
  };

  if (!images.length) return null;

  return (
    <div 
      className="slider-3d-wrapper"
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
    >
      <div className="slider-3d-scene">
        {images.map((src, index) => {
          let position = "hidden";
          if (index === currentIndex) position = "active";
          else if (index === (currentIndex - 1 + images.length) % images.length) position = "prev";
          else if (index === (currentIndex + 1) % images.length) position = "next";

          const isActive = position === "active";
          const parallaxStyle = isActive
            ? { transform: `translateZ(0px) rotateX(${mousePos.y}deg) rotateY(${mousePos.x}deg)` }
            : {};

          return (
            <div 
              key={src}
              className={`slider-3d-card ${position}`}
              style={parallaxStyle}
              onClick={() => position !== "active" && setCurrentIndex(index)}
            >
              <img src={src} alt="Slide" className="slider-3d-image" />
              <div className="slider-3d-glass-border"></div>
              {/* Floor Reflection element */}
              <div className="slider-3d-reflection">
                 <img src={src} alt="Reflection" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Play/Pause Button with SVG Timer Ring */}
      <div className="slider-3d-controls">
        <button onClick={togglePlay} className="slider-3d-play-btn">
          <svg className="timer-ring" width="48" height="48">
            <circle cx="24" cy="24" r="20" className="timer-ring-bg" />
            <circle 
              cx="24" cy="24" r="20" 
              className={`timer-ring-progress ${isPlaying ? 'playing' : 'paused'}`} 
              key={isPlaying ? currentIndex : "paused"} 
            />
          </svg>
          <div className="play-icon">
            {isPlaying ? (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><path d="M6 4h4v16H6zm8 0h4v16h-4z"/></svg>
            ) : (
              <svg width="16" height="16" viewBox="0 0 24 24" fill="white"><path d="M8 5v14l11-7z"/></svg>
            )}
          </div>
        </button>
      </div>
    </div>
  );
}

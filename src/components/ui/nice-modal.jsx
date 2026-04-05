"use client";

import React, { useEffect, useState } from "react";
import { 
  CheckCircle2, AlertCircle, 
  Info, AlertTriangle, X 
} from "lucide-react";
import "./nice-modal.css";

const NiceModal = ({ 
  isOpen, 
  title, 
  message, 
  type = "info", 
  onConfirm, 
  onCancel,
  onClose,
  confirmText,
  cancelText
}) => {
  const [isRendered, setIsRendered] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsRendered(true);
      document.body.style.overflow = "hidden";
    } else {
      const timer = setTimeout(() => {
        setIsRendered(false);
        document.body.style.overflow = "unset";
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [isOpen]);

  if (!isRendered && !isOpen) return null;

  const getTypeStyles = () => {
    switch (type) {
      case "success":
        return { icon: <CheckCircle2 className="nm-icon nm-text-success" /> };
      case "error":
        return { icon: <AlertCircle className="nm-icon nm-text-error" /> };
      case "warning":
        return { icon: <AlertTriangle className="nm-icon nm-text-warning" /> };
      default:
        return { icon: <Info className="nm-icon nm-text-info" /> };
    }
  };

  const { icon } = getTypeStyles();

  return (
    <div className={`nm-overlay ${isOpen ? "active" : ""}`} onClick={onClose}>
      <div 
        className={`nm-content ${isOpen ? "active" : ""}`} 
        onClick={(e) => e.stopPropagation()}
      >
        <button className="nm-close-btn" onClick={onClose}>
          <X size={20} />
        </button>

        <div className="nm-icon-container">
          {icon}
        </div>

        <div className="nm-text">
          <h2 className="nm-title">{title}</h2>
          <p className="nm-message">{message}</p>
        </div>

        <div className="nm-actions">
          {onCancel && (
            <button 
              className="nm-btn cancel" 
              onClick={() => {
                onCancel();
                onClose();
              }}
            >
              {cancelText || "Cancel"}
            </button>
          )}
          <button 
            className={`nm-btn ${type}`} 
            onClick={() => {
              if (onConfirm) onConfirm();
              onClose();
            }}
          >
            {confirmText || (onConfirm ? "Confirm" : "OK")}
          </button>
        </div>
      </div>
    </div>
  );
};

export default NiceModal;

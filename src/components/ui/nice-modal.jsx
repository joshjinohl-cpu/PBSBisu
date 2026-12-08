"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    document.body.style.overflow = isOpen ? "hidden" : "unset";

    return () => {
      if (isOpen) document.body.style.overflow = "unset";
    };
  }, [isOpen]);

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

  const modal = (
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

  // Render above reservation/announcement overlays, regardless of their stacking contexts.
  if (!mounted || typeof document === "undefined") return null;
  return createPortal(modal, document.body);
};

export default NiceModal;

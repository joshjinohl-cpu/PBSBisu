"use client";

import React, { createContext, useContext, useState, useCallback } from "react";
import NiceModal from "@/components/ui/nice-modal";

const ModalContext = createContext({
  showModal: () => {},
  hideModal: () => {},
});

export const useModal = () => useContext(ModalContext);

export const ModalProvider = ({ children }) => {
  const [modalState, setModalState] = useState({
    isOpen: false,
    title: "",
    message: "",
    type: "info", // info, success, warning, error
    onConfirm: null,
  });

  const showModal = useCallback(({ title, message, type = "info", onConfirm = null }) => {
    setModalState({
      isOpen: true,
      title,
      message,
      type,
      onConfirm,
    });
  }, []);

  const hideModal = useCallback(() => {
    setModalState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  return (
    <ModalContext.Provider value={{ showModal, hideModal }}>
      {children}
      <NiceModal 
        isOpen={modalState.isOpen}
        title={modalState.title}
        message={modalState.message}
        type={modalState.type}
        onConfirm={modalState.onConfirm}
        onClose={hideModal}
      />
    </ModalContext.Provider>
  );
};

"use client";

import { X } from "lucide-react";
import type { ReactNode } from "react";

export interface ModalDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}

export function ModalDialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: ModalDialogProps) {
  if (!open) return null;

  const handleBackdropClick = (e: React.MouseEvent) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <div className="wh-ui-modal-backdrop" onClick={handleBackdropClick}>
      <div className="wh-ui-modal">
        <div className="wh-ui-modal__header">
          <div className="wh-ui-modal__header-text">
            <h2 className="wh-ui-modal__title">{title}</h2>
            {description && (
              <p className="wh-ui-modal__description">{description}</p>
            )}
          </div>
          <button
            type="button"
            className="wh-ui-modal__close"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} strokeWidth={2} />
          </button>
        </div>
        <div className="wh-ui-modal__body">{children}</div>
        {footer && <div className="wh-ui-modal__footer">{footer}</div>}
      </div>
    </div>
  );
}

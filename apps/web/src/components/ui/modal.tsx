"use client";

import { ReactNode, useEffect } from "react";
import { X } from "lucide-react";
import { clsx } from "clsx";

interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
  size?: "sm" | "md" | "lg";
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  size = "md",
}: ModalProps) {
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="absolute inset-0 bg-gray-700/50" onClick={onClose} />
      <div
        className={clsx(
          "relative bg-black rounded-2xl max-h-[90vh] overflow-y-auto",
          {
            "w-full max-w-sm": size === "sm",
            "w-full max-w-lg": size === "md",
            "w-full max-w-2xl": size === "lg",
          }
        )}
      >
        {title && (
          <div className="sticky top-0 bg-black/80 backdrop-blur-sm px-4 py-3 flex items-center gap-4 border-b border-twitter-border">
            <button
              onClick={onClose}
              className="p-2 -ml-2 rounded-full hover:bg-white/10"
            >
              <X className="w-5 h-5" />
            </button>
            <h2 className="font-bold text-xl">{title}</h2>
          </div>
        )}
        <div className="p-4">{children}</div>
      </div>
    </div>
  );
}

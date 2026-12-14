"use client"

import { Toaster as Sonner, type ToasterProps } from "sonner"
import { CircleCheckIcon, InfoIcon, TriangleAlertIcon, OctagonXIcon, Loader2Icon } from "lucide-react"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group"
      closeButton
      visibleToasts={4}
      gap={10}
      icons={{
        success: (
          <CircleCheckIcon className="size-4 text-[#6ee7b7]" />
        ),
        info: (
          <InfoIcon className="size-4 text-[#a7f3d0]" />
        ),
        warning: (
          <TriangleAlertIcon className="size-4 text-[#fde68a]" />
        ),
        error: (
          <OctagonXIcon className="size-4 text-[#fecaca]" />
        ),
        loading: (
          <Loader2Icon className="size-4 animate-spin text-[#a7f3d0]" />
        ),
      }}
      style={
        {
          "--normal-bg": "#0f4b3d",
          "--normal-text": "#ffffff",
          "--normal-border": "rgba(110, 231, 183, 0.35)",
          "--border-radius": "14px",
        } as React.CSSProperties
      }
      toastOptions={{
        classNames: {
          toast: "cn-toast godrop-green-toast",
          title: "godrop-green-toast-title",
          description: "godrop-green-toast-desc",
          icon: "godrop-green-toast-icon",
          closeButton: "godrop-green-toast-close",
          actionButton: "godrop-green-toast-action",
          cancelButton: "godrop-green-toast-cancel",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }

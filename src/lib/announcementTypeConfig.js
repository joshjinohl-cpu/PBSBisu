import { Bell, Calendar, Megaphone, X } from "lucide-react";

export const ANNOUNCEMENT_TYPE_CONFIG = {
  product_availability: {
    icon: X,
    label: "Sold Out",
    color: "var(--color-danger)",
    bg: "var(--color-danger-surface)",
  },
  harvest_update: {
    icon: Calendar,
    label: "Harvest Update",
    color: "var(--color-success)",
    bg: "var(--color-success-surface)",
  },
  reservation_open: {
    icon: Bell,
    label: "Pre-order Open",
    color: "var(--color-warning)",
    bg: "var(--color-warning-surface)",
  },
  general: {
    icon: Megaphone,
    label: "Announcement",
    color: "var(--color-info)",
    bg: "var(--color-info-surface)",
  },
};

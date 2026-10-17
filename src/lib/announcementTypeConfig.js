import { Bell, Calendar, Megaphone, X } from "lucide-react";

export const ANNOUNCEMENT_TYPE_CONFIG = {
  product_availability: {
    icon: X,
    label: "Sold Out",
    color: "#ef4444",
    bg: "linear-gradient(135deg, #fee2e2 0%, #fecaca 100%)",
  },
  harvest_update: {
    icon: Calendar,
    label: "Harvest Update",
    color: "#10b981",
    bg: "linear-gradient(135deg, #d1fae5 0%, #a7f3d0 100%)",
  },
  reservation_open: {
    icon: Bell,
    label: "Pre-order Open",
    color: "#f59e0b",
    bg: "linear-gradient(135deg, #fef3c7 0%, #fde68a 100%)",
  },
  general: {
    icon: Megaphone,
    label: "Announcement",
    color: "#6366f1",
    bg: "linear-gradient(135deg, #e0e7ff 0%, #c7d2fe 100%)",
  },
};

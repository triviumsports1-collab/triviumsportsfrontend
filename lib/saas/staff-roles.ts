import type { StaffAccess } from "@/lib/api/types";

export const STAFF_ROLE_LABEL: Record<StaffAccess, string> = {
  TRIVIUM_OPS: "Operations",
  TRIVIUM_FINANCE: "Finance",
  PLATFORM_ADMIN: "Platform admin",
  SUPER_ADMIN: "Super admin",
};

export const STAFF_ROLES: { value: StaffAccess; help: string; approval: boolean }[] = [
  { value: "TRIVIUM_OPS", help: "Clubs, coaches, hiring, placements and shifts.", approval: false },
  { value: "TRIVIUM_FINANCE", help: "Rates, invoices and coach payments.", approval: true },
  { value: "PLATFORM_ADMIN", help: "Everything operations can do, with platform administration.", approval: true },
  { value: "SUPER_ADMIN", help: "Everything, including finance and inviting staff.", approval: true },
];

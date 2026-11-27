// Tipos copiados de las interfaces del back (agenda-backend/src). Si el back cambia, cambian aquí.

export type MembershipStatus = "invited" | "active" | "disabled";
export type ResourceType = "staff" | "room" | "court" | "equipment";
export type BookingStatus =
  "hold" | "pending" | "confirmed" | "completed" | "no_show" | "cancelled" | "expired";

export interface PublicUser {
  id: string;
  email: string;
  name: string;
}

/** staff/tenants: MyMembershipView */
export interface MyMembership {
  id: string;
  tenantId: string;
  tenantSlug: string;
  tenantName: string;
  tenantStatus: string;
  jobTitle: string | null;
  status: MembershipStatus;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export interface SessionResult extends SessionTokens {
  user: PublicUser;
}

export interface MeResult {
  user: PublicUser;
  memberships: MyMembership[];
}

export interface Tenant {
  id: string;
  slug: string;
  name: string;
  timezone: string;
  currency: string;
  locale: string;
  status: string;
}

export interface TenantSettings {
  minLeadMinutes: number;
  maxAdvanceDays: number;
  cancelFreeUntilHours: number;
  rescheduleFreeUntilHours: number;
  maxActiveBookingsPerCustomer: number;
  autoConfirm: boolean;
  holdMinutes: number;
  slotGranularityMinutes: number;
}

export interface CalendarResource {
  id: string;
  name: string;
  type: ResourceType;
  membershipId: string | null;
}

export interface BookingView {
  id: string;
  status: BookingStatus;
  resourceId: string;
  serviceId: string;
  customerId: string;
  customerName: string | null;
  startsAt: string;
  endsAt: string;
  holdExpiresAt: string | null;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  notes: string | null;
  source: "public" | "staff";
  rescheduledFromId: string | null;
  cancelReason: string | null;
  lateCancellation: boolean;
}

export interface CalendarView {
  resources: CalendarResource[];
  bookings: BookingView[];
}

export interface BookableServiceView {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  active: boolean;
}

/** Catálogo público: lo que la página de reservas muestra. */
export interface PublicCatalog {
  tenant: { name: string; slug: string; timezone: string; currency: string; locale: string };
  services: { id: string; name: string; durationMinutes: number; priceCents: number; currency: string }[];
  resources: {
    id: string;
    name: string;
    type: ResourceType;
    color: string | null;
    locationId: string | null;
    serviceIds: string[];
  }[];
}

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

/** services/services.service.ts: ServiceView. Lo que devuelve el back, completo. */
export interface ServiceView {
  id: string;
  name: string;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  category: string | null;
  bufferBeforeMinutes: number;
  bufferAfterMinutes: number;
  active: boolean;
  requiresPayment: boolean;
}

/** roles/permissions.ts: los 16 permisos del sistema. No hay endpoint que los liste. */
export type Permission =
  | "tenant.settings.manage"
  | "tenant.account.manage"
  | "staff.manage"
  | "roles.manage"
  | "resources.manage"
  | "services.manage"
  | "schedules.manage.any"
  | "schedules.manage.own"
  | "bookings.read.any"
  | "bookings.read.own"
  | "bookings.manage.any"
  | "bookings.manage.own"
  | "customers.read"
  | "customers.manage"
  | "reports.read"
  | "payments.manage";

/** staff/staff.service.ts: MemberView. */
export interface MemberView {
  id: string; // es el membershipId que pide un resource de tipo "staff"
  userId: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  jobTitle: string | null;
  status: MembershipStatus;
}

/** roles/roles.service.ts: RoleView. `system: true` es el rol Owner: no se edita ni se borra. */
export interface RoleView {
  id: string;
  name: string;
  permissions: Permission[];
  system: boolean;
}

export interface ResourceServiceLink {
  serviceId: string;
  durationOverrideMinutes: number | null;
  priceOverrideCents: number | null;
}

/** resources/resources.service.ts: ResourceView. Las columnas de la agenda. */
export interface ResourceView {
  id: string;
  type: ResourceType;
  name: string;
  membershipId: string | null;
  acceptsBookings: boolean;
  active: boolean;
  timezone: string | null;
  locationId: string | null;
  color: string | null;
  services: ResourceServiceLink[];
}

export type ExceptionKind = "vacation" | "holiday" | "block" | "extra_hours";

/** schedules/schedules.service.ts: WorkingBlockView. weekday 1=lunes … 7=domingo. */
export interface WorkingBlockView {
  weekday: number;
  start: string; // "HH:MM"
  end: string; // "HH:MM"
}

/** schedules/schedules.service.ts: ExceptionView. `resourceId: null` = todo el negocio. */
export interface ExceptionView {
  id: string;
  resourceId: string | null;
  kind: ExceptionKind;
  startsAt: string;
  endsAt: string;
  reason: string | null;
}

/** locations/locations.service.ts: LocationView. */
export interface LocationView {
  id: string;
  name: string;
  timezone: string;
  active: boolean;
}

/** customers/customers.service.ts: CustomerView. Sin DELETE ni estado activo/inactivo. */
export interface CustomerView {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
  notes: string | null;
}

/** panel/panel.service.ts: ResourceMetrics. */
export interface ResourceMetrics {
  resourceId: string;
  name: string;
  type: ResourceType;
  openMinutes: number;
  bookedMinutes: number;
  occupancy: number; // 0..1
}

/** panel/panel.service.ts: PanelMetrics. `counts` tiene una entrada por BookingStatus presente. */
export interface PanelMetrics {
  from: string;
  to: string;
  counts: Record<string, number>;
  bookedMinutes: number;
  openMinutes: number;
  occupancy: number; // 0..1
  cancellationRate: number; // 0..1
  noShowRate: number; // 0..1
  resources: ResourceMetrics[];
}

/** Catálogo público: lo que la página de reservas muestra. */
export interface PublicCatalog {
  tenant: { name: string; slug: string; timezone: string; currency: string; locale: string };
  services: {
    id: string;
    name: string;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    category: string | null;
  }[];
  resources: {
    id: string;
    name: string;
    type: ResourceType;
    color: string | null;
    locationId: string | null;
    serviceIds: string[];
  }[];
}

/** availability/availability.service.ts: SlotView. Un hueco libre para un servicio. */
export interface PublicSlot {
  resourceId: string;
  startsAt: string;
  endsAt: string;
  timezone: string;
  localDate: string; // YYYY-MM-DD en la zona del negocio
  localTime: string; // HH:mm en la zona del negocio
}

/** Datos del cliente que pide el bookings/public-bookings.controller.ts al reservar. */
export interface PublicCustomerInput {
  name: string;
  email?: string;
  phone?: string;
}

/** bookings/bookings.service.ts: CreatedBooking. El manageToken solo viene en la respuesta del hold. */
export interface CreatedBooking {
  booking: BookingView;
  manageToken: string | null;
}

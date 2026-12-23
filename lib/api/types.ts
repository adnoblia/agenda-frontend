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
  /** Permisos de su puesto. El dueño tiene todos; un puesto solo tiene los dos de la agenda propia. */
  permissions: Permission[];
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
  /** Solo true para quien administra la plataforma: ve únicamente la sección de administración. */
  isPlatformAdmin: boolean;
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
  /** Si false, la reserva se puede hacer sin WhatsApp (salvo que el servicio pida pago). */
  requireCustomerPhone: boolean;
  paymentHolder: string | null;
  paymentAccount: string | null;
  paymentAlias: string | null;
  /** WhatsApp del negocio en E.164: a ese número el cliente envía el comprobante. */
  whatsappPhone: string | null;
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
  /** WhatsApp del cliente. Solo viene a quien gestiona o confirma la reserva. */
  customerPhone?: string | null;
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

/** roles/permissions.ts: los permisos del sistema. No hay endpoint que los liste. */
export type Permission =
  | "tenant.settings.manage"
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
  | "bookings.confirm.own"
  | "customers.read"
  | "customers.manage"
  | "reports.read"
  | "payments.manage";

/** Lo único que un puesto creado por el dueño puede tener además de ver su agenda. */
export type RolePermission = "bookings.read.own" | "bookings.confirm.own";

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
  /** Sede de la agenda de la persona; null si no tiene sede. */
  locationId: string | null;
  /** Servicios que hace por su puesto. */
  serviceIds: string[];
}

/** roles/roles.service.ts: RoleView. `system: true` es el rol Owner o Empleado: no se borra. */
export interface RoleView {
  id: string;
  name: string;
  permissions: Permission[];
  serviceIds: string[];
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
  tenant: {
    name: string;
    slug: string;
    timezone: string;
    currency: string;
    locale: string;
    requireCustomerPhone: boolean;
    payment: { holder: string | null; account: string | null; alias: string | null; whatsappPhone: string | null };
  };
  services: {
    id: string;
    name: string;
    durationMinutes: number;
    priceCents: number;
    currency: string;
    category: string | null;
    requiresPayment: boolean;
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

/** admin: negocios de la plataforma, con su estado y sus conteos. */
export interface AdminTenant {
  id: string;
  slug: string;
  name: string;
  status: "active" | "suspended" | "deleted";
  timezone: string;
  locations: number;
  members: number;
}

export interface AdminTenantDetail extends AdminTenant {
  sedes: { id: string; name: string; timezone: string; active: boolean; suspended: boolean }[];
  personas: { membershipId: string; userId: string; name: string; email: string; role: string; status: MembershipStatus }[];
}

export interface AdminUser {
  id: string;
  email: string;
  name: string;
  disabled: boolean;
  createdAt: string;
}

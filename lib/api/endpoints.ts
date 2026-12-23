import { api, storeTokens, type TokenPair } from "./client";
import type {
  AdminTenant,
  AdminTenantDetail,
  AdminUser,
  BookingView,
  CalendarView,
  CreatedBooking,
  CustomerView,
  ExceptionKind,
  ExceptionView,
  LocationView,
  MeResult,
  MemberView,
  PanelMetrics,
  RolePermission,
  PublicCatalog,
  PublicCustomerInput,
  PublicSlot,
  ResourceView,
  RoleView,
  ServiceView,
  SessionResult,
  Tenant,
  TenantSettings,
  WorkingBlockView,
} from "./types";

/** Una función por endpoint. Las rutas y cuerpos salen del README del back. */

export const auth = {
  async signIn(email: string, password: string) {
    const s = await api<SessionResult>("/auth/sign-in", {
      method: "POST",
      body: { email, password },
      auth: false,
    });
    storeTokens(s);
    return s;
  },
  async signUp(email: string, password: string, name: string) {
    const s = await api<SessionResult>("/auth/sign-up", {
      method: "POST",
      body: { email, password, name },
      auth: false,
    });
    storeTokens(s);
    return s;
  },
  signOut(refreshToken: string) {
    return api<void>("/auth/sign-out", { method: "POST", body: { refreshToken }, auth: false });
  },
};

export const me = {
  get: () => api<MeResult>("/me"),
  accept: (membershipId: string) => api(`/me/memberships/${membershipId}/accept`, { method: "POST" }),
};

export const tenants = {
  get: (tenantId: string) => api<Tenant>(`/tenants/${tenantId}`),
  update: (tenantId: string, input: { name?: string; timezone?: string }) =>
    api<Tenant>(`/tenants/${tenantId}`, { method: "PATCH", body: input }),
  settings: (tenantId: string) => api<TenantSettings>(`/tenants/${tenantId}/settings`),
  updateSettings: (tenantId: string, input: Partial<TenantSettings>) =>
    api<TenantSettings>(`/tenants/${tenantId}/settings`, { method: "PATCH", body: input }),
};

/**
 * Administración de la plataforma. Solo responde a quien está en PLATFORM_ADMIN_EMAILS;
 * para cualquier otra cuenta el back contesta 403 NOT_PLATFORM_ADMIN.
 */
export const admin = {
  tenants: () => api<AdminTenant[]>("/admin/tenants"),
  tenant: (tenantId: string) => api<AdminTenantDetail>(`/admin/tenants/${tenantId}`),
  /** Reversible: cierra el negocio, su personal y su página pública hasta reactivarlo. */
  suspendTenant: (tenantId: string, reason?: string) =>
    api<Tenant>(`/admin/tenants/${tenantId}/suspend`, { method: "POST", body: reason ? { reason } : {} }),
  reactivateTenant: (tenantId: string) => api<Tenant>(`/admin/tenants/${tenantId}/reactivate`, { method: "POST" }),
  /** Baja definitiva: exige escribir el slug exacto. */
  deleteTenant: (tenantId: string, confirmSlug: string) =>
    api<Tenant>(`/admin/tenants/${tenantId}/delete`, { method: "POST", body: { confirmSlug } }),
  suspendLocation: (tenantId: string, locationId: string) =>
    api<{ id: string; suspended: boolean }>(`/admin/tenants/${tenantId}/locations/${locationId}/suspend`, { method: "POST" }),
  reactivateLocation: (tenantId: string, locationId: string) =>
    api<{ id: string; suspended: boolean }>(`/admin/tenants/${tenantId}/locations/${locationId}/reactivate`, {
      method: "POST",
    }),
  users: () => api<AdminUser[]>("/admin/users"),
  disableUser: (userId: string) => api<{ id: string; disabled: boolean }>(`/admin/users/${userId}/disable`, { method: "POST" }),
  enableUser: (userId: string) => api<{ id: string; disabled: boolean }>(`/admin/users/${userId}/enable`, { method: "POST" }),
};

/** Ventana [from, to) en ISO con offset, p. ej. 2027-01-04T00:00:00-03:00. */
export function calendar(tenantId: string, from: string, to: string) {
  const qs = new URLSearchParams({ from, to });
  return api<CalendarView>(`/tenants/${tenantId}/calendar?${qs}`);
}

/** Exige el permiso reports.read. Ventana de hasta 366 días. */
export function metrics(tenantId: string, from: string, to: string) {
  const qs = new URLSearchParams({ from, to });
  return api<PanelMetrics>(`/tenants/${tenantId}/metrics?${qs}`);
}

export function services(tenantId: string) {
  return api<ServiceView[]>(`/tenants/${tenantId}/services`);
}

/** Body que acepta createServiceSchema: solo `name` y `durationMinutes` son obligatorios. */
export interface ServiceInput {
  name: string;
  durationMinutes: number;
  priceCents?: number;
  currency?: string;
  category?: string | null;
  bufferBeforeMinutes?: number;
  bufferAfterMinutes?: number;
  active?: boolean;
  requiresPayment?: boolean;
}

export function createService(tenantId: string, input: ServiceInput) {
  return api<ServiceView>(`/tenants/${tenantId}/services`, { method: "POST", body: input });
}

export function updateService(tenantId: string, serviceId: string, input: Partial<ServiceInput>) {
  return api<ServiceView>(`/tenants/${tenantId}/services/${serviceId}`, { method: "PATCH", body: input });
}

export const bookings = {
  reschedule: (tenantId: string, bookingId: string, startsAt: string) =>
    api<BookingView>(`/tenants/${tenantId}/bookings/${bookingId}`, {
      method: "PATCH",
      body: { startsAt },
    }),
  confirm: (tenantId: string, bookingId: string) =>
    api<BookingView>(`/tenants/${tenantId}/bookings/${bookingId}/confirm`, { method: "POST" }),
  cancel: (tenantId: string, bookingId: string, reason?: string) =>
    api<BookingView>(`/tenants/${tenantId}/bookings/${bookingId}/cancel`, {
      method: "POST",
      body: reason ? { reason } : {},
    }),
  complete: (tenantId: string, bookingId: string) =>
    api<BookingView>(`/tenants/${tenantId}/bookings/${bookingId}/complete`, { method: "POST" }),
  noShow: (tenantId: string, bookingId: string) =>
    api<BookingView>(`/tenants/${tenantId}/bookings/${bookingId}/no-show`, { method: "POST" }),
};

/** Invitar exige que la persona ya tenga cuenta (si no, el back tira 404 USER_NOT_FOUND). */
export const staff = {
  list: (tenantId: string) => api<MemberView[]>(`/tenants/${tenantId}/staff`),
  invite: (tenantId: string, input: { email: string; roleId: string; jobTitle?: string; locationId?: string | null }) =>
    api<MemberView>(`/tenants/${tenantId}/staff`, { method: "POST", body: input }),
  update: (
    tenantId: string,
    membershipId: string,
    input: { roleId?: string; jobTitle?: string | null; status?: "active" | "disabled"; locationId?: string | null },
  ) => api<MemberView>(`/tenants/${tenantId}/staff/${membershipId}`, { method: "PATCH", body: input }),
};

/** El rol "owner" es `system: true`: no se edita ni se borra, siempre tiene los 16 permisos. */
export const roles = {
  list: (tenantId: string) => api<RoleView[]>(`/tenants/${tenantId}/roles`),
  /** Un puesto solo puede tener bookings.read.own (siempre) y, opcional, bookings.confirm.own. */
  create: (tenantId: string, input: { name: string; permissions: RolePermission[]; serviceIds: string[] }) =>
    api<RoleView>(`/tenants/${tenantId}/roles`, { method: "POST", body: input }),
  update: (
    tenantId: string,
    roleId: string,
    input: { name?: string; permissions?: RolePermission[]; serviceIds?: string[] },
  ) => api<RoleView>(`/tenants/${tenantId}/roles/${roleId}`, { method: "PATCH", body: input }),
  remove: (tenantId: string, roleId: string) =>
    api<void>(`/tenants/${tenantId}/roles/${roleId}`, { method: "DELETE" }),
};

/** Sin DELETE: un recurso se da de baja con `active: false`. */
export interface ResourceInput {
  type: "staff" | "room" | "court" | "equipment";
  name: string;
  membershipId?: string; // obligatorio si type === "staff"
  acceptsBookings?: boolean;
  color?: string;
}

/** Un service de la lista, con los overrides opcionales de duración/precio para ese recurso. */
export interface ResourceServiceInput {
  serviceId: string;
  durationOverrideMinutes?: number | null;
  priceOverrideCents?: number | null;
}

export const resources = {
  list: (tenantId: string) => api<ResourceView[]>(`/tenants/${tenantId}/resources`),
  create: (tenantId: string, input: ResourceInput) =>
    api<ResourceView>(`/tenants/${tenantId}/resources`, { method: "POST", body: input }),
  update: (
    tenantId: string,
    resourceId: string,
    input: { name?: string; acceptsBookings?: boolean; active?: boolean; color?: string | null },
  ) => api<ResourceView>(`/tenants/${tenantId}/resources/${resourceId}`, { method: "PATCH", body: input }),
  /** Reemplaza de una los servicios que ofrece el recurso. Sin esto, no aparece en la disponibilidad pública. */
  setServices: (tenantId: string, resourceId: string, services: ResourceServiceInput[]) =>
    api<ResourceView>(`/tenants/${tenantId}/resources/${resourceId}/services`, {
      method: "PUT",
      body: { services },
    }),
};

/** El back rechaza bloques que se pisan en el mismo día (409 HOURS_OVERLAP). */
export const schedules = {
  getWorkingHours: (tenantId: string, resourceId: string) =>
    api<WorkingBlockView[]>(`/tenants/${tenantId}/resources/${resourceId}/working-hours`),
  replaceWorkingHours: (tenantId: string, resourceId: string, hours: WorkingBlockView[]) =>
    api<WorkingBlockView[]>(`/tenants/${tenantId}/resources/${resourceId}/working-hours`, {
      method: "PUT",
      body: { hours },
    }),
  listExceptions: (tenantId: string, resourceId?: string) => {
    const qs = resourceId ? `?${new URLSearchParams({ resourceId })}` : "";
    return api<ExceptionView[]>(`/tenants/${tenantId}/schedule-exceptions${qs}`);
  },
  createException: (
    tenantId: string,
    input: { resourceId?: string | null; kind: ExceptionKind; startsAt: string; endsAt: string; reason?: string },
  ) => api<ExceptionView>(`/tenants/${tenantId}/schedule-exceptions`, { method: "POST", body: input }),
  deleteException: (tenantId: string, exceptionId: string) =>
    api<void>(`/tenants/${tenantId}/schedule-exceptions/${exceptionId}`, { method: "DELETE" }),
};

/** Sin DELETE: una sede se da de baja con `active: false`. */
export const locations = {
  list: (tenantId: string) => api<LocationView[]>(`/tenants/${tenantId}/locations`),
  create: (tenantId: string, input: { name: string; timezone: string }) =>
    api<LocationView>(`/tenants/${tenantId}/locations`, { method: "POST", body: input }),
  update: (tenantId: string, locationId: string, input: { name?: string; timezone?: string; active?: boolean }) =>
    api<LocationView>(`/tenants/${tenantId}/locations/${locationId}`, { method: "PATCH", body: input }),
};

/** Sin DELETE: los clientes no se dan de baja, solo se editan. Lista sin paginar, máx. 100. */
export const customers = {
  list: (tenantId: string, q?: string) => {
    const qs = q ? `?${new URLSearchParams({ q })}` : "";
    return api<CustomerView[]>(`/tenants/${tenantId}/customers${qs}`);
  },
  create: (tenantId: string, input: { name: string; email?: string; phone?: string; notes?: string }) =>
    api<CustomerView>(`/tenants/${tenantId}/customers`, { method: "POST", body: input }),
  update: (
    tenantId: string,
    customerId: string,
    input: { name?: string; email?: string | null; phone?: string | null; notes?: string | null },
  ) => api<CustomerView>(`/tenants/${tenantId}/customers/${customerId}`, { method: "PATCH", body: input }),
};

/**
 * Catálogo público de un negocio, por su slug de URL. No necesita cuenta:
 * va con auth:false para no mandar token ni intentar refrescar la sesión.
 * (No se llama `public` porque esa palabra es reservada en modo estricto.)
 */
export function publicCatalog(slug: string) {
  return api<PublicCatalog>(`/public/${encodeURIComponent(slug)}/catalog`, { auth: false });
}

/** Sedes activas del negocio: solo lo que el público necesita para elegir una. */
export function publicLocations(slug: string) {
  return api<{ id: string; name: string; timezone: string }[]>(`/public/${encodeURIComponent(slug)}/locations`, {
    auth: false,
  });
}

/** Huecos libres de un servicio entre `from` y `to` (fechas locales YYYY-MM-DD, inclusive). */
export function publicAvailability(
  slug: string,
  params: { serviceId: string; from: string; to: string; resourceId?: string; locationId?: string },
) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined) as [string, string][];
  const qs = new URLSearchParams(entries);
  return api<{ slots: PublicSlot[] }>(`/public/${encodeURIComponent(slug)}/availability?${qs}`, { auth: false });
}

/**
 * Reservar sin cuenta. El `manageToken` que devuelve el hold es la única vez que viaja: el back
 * solo guarda su hash, así que si se pierde no hay forma de recuperarlo.
 */
export const publicBookings = {
  hold: (
    slug: string,
    input: { serviceId: string; resourceId: string; startsAt: string; customer: PublicCustomerInput; notes?: string },
    idempotencyKey: string,
  ) =>
    api<CreatedBooking>(`/public/${encodeURIComponent(slug)}/bookings`, {
      method: "POST",
      body: input,
      auth: false,
      headers: { "idempotency-key": idempotencyKey },
    }),
  get: (slug: string, bookingId: string, manageToken: string) =>
    api<BookingView>(`/public/${encodeURIComponent(slug)}/bookings/${bookingId}`, {
      auth: false,
      headers: { "x-booking-token": manageToken },
    }),
  confirm: (slug: string, bookingId: string, manageToken: string) =>
    api<BookingView>(`/public/${encodeURIComponent(slug)}/bookings/${bookingId}/confirm`, {
      method: "POST",
      auth: false,
      headers: { "x-booking-token": manageToken },
    }),
  cancel: (slug: string, bookingId: string, manageToken: string, reason?: string) =>
    api<BookingView>(`/public/${encodeURIComponent(slug)}/bookings/${bookingId}/cancel`, {
      method: "POST",
      auth: false,
      headers: { "x-booking-token": manageToken },
      body: reason ? { reason } : {},
    }),
  reschedule: (slug: string, bookingId: string, manageToken: string, startsAt: string) =>
    api<BookingView>(`/public/${encodeURIComponent(slug)}/bookings/${bookingId}/reschedule`, {
      method: "POST",
      auth: false,
      headers: { "x-booking-token": manageToken },
      body: { startsAt },
    }),
};

export type { TokenPair };

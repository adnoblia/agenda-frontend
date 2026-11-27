import { api, storeTokens, type TokenPair } from "./client";
import type {
  BookableServiceView,
  BookingView,
  CalendarView,
  MeResult,
  SessionResult,
  Tenant,
  TenantSettings,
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
  settings: (tenantId: string) => api<TenantSettings>(`/tenants/${tenantId}/settings`),
};

/** Ventana [from, to) en ISO con offset, p. ej. 2027-01-04T00:00:00-03:00. */
export function calendar(tenantId: string, from: string, to: string) {
  const qs = new URLSearchParams({ from, to });
  return api<CalendarView>(`/tenants/${tenantId}/calendar?${qs}`);
}

export function services(tenantId: string) {
  return api<BookableServiceView[]>(`/tenants/${tenantId}/services`);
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

export type { TokenPair };

import type { Permission } from "./api/types";

/**
 * Los 16 permisos del sistema (agenda-backend/src/roles/permissions.ts). El back no
 * tiene un endpoint que los liste, así que viven acá a mano. Si el back agrega uno
 * nuevo, hay que agregarlo también aquí.
 */
export const PERMISSIONS: { key: Permission; label: string }[] = [
  { key: "tenant.settings.manage", label: "Editar ajustes del negocio" },
  { key: "tenant.account.manage", label: "Suspender, reactivar o eliminar el negocio" },
  { key: "staff.manage", label: "Gestionar el equipo" },
  { key: "roles.manage", label: "Gestionar roles y permisos" },
  { key: "resources.manage", label: "Gestionar profesionales, salas y canchas" },
  { key: "services.manage", label: "Gestionar servicios" },
  { key: "schedules.manage.any", label: "Editar el horario de cualquiera" },
  { key: "schedules.manage.own", label: "Editar su propio horario" },
  { key: "bookings.read.any", label: "Ver todas las reservas" },
  { key: "bookings.read.own", label: "Ver sus propias reservas" },
  { key: "bookings.manage.any", label: "Gestionar todas las reservas" },
  { key: "bookings.manage.own", label: "Gestionar sus propias reservas" },
  { key: "customers.read", label: "Ver clientes" },
  { key: "customers.manage", label: "Gestionar clientes" },
  { key: "reports.read", label: "Ver métricas" },
  { key: "payments.manage", label: "Gestionar pagos (todavía sin uso)" },
];

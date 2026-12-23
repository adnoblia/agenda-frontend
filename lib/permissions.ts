import type { MyMembership, Permission, RolePermission } from "./api/types";

/** Textos de los dos permisos que un puesto puede tener además de ver su propia agenda. */
export const ROLE_PERMISSION_LABELS: Record<RolePermission, string> = {
  "bookings.read.own": "Ver su agenda",
  "bookings.confirm.own": "Puede confirmar sus reservas",
};

/**
 * ¿Tiene la membresía alguno de estos permisos? Un dueño tiene todos. Se usa para
 * decidir qué secciones del panel muestra cada persona; el back vuelve a verificar cada acción.
 */
export function tiene(membership: Pick<MyMembership, "permissions"> | undefined, any: Permission[]): boolean {
  if (!membership) return false;
  return any.some((p) => membership.permissions.includes(p));
}

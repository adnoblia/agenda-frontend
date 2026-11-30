import { redirect } from "next/navigation";

/** /t/{id} pelado no tiene nada propio: la pantalla principal del panel es la agenda. */
export default async function TenantIndex({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  redirect(`/t/${tenantId}/agenda`);
}

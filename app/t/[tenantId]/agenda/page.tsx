"use client";

import { useParams } from "next/navigation";
import { AgendaBoard } from "@/components/agenda/AgendaBoard";

export default function AgendaPage() {
  const { tenantId } = useParams<{ tenantId: string }>();
  return <AgendaBoard tenantId={tenantId} />;
}

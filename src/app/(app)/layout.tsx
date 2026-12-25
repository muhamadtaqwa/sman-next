import type { ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { requireUser } from "@/lib/auth";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const actor = await requireUser();
  return <AppShell role={actor.role}>{children}</AppShell>;
}

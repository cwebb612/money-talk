import { ReactNode } from "react";
import AppHeader from "../../components/layout/AppHeader";
import { requirePageUser } from "../../lib/auth/currentUser";

export default async function AppLayout({ children }: { children: ReactNode }) {
  await requirePageUser();

  return (
    <>
      <AppHeader />
      <main>{children}</main>
    </>
  );
}

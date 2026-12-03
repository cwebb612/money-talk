import { ReactNode } from "react";
import { redirect } from "next/navigation";
import AppHeader from "../../components/layout/AppHeader";
import { getSessionUser } from "../../lib/auth/currentUser";

export default async function AppLayout({ children }: { children: ReactNode }) {
  if (!(await getSessionUser())) redirect("/login");

  return (
    <>
      <AppHeader />
      <main>{children}</main>
    </>
  );
}

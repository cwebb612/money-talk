import Link from "next/link";
import Brand from "../ui/Brand";
import { buttonClass } from "../ui/Button";
import MainNav from "./MainNav";
import SettingsMenu from "./SettingsMenu";

export default function AppHeader() {
  return (
    <header className="sticky top-0 z-60 border-b border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-2 px-2 phone:px-3 tablet:px-6 py-3">
        <Link href="/" className="flex rounded-md">
          <Brand />
        </Link>

        <div className="flex items-center gap-1 phone:gap-2 tablet:gap-3">
          <MainNav />
          <Link href="/accounts/new" aria-label="Add Account" className={buttonClass("primary", "sm")}>
            +<span className="hidden phone:inline">Add Account</span>
          </Link>
          <SettingsMenu />
        </div>
      </div>
    </header>
  );
}

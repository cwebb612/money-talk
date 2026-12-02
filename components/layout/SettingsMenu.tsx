"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Heart, Key, LogOut, LucideIcon, Moon, Settings, Sun, Users } from "lucide-react";
import IconButton from "../ui/IconButton";
import { useClickOutside } from "../ui/useClickOutside";
import SignOutDialog from "./SignOutDialog";
import { Theme, applyTheme, currentTheme } from "../../lib/theme";

const MENU_LINKS = [
  { href: "/users", label: "Users", Icon: Users },
  { href: "/api-keys", label: "API Keys", Icon: Key },
];

const THEME_OPTIONS: { value: Theme; label: string; Icon: LucideIcon }[] = [
  { value: "dark", label: "Dark", Icon: Moon },
  { value: "light", label: "Light", Icon: Sun },
  { value: "pink", label: "Pink", Icon: Heart },
];

const ITEM_CLASS =
  "flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-sm transition-colors hover:bg-subtle aria-[current=page]:text-accent";

export default function SettingsMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [theme, setTheme] = useState<Theme>("dark");
  const menuRef = useRef<HTMLDivElement>(null);

  useClickOutside(menuRef, open, () => setOpen(false));

  function toggleMenu() {
    setTheme(currentTheme());
    setOpen((o) => !o);
  }

  function chooseTheme(next: Theme) {
    applyTheme(next);
    setTheme(next);
  }

  function askToSignOut() {
    setOpen(false);
    setSigningOut(true);
  }

  return (
    <div ref={menuRef} className="relative">
      <IconButton label="Settings menu" aria-expanded={open} onClick={toggleMenu} className="border border-border">
        <Settings size={16} />
      </IconButton>

      {open && (
        <div className="overlay-surface absolute right-0 top-full z-50 mt-2 w-52 divide-y divide-border">
          <div className="p-2">
            <p className="mb-1.5 px-0.5 text-xs font-medium text-muted">Theme</p>
            <div role="group" aria-label="Theme" className="grid grid-cols-3 gap-0.5 rounded-md border border-border bg-bg p-0.5">
              {THEME_OPTIONS.map(({ value, label, Icon }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => chooseTheme(value)}
                  aria-pressed={theme === value}
                  className="flex flex-col items-center gap-1 rounded py-1.5 text-xs font-medium text-muted transition-colors hover:text-text aria-pressed:bg-accent/15 aria-pressed:text-accent"
                >
                  <Icon size={16} />
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="p-1">
            {MENU_LINKS.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={pathname === href ? "page" : undefined}
                className={ITEM_CLASS}
              >
                <Icon size={16} className="text-muted" />
                {label}
              </Link>
            ))}
          </div>
          <div className="p-1">
            <button type="button" onClick={askToSignOut} className={ITEM_CLASS}>
              <LogOut size={16} className="text-muted" />
              Sign Out
            </button>
          </div>
        </div>
      )}

      {signingOut && <SignOutDialog onClose={() => setSigningOut(false)} />}
    </div>
  );
}

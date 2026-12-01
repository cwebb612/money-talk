"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Key, LogOut, Moon, Settings, Sun, Users } from "lucide-react";
import IconButton from "../ui/IconButton";
import SignOutDialog from "./SignOutDialog";
import { Theme, applyTheme, currentTheme } from "../../lib/theme";

const MENU_LINKS = [
  { href: "/users", label: "Users", Icon: Users },
  { href: "/api-keys", label: "API Keys", Icon: Key },
];

const ITEM_CLASS =
  "flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-sm transition-colors hover:bg-subtle aria-[current=page]:text-accent";

export default function SettingsMenu() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [theme, setTheme] = useState<Theme>("dark");
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  function toggleMenu() {
    setTheme(currentTheme());
    setOpen((o) => !o);
  }

  function toggleTheme() {
    const next = theme === "dark" ? "light" : "dark";
    applyTheme(next);
    setTheme(next);
  }

  function askToSignOut() {
    setOpen(false);
    setSigningOut(true);
  }

  const ThemeIcon = theme === "dark" ? Sun : Moon;

  return (
    <div ref={menuRef} className="relative">
      <IconButton label="Settings menu" aria-expanded={open} onClick={toggleMenu} className="border border-border">
        <Settings size={16} />
      </IconButton>

      {open && (
        <div className="overlay-surface absolute right-0 top-full z-50 mt-2 w-52 divide-y divide-border">
          <div className="p-1">
            <button type="button" onClick={toggleTheme} className={ITEM_CLASS}>
              <ThemeIcon size={16} className="text-muted" />
              {theme === "dark" ? "Light Mode" : "Dark Mode"}
            </button>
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

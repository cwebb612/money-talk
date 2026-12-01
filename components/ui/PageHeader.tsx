import Link from "next/link";
import { ReactNode } from "react";

export function BackLink() {
  return (
    <Link href="/" className="inline-block mb-4 text-sm text-muted transition-colors hover:text-text">
      ← Dashboard
    </Link>
  );
}

interface PageHeaderProps {
  title: string;
  description?: ReactNode;
  badge?: ReactNode;
  actions?: ReactNode;
  showBack?: boolean;
}

export default function PageHeader({ title, description, badge, actions, showBack = false }: PageHeaderProps) {
  return (
    <div className="mb-6">
      {showBack && <BackLink />}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
            {badge}
          </div>
          {description && <p className="mt-1 text-sm text-muted">{description}</p>}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

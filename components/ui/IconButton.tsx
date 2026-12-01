import { ButtonHTMLAttributes } from "react";

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
}

export default function IconButton({ label, className = "", ...props }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      className={`flex items-center justify-center shrink-0 size-8 rounded-md text-muted transition-colors enabled:hover:bg-subtle enabled:hover:text-text aria-pressed:bg-accent/10 aria-pressed:text-accent disabled:opacity-30 disabled:cursor-not-allowed ${className}`}
      {...props}
    />
  );
}

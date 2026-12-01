import { ButtonHTMLAttributes, forwardRef } from "react";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "dangerOutline";
export type ButtonSize = "sm" | "md";

const VARIANTS: Record<ButtonVariant, string> = {
  primary: "border-transparent bg-primary text-on-primary not-disabled:hover:bg-primary-hover",
  secondary: "border-border bg-card text-text not-disabled:hover:bg-subtle",
  ghost: "border-transparent text-muted not-disabled:hover:bg-subtle not-disabled:hover:text-text",
  danger: "border-transparent bg-danger text-on-danger not-disabled:hover:bg-danger-hover",
  dangerOutline: "border-negative/50 text-negative not-disabled:hover:bg-negative/10",
};

const SIZES: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs",
  md: "h-9 px-4 text-sm",
};

export function buttonClass(variant: ButtonVariant = "primary", size: ButtonSize = "md"): string {
  return `inline-flex items-center justify-center gap-1.5 shrink-0 rounded-md border font-medium whitespace-nowrap transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${VARIANTS[variant]} ${SIZES[size]}`;
}

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant, size, type = "button", className = "", ...props }, ref) => (
    <button ref={ref} type={type} className={`${buttonClass(variant, size)} ${className}`} {...props} />
  )
);

Button.displayName = "Button";
export default Button;

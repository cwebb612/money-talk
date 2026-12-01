import { ButtonHTMLAttributes } from "react";

export const TEXT_LINK_CLASS = "font-medium text-accent hover:underline underline-offset-4";

export default function TextButton({ className = "text-sm", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button type="button" className={`${TEXT_LINK_CLASS} ${className}`} {...props} />;
}

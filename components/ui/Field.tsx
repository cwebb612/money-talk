import { ReactNode } from "react";

export const LABEL_CLASS = "text-xs font-medium text-muted";

interface FieldProps {
  label: string;
  htmlFor?: string;
  className?: string;
  children: ReactNode;
}

export default function Field({ label, htmlFor, className = "", children }: FieldProps) {
  const Label = htmlFor ? "label" : "span";
  return (
    <div className={`min-w-0 ${className}`}>
      <Label htmlFor={htmlFor} className={`block mb-1.5 ${LABEL_CLASS}`}>
        {label}
      </Label>
      {children}
    </div>
  );
}

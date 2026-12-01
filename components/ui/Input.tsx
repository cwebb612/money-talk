import { ComponentProps } from "react";

export default function Input({ className = "", ...props }: ComponentProps<"input">) {
  return <input className={`field-control h-9 px-3 ${className}`} {...props} />;
}

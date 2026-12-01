import { AnchorHTMLAttributes, ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { TEXT_LINK_CLASS } from "./TextButton";

interface ExternalLinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  children: ReactNode;
}

export default function ExternalLink({ children, className = "", ...props }: ExternalLinkProps) {
  return (
    <a
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1 ${TEXT_LINK_CLASS} ${className}`}
      {...props}
    >
      {children}
      <ArrowUpRight size={14} />
    </a>
  );
}

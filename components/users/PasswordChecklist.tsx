import { Check, X } from "lucide-react";
import { passwordChecks } from "../../lib/auth/passwordPolicy";

interface PasswordChecklistProps {
  password: string;
  username: string;
}

export default function PasswordChecklist({ password, username }: PasswordChecklistProps) {
  return (
    <ul className="flex flex-col gap-1 text-xs" aria-label="Password requirements">
      {passwordChecks(password, username).map(({ label, met }) => (
        <li key={label} className={`flex items-center gap-1.5 ${met ? "text-positive" : "text-muted"}`}>
          {met ? <Check size={12} aria-hidden /> : <X size={12} aria-hidden />}
          <span>{label}</span>
          <span className="sr-only">{met ? "(met)" : "(not met)"}</span>
        </li>
      ))}
    </ul>
  );
}

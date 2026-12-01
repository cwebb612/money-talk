import Link from "next/link";
import StatusPage from "../components/layout/StatusPage";
import { buttonClass } from "../components/ui/Button";

export default function NotFound() {
  return (
    <StatusPage
      title="Page not found"
      message="Error 404. This page does not exist or has moved."
      action={
        <Link href="/" className={buttonClass()}>
          Go Home
        </Link>
      }
    />
  );
}

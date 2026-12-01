"use client";

import { useEffect } from "react";
import StatusPage from "../components/layout/StatusPage";
import Button from "../components/ui/Button";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error;
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <StatusPage title="Something went wrong" message={error.message} action={<Button onClick={reset}>Try again</Button>} />
  );
}

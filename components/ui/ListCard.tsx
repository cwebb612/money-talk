import { ReactNode } from "react";
import Card, { CardHeader } from "./Card";
import TextButton from "./TextButton";

interface ListCardProps {
  summary: string;
  onClearFilters?: () => void;
  children: ReactNode;
}

export default function ListCard({ summary, onClearFilters, children }: ListCardProps) {
  return (
    <Card padded={false}>
      <CardHeader>
        <p className="text-sm text-muted">{summary}</p>
        {onClearFilters && <TextButton onClick={onClearFilters}>Clear filters</TextButton>}
      </CardHeader>
      {children}
    </Card>
  );
}

export function ListCardEmpty({ children }: { children: ReactNode }) {
  return <p className="px-5 py-10 text-center text-sm text-muted">{children}</p>;
}

export function ListCardRows({ children }: { children: ReactNode }) {
  return <div className="divide-y divide-border px-5 tablet:px-6">{children}</div>;
}

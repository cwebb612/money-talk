"use client";

import { ReactNode } from "react";
import Card, { CardTitle } from "./Card";
import { CollapsibleHeader, useCollapsible } from "./Collapsible";

interface Props {
  title: string;
  children: ReactNode;
}

export default function CollapsibleCard({ title, children }: Props) {
  const { expanded, collapsible, toggle } = useCollapsible();

  return (
    <Card>
      <CollapsibleHeader
        expanded={expanded}
        collapsible={collapsible}
        onToggle={toggle}
        label={title}
        className="items-center"
      >
        <CardTitle>{title}</CardTitle>
      </CollapsibleHeader>

      {expanded && <div className="mt-5">{children}</div>}
    </Card>
  );
}

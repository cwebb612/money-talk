import { ReactNode } from "react";
import Overlay from "./Overlay";

interface DrawerProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

export default function Drawer(props: DrawerProps) {
  return <Overlay {...props} className="justify-end" panelClassName="h-full border-l" panelWidth="min(420px, 100vw)" />;
}

import { ReactNode } from "react";
import Overlay from "./Overlay";

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  width?: number;
}

export default function Modal({ width = 640, ...props }: ModalProps) {
  return (
    <Overlay
      {...props}
      className="items-center justify-center p-4"
      panelClassName="max-h-full rounded-lg border"
      panelWidth={`min(${width}px, 100%)`}
    />
  );
}

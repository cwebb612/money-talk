import { RefObject, useEffect, useEffectEvent } from "react";

export function useClickOutside(ref: RefObject<HTMLElement | null>, enabled: boolean, onClickOutside: () => void) {
  const handleClickOutside = useEffectEvent(onClickOutside);

  useEffect(() => {
    if (!enabled) return;
    function handleMouseDown(e: MouseEvent) {
      if (!ref.current?.contains(e.target as Node)) handleClickOutside();
    }
    document.addEventListener("mousedown", handleMouseDown);
    return () => document.removeEventListener("mousedown", handleMouseDown);
  }, [ref, enabled]);
}

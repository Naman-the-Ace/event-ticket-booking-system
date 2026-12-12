import { useEffect, useState } from "react";

// Returns true once `active` has stayed true for `delayMs`. Used to show a
// "cold start" notice when a first load on Render hangs for a while.
export function useDelayedFlag(active: boolean, delayMs = 3000): boolean {
  const [flag, setFlag] = useState(false);

  useEffect(() => {
    if (!active) {
      setFlag(false);
      return;
    }
    const timer = setTimeout(() => setFlag(true), delayMs);
    return () => clearTimeout(timer);
  }, [active, delayMs]);

  return flag;
}

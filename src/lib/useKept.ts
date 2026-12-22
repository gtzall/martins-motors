import { useState } from "react";

/** useState that survives a refresh and the back button, in this tab only. `read` turns whatever was stored into a safe value. */
export function useKept<T>(key: string, read: (stored: Record<string, unknown>) => T): [T, (next: T) => void] {
  const [value, setValue] = useState<T>(() => {
    try {
      return read((JSON.parse(sessionStorage.getItem(key) ?? "null") as Record<string, unknown> | null) ?? {});
    } catch {
      return read({}); // storage blocked or broken: the page starts clean
    }
  });
  return [
    value,
    (next) => {
      setValue(next);
      try {
        sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        // Storage blocked: the value lasts while the page is open.
      }
    },
  ];
}

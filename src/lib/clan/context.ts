import { createContext, useContext } from "react";
import type { Membership } from "./types";

export type ClanContextValue = {
  authPending: boolean;
  membership: Membership | null;
  ready: boolean;
  refresh: () => void;
};

export const ClanContext = createContext<ClanContextValue | null>(null);

export function useClan() {
  const value = useContext(ClanContext);
  if (!value) throw new Error("useClan outside provider");
  return value;
}

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useCurrentUserState } from "@/lib/auth/use-current-user";
import { useClan } from "./context";
import { getPortal } from "./api";
import { getGovernance, getLibrary, getMemory } from "./memories";

export function usePortal() {
  return useQuery({ queryKey: ["portal"], queryFn: () => getPortal(), staleTime: 60_000 });
}

/** True once we know the visitor is an approved member (or admin). */
export function useIsMember() {
  const { membership, ready } = useClan();
  return { ready, member: membership?.status === "member" || membership?.status === "admin" };
}

export function useLibrary() {
  const { user } = useCurrentUserState();
  const { member } = useIsMember();
  return useQuery({
    queryKey: ["library", user?.id],
    queryFn: () => getLibrary(),
    enabled: Boolean(user && member),
  });
}

export function useMemory(id: number) {
  const { user } = useCurrentUserState();
  const { member } = useIsMember();
  return useQuery({
    queryKey: ["memory", id, user?.id],
    queryFn: () => getMemory({ data: id }),
    enabled: Boolean(user && member && Number.isInteger(id) && id > 0),
  });
}

export function useGovernance() {
  const { user } = useCurrentUserState();
  const { member } = useIsMember();
  return useQuery({
    queryKey: ["governance", user?.id],
    queryFn: () => getGovernance(),
    enabled: Boolean(user && member),
  });
}

export function useRefreshArchive() {
  const client = useQueryClient();
  return () =>
    Promise.all([
      client.invalidateQueries({ queryKey: ["library"] }),
      client.invalidateQueries({ queryKey: ["memory"] }),
      client.invalidateQueries({ queryKey: ["governance"] }),
      client.invalidateQueries({ queryKey: ["portal"] }),
    ]);
}

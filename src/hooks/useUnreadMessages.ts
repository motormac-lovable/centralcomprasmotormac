import { useSyncExternalStore } from "react";
import { getUnreadMap, subscribeUnread } from "@/lib/unread-messages";

const empty = new Map<string, number>();
export function useUnreadMap() {
  return useSyncExternalStore(subscribeUnread, getUnreadMap, () => empty);
}
export function useUnreadCount(cardId: string) {
  return useUnreadMap().get(cardId) ?? 0;
}
export function useUnreadTotal() {
  let total = 0;
  for (const n of useUnreadMap().values()) total += n;
  return total;
}

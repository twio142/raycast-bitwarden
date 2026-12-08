import { usePromise } from "@raycast/utils";
import { getFrontmostBrowserTab } from "~/utils/activeTab";

/** The frontmost browser tab, or undefined. Never errors. */
export default function useActiveTab() {
  return usePromise(getFrontmostBrowserTab);
}

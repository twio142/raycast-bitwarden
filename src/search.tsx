import { List, Icon, ActionPanel } from "@raycast/api";
import RootErrorBoundary from "~/components/RootErrorBoundary";
import VaultListenersProvider from "~/components/searchVault/context/vaultListeners";
import VaultItem from "~/components/searchVault/Item";
import ListFolderDropdown from "~/components/ListFolderDropdown";
import { BitwardenProvider } from "~/context/bitwarden";
import { FavoritesProvider, useSeparateFavoriteItems } from "~/context/favorites";
import { SessionProvider } from "~/context/session";
import { useVaultContext, VaultProvider } from "~/context/vault";
import { Folder, Item } from "~/types/vault";
import { VaultLoadingFallback } from "~/components/searchVault/VaultLoadingFallback";
import { useVaultSearch } from "./utils/search";
import { VaultActionsSection } from "~/components/actions";
import useActiveTab from "~/utils/hooks/useActiveTab";
import { matchesAnyUri } from "~/utils/uriMatch";
import { useMemo, useState } from "react";
import { getRecentItemId } from "~/utils/recentItem";

const SearchVaultCommand = () => (
  <RootErrorBoundary>
    <BitwardenProvider loadingFallback={<VaultLoadingFallback />}>
      <SessionProvider unlock>
        <VaultListenersProvider>
          <VaultProvider>
            <FavoritesProvider>
              <SearchVaultComponent />
            </FavoritesProvider>
          </VaultProvider>
        </VaultListenersProvider>
      </SessionProvider>
    </BitwardenProvider>
  </RootErrorBoundary>
);

function SearchVaultComponent() {
  const { items, folders, isLoading, isEmpty } = useVaultContext();
  const { setSearchText, filteredItems } = useVaultSearch(items);
  const { data: activeTab, isLoading: isActiveTabLoading } = useActiveTab();
  const [recentItemId] = useState(getRecentItemId);

  const { tabItems, recentItem, otherItems } = useMemo(() => {
    const tabItems: Item[] = [];
    const otherItems: Item[] = [];
    let recentItem: Item | undefined;
    for (const item of filteredItems) {
      if (activeTab && matchesAnyUri(activeTab.url.href, item.login?.uris)) tabItems.push(item);
      else if (item.id === recentItemId) recentItem = item;
      else otherItems.push(item);
    }
    return { tabItems, recentItem, otherItems };
  }, [filteredItems, activeTab, recentItemId]);

  const { favoriteItems, nonFavoriteItems } = useSeparateFavoriteItems(otherItems);
  const hasTabItems = activeTab != null && tabItems.length > 0;

  return (
    <List
      searchBarPlaceholder="Search vault"
      filtering={false}
      isLoading={isLoading || isActiveTabLoading}
      searchBarAccessory={<ListFolderDropdown />}
      onSearchTextChange={setSearchText}
    >
      {hasTabItems && (
        <List.Section title={`Active Tab (${activeTab.url.hostname})`}>
          <VaultItemList items={tabItems} folders={folders} />
        </List.Section>
      )}
      {recentItem && (
        <List.Section title="Recently Used">
          <VaultItemList items={[recentItem]} folders={folders} />
        </List.Section>
      )}
      {favoriteItems.length > 0 || hasTabItems || recentItem ? (
        <>
          <List.Section title="Favorites">
            <VaultItemList items={favoriteItems} folders={folders} />
          </List.Section>
          <List.Section title="Other Items">
            <VaultItemList items={nonFavoriteItems} folders={folders} />
          </List.Section>
        </>
      ) : (
        <VaultItemList items={nonFavoriteItems} folders={folders} />
      )}
      {isLoading ? (
        <List.EmptyView icon={Icon.ArrowClockwise} title="Loading..." description="Please wait." />
      ) : (
        <List.EmptyView
          icon={{ source: "bitwarden-64.png" }}
          title={isEmpty ? "Vault empty." : "No matching items found."}
          description={
            isEmpty
              ? "Hit the sync button to sync your vault or try logging in again."
              : "Hit the sync button to sync your vault."
          }
          actions={
            !isLoading && (
              <ActionPanel>
                <VaultActionsSection />
              </ActionPanel>
            )
          }
        />
      )}
    </List>
  );
}

function VaultItemList({ items, folders }: { items: Item[]; folders: Folder[] }) {
  return (
    <>
      {items.map((item) => (
        <VaultItem key={item.id} item={item} folder={getItemFolder(folders, item)} />
      ))}
    </>
  );
}

function getItemFolder(folderList: Folder[], item: Item) {
  return folderList.find((folder) => folder.id === item.folderId);
}

export default SearchVaultCommand;

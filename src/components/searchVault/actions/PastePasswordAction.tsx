import { Clipboard, Icon, Keyboard, Toast, showToast } from "@raycast/api";
import { markItemUsed } from "~/utils/recentItem";
import ActionWithReprompt from "~/components/actions/ActionWithReprompt";
import { useSelectedVaultItem } from "~/components/searchVault/context/vaultItem";
import useGetUpdatedVaultItem from "~/components/searchVault/utils/useGetUpdatedVaultItem";
import { captureException } from "~/utils/development";
import useFrontmostApplicationName from "~/utils/hooks/useFrontmostApplicationName";

function PastePasswordAction({ shortcut }: { shortcut?: Keyboard.Shortcut }) {
  const selectedItem = useSelectedVaultItem();
  const getUpdatedVaultItem = useGetUpdatedVaultItem();
  const actionTitle = useActionTitle();

  if (!selectedItem.login?.password) return null;

  const pastePassword = async () => {
    try {
      const password = await getUpdatedVaultItem(selectedItem, (item) => item.login?.password, "Getting password...");
      if (password) {
        await Clipboard.paste(password);
        markItemUsed(selectedItem.id);
      }
    } catch (error) {
      await showToast(Toast.Style.Failure, "Failed to get password");
      captureException("Failed to paste password", error);
    }
  };

  return (
    <ActionWithReprompt
      title={actionTitle}
      icon={Icon.Window}
      onAction={pastePassword}
      shortcut={
        shortcut ?? {
          macOS: { key: "p", modifiers: ["cmd", "opt"] },
          Windows: { key: "p", modifiers: ["ctrl", "alt"] },
        }
      }
      repromptDescription={`Pasting the password of <${selectedItem.name}>`}
    />
  );
}

function useActionTitle() {
  const currentApplication = useFrontmostApplicationName();
  return currentApplication ? `Paste Password into ${currentApplication}` : "Paste Password";
}

export default PastePasswordAction;

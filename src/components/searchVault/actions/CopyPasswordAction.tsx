import { Clipboard, Icon, Keyboard, showToast, Toast } from "@raycast/api";
import { markItemUsed } from "~/utils/recentItem";
import ActionWithReprompt from "~/components/actions/ActionWithReprompt";
import { useSelectedVaultItem } from "~/components/searchVault/context/vaultItem";
import { getTransientCopyPreference } from "~/utils/preferences";
import useGetUpdatedVaultItem from "~/components/searchVault/utils/useGetUpdatedVaultItem";
import { captureException } from "~/utils/development";
import { showCopySuccessMessage } from "~/utils/clipboard";

function CopyPasswordAction({ shortcut }: { shortcut?: Keyboard.Shortcut }) {
  const selectedItem = useSelectedVaultItem();
  const getUpdatedVaultItem = useGetUpdatedVaultItem();

  if (!selectedItem.login?.password) return null;

  const handleCopyPassword = async () => {
    try {
      const password = await getUpdatedVaultItem(selectedItem, (item) => item.login?.password, "Getting password...");
      if (password) {
        await Clipboard.copy(password, { concealed: getTransientCopyPreference("password") });
        markItemUsed(selectedItem.id);
        await showCopySuccessMessage("Copied password to clipboard");
      }
    } catch (error) {
      await showToast(Toast.Style.Failure, "Failed to get password");
      captureException("Failed to copy password", error);
    }
  };

  return (
    <ActionWithReprompt
      title="Copy Password"
      icon={Icon.Key}
      onAction={handleCopyPassword}
      shortcut={
        shortcut ?? {
          macOS: { key: "p", modifiers: ["cmd", "shift"] },
          Windows: { key: "p", modifiers: ["ctrl", "shift"] },
        }
      }
      repromptDescription={`Copying the password of <${selectedItem.name}>`}
    />
  );
}

export default CopyPasswordAction;

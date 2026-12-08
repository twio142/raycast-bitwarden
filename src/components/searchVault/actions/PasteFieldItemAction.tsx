import { Action, Clipboard, Icon, Keyboard, showToast, Toast } from "@raycast/api";
import { useContext } from "react";
import VaultItemContext from "~/components/searchVault/context/vaultItem";
import { markItemUsed } from "~/utils/recentItem";
import { captureException } from "~/utils/development";
import useFrontmostApplicationName from "~/utils/hooks/useFrontmostApplicationName";

type PasteFieldItemActionProps = {
  label: string;
  content: string | number | Clipboard.Content;
  shortcut?: Keyboard.Shortcut;
};

function PasteFieldItemAction({ label, content, shortcut }: PasteFieldItemActionProps) {
  const vaultItem = useContext(VaultItemContext);
  const currentApplication = useFrontmostApplicationName();

  const tryPaste = async () => {
    try {
      await Clipboard.paste(content);
      markItemUsed(vaultItem?.id);
    } catch (error) {
      await showToast(Toast.Style.Failure, `Failed to paste ${label}`);
      captureException(`Failed to paste field: ${label}`, error);
    }
  };

  return (
    <Action
      title={currentApplication ? `Paste ${label} into ${currentApplication}` : `Paste ${label}`}
      icon={Icon.Window}
      onAction={tryPaste}
      shortcut={shortcut}
    />
  );
}

export default PasteFieldItemAction;

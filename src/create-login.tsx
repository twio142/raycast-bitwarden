import { Action, ActionPanel, Clipboard, Form, Icon, PopToRootType, showHUD, showToast, Toast } from "@raycast/api";
import { FormValidation, useForm } from "@raycast/utils";
import { useEffect, useState } from "react";
import { DebuggingBugReportingActionSection } from "~/components/actions";
import RootErrorBoundary from "~/components/RootErrorBoundary";
import { FOLDER_OPTIONS } from "~/constants/general";
import { BitwardenProvider, useBitwarden } from "~/context/bitwarden";
import { SessionProvider } from "~/context/session";
import { useVaultContext, VaultProvider } from "~/context/vault";
import { getPasswordGeneratorOptions } from "./utils/passwords";
import { platform } from "~/utils/platform";

type CreateItemType = "login" | "note";

type CreateLoginFormValues = {
  name: string;
  username: string;
  visiblePassword: string;
  hiddenPassword: string;
  note: string;
  folderId: string;
  uri: string;
};

const CreateLoginCommand = () => (
  <RootErrorBoundary>
    <BitwardenProvider>
      <SessionProvider unlock>
        <VaultProvider>
          <CreateLoginComponent />
        </VaultProvider>
      </SessionProvider>
    </BitwardenProvider>
  </RootErrorBoundary>
);

function CreateLoginComponent() {
  const bitwarden = useBitwarden();
  const { folders } = useVaultContext();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [itemType, setItemType] = useState<CreateItemType>("login");
  const isNote = itemType === "note";
  const itemLabel = isNote ? "Note" : "Login";

  async function onSubmit(values: CreateLoginFormValues) {
    const toast = await showToast({ title: `Creating ${itemLabel}...`, style: Toast.Style.Animated });
    setIsSubmitting(true);
    try {
      const { name, username, visiblePassword, hiddenPassword, note, folderId, uri } = values;
      const effectiveFolderId = folderId === FOLDER_OPTIONS.NO_FOLDER ? null : folderId;
      const { error } = isNote
        ? await bitwarden.createSecureNoteItem({ name, notes: note, folderId: effectiveFolderId })
        : await bitwarden.createLoginItem({
            name,
            username: username || undefined,
            password: showPassword ? visiblePassword : hiddenPassword,
            folderId: effectiveFolderId,
            uri: uri || undefined,
          });
      if (error) throw error;

      toast.style = Toast.Style.Success;
      toast.title = `${itemLabel} created`;
      toast.message = name;
      reset();
      await showHUD(`${itemLabel} created: ${name}`, {
        clearRootSearch: true,
        popToRootType: PopToRootType.Immediate,
      });
    } catch (error) {
      toast.style = Toast.Style.Failure;
      toast.title = `Failed to create ${itemLabel.toLowerCase()}`;
      toast.message = undefined;
    } finally {
      setIsSubmitting(false);
    }
  }

  const [showPassword, setShowPassword] = useState(false);

  const { itemProps, handleSubmit, focus, reset } = useForm<CreateLoginFormValues>({
    onSubmit,
    initialValues: {
      name: "",
      username: "",
      visiblePassword: "",
      hiddenPassword: "",
      note: "",
      folderId: FOLDER_OPTIONS.NO_FOLDER,
      uri: "",
    },
    validation: {
      name: FormValidation.Required,
      visiblePassword: !isNote && showPassword ? FormValidation.Required : undefined,
      hiddenPassword: !isNote && !showPassword ? FormValidation.Required : undefined,
      note: isNote ? FormValidation.Required : undefined,
    },
  });

  const togglePasswordVisibility = () => {
    setShowPassword((prev) => {
      const next = !prev;
      setTimeout(() => (next ? focus("visiblePassword") : focus("hiddenPassword")), 0);
      return next;
    });
  };

  useEffect(() => {
    focus("name");
  }, []);

  const generatePassword = async () => {
    if (isSubmitting) return;

    const toast = await showToast({ title: "Generating password...", style: Toast.Style.Animated });

    try {
      const options = await getPasswordGeneratorOptions();
      const generatedPassword = await bitwarden.generatePassword(options);
      itemProps.visiblePassword.onChange?.(generatedPassword);
      itemProps.hiddenPassword.onChange?.(generatedPassword);
      await Clipboard.copy(generatedPassword);
      toast.title = "Password generated and copied";
      toast.style = Toast.Style.Success;
    } catch (error) {
      toast.title = "Failed to generate password";
      toast.style = Toast.Style.Failure;
    }
  };

  const passwordFieldProps: Partial<Form.TextField.Props> = {
    title: "Password",
    placeholder: "Enter password",
    onChange: (value: string) => {
      itemProps.visiblePassword.onChange?.(value);
      itemProps.hiddenPassword.onChange?.(value);
    },
  };

  return (
    <Form
      isLoading={isSubmitting}
      actions={
        <ActionPanel>
          <Action.SubmitForm title={`Create ${itemLabel}`} onSubmit={handleSubmit} icon={Icon.NewDocument} />
          {!isNote && (
            <>
              <Action
                icon={showPassword ? Icon.EyeDisabled : Icon.Eye}
                title={showPassword ? "Hide Password" : "Show Password"}
                onAction={togglePasswordVisibility}
                shortcut={{ macOS: { key: "e", modifiers: ["cmd"] }, Windows: { key: "e", modifiers: ["ctrl"] } }}
              />
              <Action
                icon={Icon.Key}
                title="Generate Password"
                onAction={generatePassword}
                shortcut={{ macOS: { key: "n", modifiers: ["cmd"] }, Windows: { key: "g", modifiers: ["ctrl"] } }}
              />
            </>
          )}
          <DebuggingBugReportingActionSection />
        </ActionPanel>
      }
    >
      <Form.Dropdown
        id="itemType"
        title="Type"
        value={itemType}
        onChange={(value) => setItemType(value as CreateItemType)}
        storeValue={false}
      >
        <Form.Dropdown.Item value="login" title="Login" icon={Icon.Globe} />
        <Form.Dropdown.Item value="note" title="Note" icon={Icon.Document} />
      </Form.Dropdown>
      <Form.TextField {...itemProps.name} title="Name" placeholder="GitHub, Gmail" storeValue={false} />
      <Form.Dropdown {...itemProps.folderId} title="Folder" placeholder="Select folder" storeValue={false}>
        {folders.map((folder) => (
          <Form.Dropdown.Item
            key={folder.id}
            value={folder.id ?? FOLDER_OPTIONS.NO_FOLDER}
            title={folder.name}
            icon={Icon.Folder}
          />
        ))}
      </Form.Dropdown>
      {isNote ? (
        <Form.TextArea {...itemProps.note} title="Notes" placeholder="Enter notes" storeValue={false} />
      ) : (
        <>
          <Form.TextField {...itemProps.username} title="Username" placeholder="john.doe@mail.com" storeValue={false} />
          <Form.TextField {...itemProps.uri} title="Website URI" placeholder="example.com" storeValue={false} />
          {showPassword ? (
            <Form.TextField {...itemProps.visiblePassword} {...passwordFieldProps} />
          ) : (
            <Form.PasswordField {...itemProps.hiddenPassword} {...passwordFieldProps} />
          )}
          <Form.Description
            title=""
            text={`Press ${platform === "macos" ? "⌘" : "Ctrl"} E to ${
              showPassword ? "hide" : "show"
            } password\nPress ${platform === "macos" ? "⌘" : "Ctrl"} N to generate password`}
          />
        </>
      )}
    </Form>
  );
}

export default CreateLoginCommand;

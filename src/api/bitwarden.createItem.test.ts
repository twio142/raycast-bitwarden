import { Bitwarden } from "~/api/bitwarden";
import { Item, ItemType } from "~/types/vault";
import { captureException } from "~/utils/development";

jest.mock("execa", () => ({
  execa: jest.fn(),
  ExecaChildProcess: Object,
  ExecaError: class extends Error {},
  ExecaReturnValue: Object,
}));

jest.mock("~/utils/platform", () => ({ platform: "macos" }));

/** Shape of `bw get template item`: every type-specific section starts out null */
const itemTemplate = () => ({
  passwordHistory: [],
  revisionDate: null,
  creationDate: null,
  deletedDate: null,
  organizationId: null,
  collectionIds: null,
  folderId: null,
  type: 1,
  name: "Item name",
  notes: "Some notes about this item.",
  favorite: false,
  fields: [],
  login: null,
  secureNote: null,
  card: null,
  identity: null,
  sshKey: null,
  reprompt: 0,
});

/** Shape of `bw get template item.login` */
const loginTemplate = () => ({
  uris: [],
  username: "jdoe",
  password: "myp@ssword123",
  totp: "JBSWY3DPEHPK3PXP",
});

const encode = (input: string) => Buffer.from(input, "utf8").toString("base64");
const decode = (encoded: string): Record<string, unknown> =>
  JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));

/**
 * Stands in for the Bitwarden instance, so the item-building logic runs without the CLI:
 * `exec` echoes the decoded payload back as the created item, the way `bw create item` does.
 */
function createFakeBitwarden() {
  const fake = {
    getTemplate: jest.fn((type: string): Promise<{ result?: object; error?: Error }> => {
      if (type === "item") return Promise.resolve({ result: itemTemplate() });
      if (type === "item.login") return Promise.resolve({ result: loginTemplate() });
      return Promise.resolve({ error: new Error(`Unknown template: ${type}`) });
    }),
    encode: jest.fn((input: string) => Promise.resolve({ result: encode(input) })),
    exec: jest.fn((args: string[]) =>
      Promise.resolve({
        stdout: JSON.stringify({ ...decode(args[2] ?? ""), object: "item", id: "new-item-id" }),
      })
    ),
    handleCommonErrors: jest.fn((): Promise<{ error?: Error }> => Promise.resolve({})),
  };
  return { fake, bitwarden: fake as unknown as Bitwarden };
}

/** The item payload that was handed to `bw create item` */
function sentItem(fake: ReturnType<typeof createFakeBitwarden>["fake"]): Record<string, unknown> {
  expect(fake.exec).toHaveBeenCalledTimes(1);
  return decode(fake.exec.mock.calls[0]?.[0][2] ?? "");
}

describe("Bitwarden.createSecureNoteItem", () => {
  const createSecureNoteItem = (bitwarden: Bitwarden, ...args: Parameters<Bitwarden["createSecureNoteItem"]>) =>
    Bitwarden.prototype.createSecureNoteItem.call(bitwarden, ...args);

  beforeEach(() => {
    jest.mocked(captureException).mockClear();
  });

  it("sends a secure note item with the given name, notes and folder", async () => {
    const { fake, bitwarden } = createFakeBitwarden();

    await createSecureNoteItem(bitwarden, { name: "Wi-Fi", notes: "SSID: home\nKey: hunter2", folderId: "folder-1" });

    const item = sentItem(fake);
    expect(item.type).toBe(ItemType.NOTE);
    expect(item.name).toBe("Wi-Fi");
    expect(item.notes).toBe("SSID: home\nKey: hunter2");
    expect(item.folderId).toBe("folder-1");
    expect(item.secureNote).toEqual({ type: 0 });
  });

  it("does not include a login section", async () => {
    const { fake, bitwarden } = createFakeBitwarden();

    await createSecureNoteItem(bitwarden, { name: "Note", notes: "text", folderId: null });

    expect(sentItem(fake)).not.toHaveProperty("login");
    expect(fake.getTemplate).not.toHaveBeenCalledWith("item.login");
  });

  it("replaces the template's placeholder notes", async () => {
    const { fake, bitwarden } = createFakeBitwarden();

    await createSecureNoteItem(bitwarden, { name: "Note", notes: "", folderId: null });

    expect(sentItem(fake).notes).toBeNull();
  });

  it("stores the item without a folder when folderId is null", async () => {
    const { fake, bitwarden } = createFakeBitwarden();

    await createSecureNoteItem(bitwarden, { name: "Note", notes: "text", folderId: null });

    expect(sentItem(fake).folderId).toBeNull();
  });

  it("creates the item through `bw create item` and resets the vault timeout", async () => {
    const { fake, bitwarden } = createFakeBitwarden();

    await createSecureNoteItem(bitwarden, { name: "Note", notes: "text", folderId: null });

    const [args, options] = fake.exec.mock.calls[0] as unknown as [string[], Record<string, unknown>];
    expect(args.slice(0, 2)).toEqual(["create", "item"]);
    expect(options).toEqual({ resetVaultTimeout: true });
  });

  it("returns the item the CLI created", async () => {
    const { bitwarden } = createFakeBitwarden();

    const { result, error } = await createSecureNoteItem(bitwarden, { name: "Note", notes: "text", folderId: null });

    expect(error).toBeUndefined();
    expect(result).toMatchObject<Partial<Item>>({ id: "new-item-id", name: "Note", type: ItemType.NOTE });
  });

  it("returns the handled error when the item template cannot be loaded", async () => {
    const { fake, bitwarden } = createFakeBitwarden();
    const handledError = new Error("Vault is locked");
    fake.getTemplate.mockResolvedValueOnce({ error: new Error("template failed") });
    fake.handleCommonErrors.mockResolvedValueOnce({ error: handledError });

    const { result, error } = await createSecureNoteItem(bitwarden, { name: "Note", notes: "text", folderId: null });

    expect(error).toBe(handledError);
    expect(result).toBeUndefined();
    expect(fake.exec).not.toHaveBeenCalled();
    expect(captureException).toHaveBeenCalledWith("Failed to create secure note item", expect.any(Error));
  });

  it("rethrows a CLI failure that is not a common error", async () => {
    const { fake, bitwarden } = createFakeBitwarden();
    const cliError = new Error("bw crashed");
    fake.exec.mockRejectedValueOnce(cliError);

    await expect(createSecureNoteItem(bitwarden, { name: "Note", notes: "text", folderId: null })).rejects.toBe(
      cliError
    );
  });
});

describe("Bitwarden.createLoginItem", () => {
  const createLoginItem = (bitwarden: Bitwarden, ...args: Parameters<Bitwarden["createLoginItem"]>) =>
    Bitwarden.prototype.createLoginItem.call(bitwarden, ...args);

  it("still sends a login item with username, password and URI", async () => {
    const { fake, bitwarden } = createFakeBitwarden();

    await createLoginItem(bitwarden, {
      name: "GitHub",
      username: "octocat",
      password: "s3cret",
      folderId: null,
      uri: "github.com",
    });

    const item = sentItem(fake);
    expect(item.type).toBe(ItemType.LOGIN);
    expect(item.notes).toBeNull();
    expect(item.secureNote).toBeNull();
    expect(item.login).toEqual({
      username: "octocat",
      password: "s3cret",
      totp: null,
      uris: [{ match: null, uri: "github.com" }],
    });
  });
});

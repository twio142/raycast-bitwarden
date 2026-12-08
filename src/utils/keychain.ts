/**
 * Master password storage in the macOS login keychain, via `/usr/bin/security`.
 *
 * - Saving goes through `security -i` with the command on stdin, so the password never appears in argv (`ps`).
 * - `find-generic-password -w` prints a password with non-ASCII bytes as hex; that output is decoded back.
 * - Everything is a no-op off macOS, and nothing here throws: failures yield `undefined` / `false`.
 */
import { getPreferenceValues } from "@raycast/api";
import { execa } from "execa";
import { captureException } from "~/utils/development";
import { platform } from "~/utils/platform";

const SECURITY_BIN = "/usr/bin/security";
const SERVICE = "raycast-bitwarden-master-password";
const LABEL = "Raycast Bitwarden master password";
const TIMEOUT_MS = 5000;

/** The keychain account: the API client ID, so a different Bitwarden account never gets the wrong password. */
function getAccount(): string | undefined {
  if (platform !== "macos") return undefined;
  const account = getPreferenceValues<Preferences>().clientId?.trim();
  // Must be safe inside double quotes on the `security -i` command line.
  if (!account || /["\\\s]/.test(account)) return undefined;
  return account;
}

/** Quotes a value for the `security -i` command line: backslash-escape `"` and `\`. */
function quote(value: string): string {
  return `"${value.replace(/[\\"]/g, "\\$&")}"`;
}

function findArgs(account: string, ...extra: string[]): string[] {
  return ["find-generic-password", "-a", account, "-s", SERVICE, ...extra];
}

export async function getKeychainMasterPassword(): Promise<string | undefined> {
  const account = getAccount();
  if (!account) return undefined;
  try {
    const { stdout } = await execa(SECURITY_BIN, findArgs(account, "-w"), {
      timeout: TIMEOUT_MS,
      stripFinalNewline: false,
    });
    const value = stdout.replace(/\n$/, "");
    if (!value) return undefined;

    // Hex-looking output is either a non-ASCII password printed as hex, or a plain password that looks like hex.
    // `-g` tells them apart: it prints `password: 0x<HEX> ...` only in the first case.
    if (/^(?:[0-9a-f]{2})+$/i.test(value)) {
      const { stderr } = await execa(SECURITY_BIN, findArgs(account, "-g"), { timeout: TIMEOUT_MS });
      if (/^password: 0x/m.test(stderr)) return Buffer.from(value, "hex").toString("utf8");
    }
    return value;
  } catch {
    // Not found (exit 44) or keychain unavailable.
    return undefined;
  }
}

/** Saves (or replaces) the password. Returns whether it reads back identically afterwards. */
export async function saveKeychainMasterPassword(password: string): Promise<boolean> {
  const account = getAccount();
  // A line break would end the `security -i` command early.
  if (!account || !password || /[\r\n]/.test(password)) return false;
  try {
    const command = `add-generic-password -U -a ${quote(account)} -s ${quote(SERVICE)} -l ${quote(LABEL)} -w ${quote(
      password
    )}\n`;
    await execa(SECURITY_BIN, ["-i"], { input: command, timeout: TIMEOUT_MS });
  } catch {
    // Don't log the error: its stdout/stderr may echo the command, which contains the password.
    captureException("Failed to save master password to keychain", new Error("security -i failed"));
    return false;
  }
  // `security -i` doesn't reliably report a failed command through its exit code, so verify.
  const saved = (await getKeychainMasterPassword()) === password;
  if (!saved) {
    captureException("Failed to save master password to keychain", new Error("Read-back mismatch"));
    await deleteKeychainMasterPassword();
  }
  return saved;
}

export async function deleteKeychainMasterPassword(): Promise<void> {
  const account = getAccount();
  if (!account) return;
  try {
    await execa(SECURITY_BIN, ["delete-generic-password", "-a", account, "-s", SERVICE], { timeout: TIMEOUT_MS });
  } catch {
    // Nothing saved.
  }
}

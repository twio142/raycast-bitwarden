import { Keyboard } from "@raycast/api";
import { Children, cloneElement, isValidElement, ReactNode } from "react";

/** ⌘↵ / Ctrl+↵. Raycast assigns it to the second action itself, but Tinycast doesn't. */
export const SECONDARY_ACTION_SHORTCUT: Keyboard.Shortcut = {
  macOS: { key: "return", modifiers: ["cmd"] },
  Windows: { key: "return", modifiers: ["ctrl"] },
};

export type ComponentOrdererProps = {
  /**
   * Key of the child that should appear first. Others stay in their original order.
   * The key is the value of the `data-order-key` attribute of the child.
   */
  first?: string;
  /**
   * Shortcut passed as the `shortcut` prop to whichever child ends up second, replacing its own.
   * Children must accept a `shortcut` prop. Pass `null` to leave the second child as is.
   */
  secondShortcut?: Keyboard.Shortcut | null;
  children?: ReactNode;
};

const ComponentOrderer = ({ first, secondShortcut = SECONDARY_ACTION_SHORTCUT, children }: ComponentOrdererProps) => {
  const childArray = Children.toArray(children);

  const firstIndex = first
    ? childArray.findIndex((child) => {
        if (!isValidElement(child) || !child.props) return false;
        const props = child.props as Record<string, string>;
        return props && props["data-order-key"] === first;
      })
    : -1;

  const ordered =
    firstIndex <= 0
      ? childArray
      : [childArray[firstIndex], ...childArray.slice(0, firstIndex), ...childArray.slice(firstIndex + 1)];

  const second = ordered[1];
  if (secondShortcut && isValidElement<{ shortcut?: Keyboard.Shortcut }>(second)) {
    ordered[1] = cloneElement(second, { shortcut: secondShortcut });
  }

  return <>{ordered}</>;
};

export default ComponentOrderer;

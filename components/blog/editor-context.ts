"use client";

import { createContext, useContext } from "react";
import type { MediaItem } from "@/lib/blog/types";

/** What the blocks inside the editor need from the screen around it. */
export type EditorTools = {
  picture: (id: string) => MediaItem | undefined;
  choose: (options: { title: string; multiple: boolean; onPick: (items: MediaItem[]) => void }) => void;
};

export const EditorToolsContext = createContext<EditorTools>({ picture: () => undefined, choose: () => {} });

export function useEditorTools(): EditorTools {
  return useContext(EditorToolsContext);
}

"use client";

import { useEffect } from "react";

const QUESTION = "You have changes that are not saved. Leave without saving them?";
let unsaved = false;

/** Asks first if something on the page is not saved. Call it before leaving the page from code. */
export function mayLeave(): boolean {
  if (!unsaved) return true;
  const leave = window.confirm(QUESTION);
  if (leave) unsaved = false;
  return leave;
}

/** While `dirty`, links and closing the tab ask first. The browser's Back button inside the dashboard does not. */
export function useUnsavedChanges(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    unsaved = true;
    const onUnload = (event: BeforeUnloadEvent) => {
      if (unsaved) event.preventDefault();
    };
    const onClick = (event: MouseEvent) => {
      if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (!link || link.target === "_blank" || link.getAttribute("href")?.startsWith("#") || mayLeave()) return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener("beforeunload", onUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      unsaved = false;
      window.removeEventListener("beforeunload", onUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [dirty]);
}

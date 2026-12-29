import { useEffect } from "react";

const BRAND = "SWEG Healthy Club";

/** Keeps the browser tab title in sync with the page and the language. */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} - ${BRAND}`;
  }, [title]);
}

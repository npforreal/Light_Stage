import "@testing-library/jest-dom";
import { beforeEach } from "vitest";
import { useLocaleStore, LOCALE_STORAGE_KEY } from "../i18n";

beforeEach(() => {
  useLocaleStore.setState({ locale: "vi" });
  if (typeof localStorage !== "undefined") {
    try {
      localStorage.setItem(LOCALE_STORAGE_KEY, "vi");
    } catch {
      // ignore
    }
  }
  if (typeof document !== "undefined" && document.documentElement) {
    document.documentElement.lang = "vi";
  }
});

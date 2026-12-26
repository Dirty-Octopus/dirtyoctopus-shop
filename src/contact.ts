import { $, copy } from "./common";

for (const button of document.querySelectorAll<HTMLButtonElement>(
  "[data-copy-contact]",
)) {
  const value = $(
    `[data-contact="${button.dataset.copyContact}"]`,
  ).textContent!.trim();
  button.addEventListener("click", () => copy(value, button));
}

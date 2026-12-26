import { $ } from "./common";
import "./contact";
import "./demo";

const buy = $<HTMLButtonElement>("#buy");
const dialog = $<HTMLDialogElement>("#purchase-dialog");

// Without dialog support or JavaScript the form opens the static contact page.
buy.form!.addEventListener("submit", (event) => {
  if (typeof dialog.showModal !== "function") return;
  event.preventDefault();
  dialog.showModal();
});
$("#close-purchase").addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (event) => {
  // All content is inside the panel, leaving the dialog itself as the backdrop target.
  if (event.target === dialog) dialog.close();
});
dialog.addEventListener("close", () => buy.focus({ preventScroll: true }));

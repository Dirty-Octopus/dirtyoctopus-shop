import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";
import { visualClick } from "./visual-click";

test("无需开售接口即可阅读手册并下载 macOS 0.2.6 修补版，Windows 仍跟随最新版本", async ({
  page,
}) => {
  await page.route("**/api/**", (route) => route.abort());
  await page.goto("http://127.0.0.1:4183/plugins/spectral-corruptor/");
  for (const language of ["ZH", "EN"]) {
    const link = page.locator(
      `a[href="/manuals/Spectral_Corruptor_Manual_${language}.pdf"]`,
    );
    await expect(link).toBeVisible();
    const response = await page.request.get(
      new URL((await link.getAttribute("href"))!, page.url()).href,
    );
    expect(response.ok()).toBe(true);
    expect((await response.body()).subarray(0, 5).toString()).toBe("%PDF-");
  }
  await expect(page.locator(".install-notice")).toContainText("974329105");
  await expect(page.locator(".install-notice")).toContainText(
    "C:\\Program Files\\Common Files\\VST3",
  );
  await expect(page.locator("#download-windows")).toHaveAttribute(
    "href",
    "https://github.com/Dirty-Octopus/spectral-corruptor-plugin/releases/latest/download/SpectralCorruptor-Windows.zip",
  );
  const pkg = "SpectralCorruptor-macOS-0.2.6-fixed.pkg";
  const mac = page.locator("#download-macos");
  await expect(mac).toHaveAttribute("href", `/downloads/${pkg}`);
  await expect(mac).toContainText("0.2.6");
  const pending = page.waitForEvent("download");
  await visualClick(mac);
  const download = await pending;
  expect(download.suggestedFilename()).toBe(pkg);
  const data = await readFile(await download.path());
  expect(createHash("sha256").update(data).digest("hex")).toBe(
    "6c7cbdb367d9fd639f9fa74588eecd79f9b93d80f512d656a410c9be0a4343f1",
  );
});

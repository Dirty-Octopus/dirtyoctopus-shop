import { test, expect } from "@playwright/test";
import { visualClick } from "./visual-click";
import siteConfig from "../../public/site-config.json" with { type: "json" };

test("旧开售链接跳转至插件页，购买弹窗可复制个人联系方式和关闭", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/api/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: {
        async writeText(value: string) {
          document.body.dataset.copied = value;
        },
      },
    });
  });
  await page.goto("http://127.0.0.1:4183/waiting/");
  await expect(page).toHaveURL(/\/plugins\/spectral-corruptor\/$/);
  const buy = page.locator("#buy");
  await visualClick(buy);
  const dialog = page.getByRole("dialog", { name: "联系我购买" });
  await expect(dialog.locator("[data-contact]")).toHaveText([
    siteConfig.wechat,
    siteConfig.qq,
    siteConfig.email,
    siteConfig.discord,
  ]);
  await expect(dialog).not.toContainText(siteConfig.qqGroup);
  for (const channel of ["wechat", "qq", "email", "discord"] as const) {
    const button = dialog.locator(`[data-copy-contact="${channel}"]`);
    await button.click();
    await expect(button).toHaveText("已复制");
    await expect(page.locator("body")).toHaveAttribute(
      "data-copied",
      siteConfig[channel],
    );
  }
  await dialog.getByRole("button", { name: "关闭" }).click();
  await expect(dialog).toBeHidden();
  await visualClick(buy);
  await expect(dialog).toBeVisible();
  await page.mouse.click(10, 10);
  await expect(dialog).toBeHidden();
  expect(requests).toEqual([]);
});

test("剪贴板受限时可在弹窗内手动复制联系信息", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", { value: undefined }),
  );
  await page.goto("http://127.0.0.1:4183/plugins/spectral-corruptor/");
  await visualClick(page.locator("#buy"));
  await page.getByRole("button", { name: "复制微信号" }).click();
  await expect(page.locator("#purchase-dialog #message")).toContainText(
    "手动复制",
  );
  await expect(page.locator('[data-contact="wechat"]')).toHaveText(
    siteConfig.wechat,
  );
});

test("脚本无法加载时，购买按钮仍能打开静态联系方式", async ({ browser }) => {
  const page = await browser.newPage({ javaScriptEnabled: false });
  await page.goto("http://127.0.0.1:4183/plugins/spectral-corruptor/");
  await page.locator("#buy").click();
  await expect(page).toHaveURL(/\/contact\/\??$/);
  await expect(page.locator('[data-contact="wechat"]')).toHaveText(
    siteConfig.wechat,
  );
  await expect(page.locator('[data-contact="qq"]')).toHaveText(siteConfig.qq);
  await page.close();
});

test("支持者/文字按纯文本展示，前台没有编辑表单", async ({ page }) => {
  await page.route("**/api/supporters", (r) =>
    r.fulfill({
      json: {
        supporters: [
          {
            display_name: "<img src=x>",
            message: "你好\n<script>test</script>",
          },
        ],
        next_cursor: null,
      },
    }),
  );
  let wordsRequests = 0;
  await page.route("**/api/words", (r) => {
    wordsRequests++;
    return r.abort();
  });
  await page.goto("http://127.0.0.1:4183/supporters/");
  await expect(page.locator("#public-content")).toContainText("<img src=x>");
  await expect(page.locator("#public-content img, #main form")).toHaveCount(0);
  await page.goto("http://127.0.0.1:4183/words/");
  await expect(page.locator("#public-content")).toContainText(
    "祝你开心幸福，就这样吧。",
  );
  expect(wordsRequests).toBe(0);
  await expect(
    page.locator("#public-content script, #main textarea"),
  ).toHaveCount(0);
});
test("内容管理入口可录入和修改支持者、保存文字（模拟 Access 后 API）", async ({
  page,
}) => {
  let entry: any = null,
    words = "",
    saved = 0;
  await page.route("**/api/admin/supporters**", async (r) => {
    if (r.request().method() === "POST") {
      entry = {
        ...r.request().postDataJSON(),
        order_id: "DO-ABCDEF1234567890",
      };
      saved++;
      await r.fulfill({ json: { ok: true } });
    } else
      await r.fulfill({
        json: {
          supporters: entry ? [entry] : [],
          next_cursor: null,
          supporter: entry,
        },
      });
  });
  await page.route("**/api/admin/words", async (r) => {
    if (r.request().method() === "POST")
      words = r.request().postDataJSON().body;
    await r.fulfill({ json: { content: { body: words } } });
  });
  await page.goto("/console/content/");
  await page.locator("#supporter-order").fill("DO-ABCDEF1234567890");
  await page.locator("#supporter-name").fill("支持者");
  await page.locator("#supporter-message").fill("谢谢");
  await visualClick(page.locator("#save-supporter"));
  await expect(page.locator("#supporter-result")).toHaveText("留名已保存。");
  expect(saved).toBe(1);
  await page.locator("#words-body").fill("我想说的话\n第二行");
  await visualClick(page.locator("#save-words"));
  await expect(page.locator("#message")).toHaveText(
    "后台草稿已保存；前台文字需更新静态页面并部署。",
  );
  expect(words).toContain("第二行");
});
test("新增两组 A/B 音频能实际解码播放，切换片段停止上一段", async ({
  page,
}) => {
  await page.goto("http://127.0.0.1:4183/plugins/spectral-corruptor/");
  for (const track of ["additive-pads", "cool-arps"]) {
    await page.locator("#demo-track").selectOption(track);
    await expect(page.locator("#demo-audio")).toHaveAttribute(
      "src",
      `/assets/audio/${track}-before.mp3`,
    );
    await visualClick(page.locator("#demo-play"));
    await expect
      .poll(() =>
        page
          .locator("#demo-audio")
          .evaluate((el) => (el as HTMLAudioElement).currentTime),
      )
      .toBeGreaterThan(0.1);
    await visualClick(page.locator("[data-demo=after]"));
    await expect(page.locator("#demo-audio")).toHaveAttribute(
      "src",
      `/assets/audio/${track}-after.mp3`,
    );
    await expect
      .poll(() =>
        page
          .locator("#demo-audio")
          .evaluate((el) => (el as HTMLAudioElement).paused),
      )
      .toBe(false);
  }
});

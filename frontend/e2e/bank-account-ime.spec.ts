import { expect, test } from "@playwright/test";

import { userSession, useSession } from "./helpers";

// The holder's name on the bank account dialog is typed with a Vietnamese
// input method (Telex/VNI): the word is composed in place, "Nguye" →
// "Nguyê" → "Nguyễn", before it is committed. Rewriting the field's value
// on every key (it used to be put in capitals as typed) breaks that
// composition — letters jumped and doubled. The field shows capitals with
// CSS and the name is put in capitals when saved.
test("the holder's name takes a word composed by a Vietnamese input method", async ({
  page,
}) => {
  await useSession(page, userSession());
  await page.goto("/wallet/withdraw");
  await page.getByRole("button", { name: "Thêm tài khoản" }).click();
  const holder = page.getByRole("dialog").getByLabel("Tên chủ tài khoản");
  await holder.click();

  // What an input method sends while "Nguyễn Văn" is typed in Telex.
  const cdp = await page.context().newCDPSession(page);
  const compose = async (steps: string[]) => {
    for (const text of steps) {
      await cdp.send("Input.imeSetComposition", {
        text,
        selectionStart: text.length,
        selectionEnd: text.length,
      });
    }
    await cdp.send("Input.insertText", { text: steps[steps.length - 1] });
  };
  await compose(["N", "Ng", "Ngu", "Nguy", "Nguye", "Nguyê", "Nguyên", "Nguyễn"]);
  await page.keyboard.press("Space");
  await compose(["V", "Va", "Vă", "Văn"]);

  await expect(holder).toHaveValue("Nguyễn Văn");
  // Shown in capitals all the same.
  await expect(holder).toHaveCSS("text-transform", "uppercase");
});

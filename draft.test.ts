import assert from "node:assert/strict";
import test from "node:test";
import { isSuggestionSelected, toggleSuggestionInDraft } from "./draft.ts";

test("empty draft inserts first suggestion", () => {
  const res = toggleSuggestionInDraft("", [], "Первый шаг");
  assert.equal(res.text, "Первый шаг");
  assert.equal(isSuggestionSelected(res.text, "Первый шаг"), true);
});

test("clicking multiple suggestions appends with two newlines without overwriting", () => {
  const r1 = toggleSuggestionInDraft("", [], "Первый шаг");
  const r2 = toggleSuggestionInDraft(r1.text, r1.mentions, "Второй шаг");
  assert.equal(r2.text, "Первый шаг\n\nВторой шаг");
  assert.equal(isSuggestionSelected(r2.text, "Первый шаг"), true);
  assert.equal(isSuggestionSelected(r2.text, "Второй шаг"), true);
  assert.equal(isSuggestionSelected(r2.text, "Третий шаг"), false);

  const r3 = toggleSuggestionInDraft(r2.text, r2.mentions, "Третий шаг");
  assert.equal(r3.text, "Первый шаг\n\nВторой шаг\n\nТретий шаг");
});

test("clicking an already selected suggestion toggles it off cleanly", () => {
  const r1 = toggleSuggestionInDraft("Первый шаг\n\nВторой шаг\n\nТретий шаг", [], "Второй шаг");
  assert.equal(r1.text, "Первый шаг\n\nТретий шаг");

  const r2 = toggleSuggestionInDraft(r1.text, [], "Первый шаг");
  assert.equal(r2.text, "Третий шаг");

  const r3 = toggleSuggestionInDraft(r2.text, [], "Третий шаг");
  assert.equal(r3.text, "");
});

test("preserves existing user text and normalizes trailing whitespace to exactly two newlines", () => {
  const r1 = toggleSuggestionInDraft("Привет!\n", [], "Проверь логи");
  assert.equal(r1.text, "Привет!\n\nПроверь логи");
});

test("preserves and rebases mentions when appending or removing suggestions", () => {
  const m = [{ from: 0, to: 6, label: "@file" }];
  const r1 = toggleSuggestionInDraft("@file сделай правку", m, "Добавь тесты");
  assert.equal(r1.text, "@file сделай правку\n\nДобавь тесты");
  assert.deepEqual(r1.mentions, m);

  const m2 = [{ from: 12, to: 17, label: "@file" }];
  const r2 = toggleSuggestionInDraft("Первый шаг\n\n@file проверь", m2, "Первый шаг");
  assert.equal(r2.text, "@file проверь");
  assert.deepEqual(r2.mentions, [{ from: 0, to: 5, label: "@file" }]);
});

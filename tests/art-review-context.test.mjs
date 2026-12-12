import test from "node:test";
import assert from "node:assert/strict";
import { reviewSelection, reviewSourceGuide, reviewStarters } from "../lib/art-review-context.ts";

const reference = { source: "灵感素材", label: "不应拼入系统消息的标题" };
const work = { source: "原创作品" };

test("新对话只选素材：先指出可借鉴之处，不擅自改稿", () => {
  const guide = reviewSourceGuide([reference], false, false);
  assert.match(guide, /新对话/);
  assert.match(guide, /仅选了「灵感积累」的 1 项/);
  assert.match(guide, /在用户澄清前禁止给任何改法/);
  assert.doesNotMatch(guide, /不应拼入系统消息的标题/);
  assert.doesNotMatch(reviewStarters([reference]).join(""), /下一稿|这组作品/);
});

test("追问和分批看图：不反复追问，不把一批当成整轮", () => {
  assert.match(reviewSourceGuide([reference], false, true), /目标已明确就接着讨论/);
  const batch = reviewSourceGuide([reference], true, false);
  assert.match(batch, /仅本批/);
  assert.doesNotMatch(batch, /本轮仅选/);
  assert.match(reviewSourceGuide(undefined, false, true), /缺少完整来源/);
});

test("混选和单独选作品：建议要落在目标作品上", () => {
  const mixed = [reference, work, reference];
  assert.equal(reviewSelection(mixed).summary, "我的作品 1 件 · 灵感积累 2 项");
  assert.match(reviewSourceGuide(mixed, false, false), /按编号区分参考与目标/);
  assert.match(reviewSourceGuide([work], false, false), /直接评议/);
  assert.match(reviewStarters([work]).join(""), /下一稿/);
  assert.match(reviewSourceGuide([], false, true), /没有新选资料/);
});

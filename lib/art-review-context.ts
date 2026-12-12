import type { ReviewMaterial } from "./art-review-contract";

type Selection = ReadonlyArray<Pick<ReviewMaterial, "source">>;

export function reviewSelection(items: Selection) {
  const works = items.filter((item) => item.source === "原创作品").length;
  const references = items.length - works;
  const summary = [
    works && `我的作品 ${works} 件`,
    references && `灵感积累 ${references} 项`,
  ].filter(Boolean).join(" · ");
  return { works, references, summary };
}

export function reviewStarters(items: Selection) {
  const { works, references } = reviewSelection(items);
  if (references && works) return [
    "我的作品和参考素材，在表达上最大的差异是什么？",
    "素材里哪种技法适合用在我的作品中？",
    "下一稿有哪些值得试的变化，哪些特点应该保留？",
  ];
  if (references) {
    const subject = references === 1 ? "这份素材" : "这些素材";
    return [
      `${subject}最值得借鉴的手法是什么？`,
      `${subject}有哪些作者或出处线索？`,
      "我想借鉴其中的手法，怎样转化为自己的创作？",
    ];
  }
  if (!works) return ["我想分析一张参考图。", "帮我看看自己的作品。", "我想讨论一个创作想法。"];
  return [
    works === 1 ? "这件作品更接近哪些艺术传统？" : "这组作品更接近哪些艺术传统？",
    works === 1 ? "这件作品最值得保留的是什么？" : "哪一件作品更完整？请给出具体理由。",
    "哪些参考技法值得借鉴？下一稿可以怎么试？",
  ];
}

// 只把受约束的来源和数量写入系统消息。标题、笔记和空间名留在资料区。
export function reviewSourceGuide(items: Selection | undefined, batch: boolean, hasHistory: boolean) {
  const rules = [
    "以下对象规则优先于常规评议和修改建议。灵感素材来自「灵感积累」，原创作品来自「我的作品」。存放位置、作者身份、要改的对象是三件事。库别既不能证明也不能排除用户是作者。不能仅凭库别肯定或否定原创性，即使观察记录这样说。问归属时先说资料来源，再核对用户说明、题款及出处；无依据就说作者待确认，不依文件名、空间名或风格相似猜作者。",
  ];
  if (!items) return rules.concat("本轮缺少完整来源清单，按观察记录逐项核对；不清楚修改对象时先问清楚。").join("\n");
  const { works, references, summary } = reviewSelection(items);
  if (batch) return rules.concat(
    `仅本批：${summary}。逐项保留编号、来源及可核实的署名线索。素材只提取具体手法、位置与效果，不为它拟修改方案。不推断其他批次是否有目标作品，也不要向用户提问。`,
  ).join("\n");
  rules.push(hasHistory
    ? "先核对用户此前亲口说明的对象和意图，尊重最新纠正。目标已明确就接着讨论，不重复追问。上轮助手的猜测不算用户确认。"
    : "这是新对话。没有前文可供推断，不把创作档案当成本轮指定的作品或计划。");
  if (!items.length) rules.push("本轮没有新选资料。可以接续前文或讨论想法；别假装看到了图片。需要具体判断且没有对象时，先问想讨论什么。");
  else if (!works) rules.push(
    `本轮仅选了「灵感积累」的 ${references} 项参考素材，没有选「我的作品」。首次讨论时自然点明素材来源，如“你从「灵感积累」选的这张图里，…”；未问作者且无明确出处时不主动冠以画家名或评价原创性。不要称为“你的画”或“不是你的原创”，不要默认这是用户的草稿。`,
    "只问技法、出处或比较就直接回答。若问“怎么改”“下一稿怎么试”等但未指明创作目标，回答限两部分：① 用一两句指出素材里一个具体处理及效果；② 只问一个有用的问题，例如“你想把这种处理用到自己的哪件作品里，还是想据此试一张新稿？”可以提示从「我的作品」补选。在用户澄清前禁止给任何改法、练习步骤或假设性试稿建议。“下一稿”三个字本身不等于已指定了新作。",
    "若用户已说明要临摹、改编、独立练习、直接批评原图，或明确这就是自己要改的稿子，按其意图回答。已描述目标但没给图时，按描述给条件性建议，不声称见过目标作品。",
  );
  else if (references) rules.push(`本轮混选：${summary}。按编号区分参考与目标。借鉴时说明素材的哪个局部产生何种效果、如何转到「我的作品」以及代价；修改建议落在目标作品上。多个目标指代不清时只问要看哪件。`);
  else rules.push(`本轮只选了「我的作品」${works} 件。可以针对选中作品直接评议，用户问修改时给有画面证据的具体尝试，不强求补参考图。`);
  return rules.join("\n");
}

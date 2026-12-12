import { artMaxims, artTopics, dailyArtCatalog, type ArtPalette, type ArtTopic } from "./daily-art-catalog";

type PreferenceText = { text: string; weight: number };

export function getDailyArtDay(now: Date) {
  return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000);
}

function paletteSimilarity(a: ArtPalette, b: ArtPalette) {
  return Math.max(0, 1 - (Math.abs(a[0] - b[0]) * 1.3 + Math.abs(a[1] - b[1]) +
    Math.abs(a[2] - b[2]) + Math.abs(a[3] - b[3])));
}

const topicKeywords = Object.entries(artTopics).map(([topic, words]) => ({
  topic: topic as ArtTopic,
  patterns: words.map((word) => /^[a-z]/i.test(word) ? new RegExp(`\\b${word}\\b`, "iu") : word),
}));

export function chooseDailyArt(day: number, texts: PreferenceText[] = [], palettes: ArtPalette[] = []) {
  const topics = new Map<ArtTopic, number>();
  for (const { text, weight } of texts) {
    for (const { topic, patterns } of topicKeywords) {
      if (patterns.some((pattern) => typeof pattern === "string" ? text.includes(pattern) : pattern.test(text))) {
        topics.set(topic, (topics.get(topic) ?? 0) + weight);
      }
    }
  }

  const ranked = dailyArtCatalog.map((artwork) => {
    const matches = artwork.topics.filter((topic) => topics.has(topic))
      .sort((a, b) => topics.get(b)! - topics.get(a)!);
    const textScore = matches.reduce((score, topic) => score + topics.get(topic)!, 0);
    const nearest = palettes.map((palette) => paletteSimilarity(artwork.palette, palette))
      .sort((a, b) => b - a).slice(0, 2);
    const colorScore = nearest.length ? nearest.reduce((sum, score) => sum + score, 0) / nearest.length : 0;
    return { artwork, matches, textScore, colorScore };
  }).sort((a, b) => b.textScore - a.textScore || b.colorScore - a.colorScore);

  const strongestTextScore = ranked[0].textScore;
  let pool = strongestTextScore > 0 ? ranked.filter(({ textScore }) => textScore > 0).slice(0, 7) : [];
  if (pool.length > 1) {
    const strongMatches = pool.filter(({ textScore }) => textScore >= strongestTextScore * 0.45);
    if (strongMatches.length > 1) pool = strongMatches;
  }
  if (pool.length < 2 && palettes.length) {
    const nearest = ranked.filter((item) => !pool.includes(item) && item.colorScore >= 0.62)
      .sort((a, b) => b.colorScore - a.colorScore).slice(0, 5);
    pool = [...pool, ...nearest];
  }
  if (pool.length === 1) {
    const match = pool[0];
    pool = [match, ...ranked.filter((item) => item !== match && item.artwork.topics.some((topic) => match.artwork.topics.includes(topic))).slice(0, 3)];
  }
  if (pool.length < 2) pool = ranked;

  const index = (length: number) => ((day % length) + length) % length;
  const { artwork, matches, colorScore } = pool[index(pool.length)];
  const reason = matches.length
    ? `与你记录中的${matches.slice(0, 2).map((topic) => `「${topic}」`).join("、")}相呼应`
    : colorScore >= 0.62
      ? "与你收藏或创作的图片色调相近"
      : pool.some((item) => item.matches.length)
        ? "从相近的题材延伸，换个角度看"
        : "馆藏精选";

  return { artwork, reason, maxim: artMaxims[index(artMaxims.length)] };
}

export async function readArtPalette(blob: Blob): Promise<ArtPalette | undefined> {
  try {
    const bitmap = await createImageBitmap(blob);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 24;
      const context = canvas.getContext("2d", { willReadFrequently: true });
      if (!context) return;
      context.fillStyle = "#fff";
      context.fillRect(0, 0, 24, 24);
      context.drawImage(bitmap, 0, 0, 24, 24);
      const { data } = context.getImageData(0, 0, 24, 24);
      let lightness = 0;
      let saturation = 0;
      let warmth = 0;
      let squares = 0;
      for (let i = 0; i < data.length; i += 4) {
        const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
        const light = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        lightness += light;
        saturation += (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
        warmth += (r - b) / 255;
        squares += light * light;
      }
      const count = data.length / 4;
      const average = lightness / count;
      return [average, saturation / count, warmth / count, Math.sqrt(Math.max(0, squares / count - average * average))];
    } finally {
      bitmap.close();
    }
  } catch {
    return undefined;
  }
}

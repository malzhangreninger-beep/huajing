export const journalMoodLabels = ["低落", "一般", "平静", "愉悦", "兴奋"] as const;
export const maxJournalMoodLength = 32;

export type JournalMoodFields = {
  mood: number | null;
  metadata?: { custom_mood?: unknown } | null;
};

export function journalMoodFields(mood: number | null, customMood = ""): JournalMoodFields {
  const text = customMood.trim();
  if (text) return { mood: null, metadata: { custom_mood: text } };
  return { mood };
}

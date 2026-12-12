import { z } from "zod";
import { maxSpaceNameLength } from "./collection-spaces";

export const reviewItemLimit = 48;
export const reviewQuestionLimit = 2400;
export const reviewReplyLimit = 6000;
export const reviewImageChars = 320_000;
export const reviewBodyBytes = 3_500_000;
export const reviewBatchItems = 5;
export const reviewBatchImages = 8;
export const reviewHistoryLimit = 10;

const reviewImage = z.string().max(reviewImageChars).regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/);

export const sortBatchSize = 5;
const spaceName = z.string().trim().min(1).max(maxSpaceNameLength);
export const sortRequestSchema = z.object({
  mode: z.literal("classify"),
  kind: z.enum(["作品", "素材"]),
  spaces: z.array(z.object({ name: spaceName, sample: z.string().max(300).optional() })).max(512),
  sheets: z.array(reviewImage).max(reviewBatchImages - sortBatchSize),
  files: z.array(z.object({
    name: z.string().max(255), type: z.string().max(128), text: z.string().max(1200), image: reviewImage.optional(),
  })).min(1).max(sortBatchSize),
});
export type SortRequest = z.infer<typeof sortRequestSchema>;
export const sortResultSchema = z.object({
  spaces: z.array(spaceName).min(1).max(sortBatchSize),
});

export const reviewMaterialSchema = z.object({
  label: z.string().min(1).max(180),
  source: z.enum(["原创作品", "灵感素材"]),
  space: z.string().max(64),
  text: z.string().max(5400),
  images: z.array(reviewImage).max(reviewBatchImages),
  unavailable: z.number().int().min(0).max(32),
});

export const reviewMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  text: z.string().min(1).max(reviewReplyLimit),
});

export const reviewRequestSchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("chat"), question: z.string().trim().min(1).max(reviewQuestionLimit), history: z.array(reviewMessageSchema).max(reviewHistoryLimit), materials: z.array(reviewMaterialSchema).max(reviewBatchItems) }),
  z.object({ mode: z.literal("batch"), question: z.string().trim().min(1).max(reviewQuestionLimit), history: z.array(reviewMessageSchema).max(reviewHistoryLimit).default([]), materials: z.array(reviewMaterialSchema).min(1).max(reviewBatchItems) }),
  z.object({ mode: z.literal("synthesis"), question: z.string().trim().min(1).max(reviewQuestionLimit), history: z.array(reviewMessageSchema).max(reviewHistoryLimit), notes: z.array(z.string().min(1).max(reviewReplyLimit)).min(1).max(reviewItemLimit), sources: z.array(reviewMaterialSchema.omit({ images: true })).max(reviewItemLimit).optional(), scope: z.string().max(2400) }),
]);

export type ReviewRequest = z.infer<typeof reviewRequestSchema>;
export type ReviewMaterial = z.infer<typeof reviewMaterialSchema>;
export type ReviewMessage = z.infer<typeof reviewMessageSchema>;

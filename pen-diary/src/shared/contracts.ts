import { z } from 'zod';
export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine(value => {
  if (value < '1900-01-01' || value > '2099-12-31') return false;
  const date = new Date(`${value}T12:00:00`);
  return !isNaN(+date) && `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}` === value;
}, '日期无效或超出 1900 至 2099 年');
export const attachmentSchema = z.object({ id: z.string().uuid(), relativePath: z.string().regex(/^media\/[\da-f-]+\.(jpg|png|gif|webp)$/), originalName: z.string(), mime: z.enum(['image/jpeg', 'image/png', 'image/gif', 'image/webp']), width: z.number().int().positive(), height: z.number().int().positive() }).strict();
export const eventSchema = z.object({ id: z.string().uuid(), title: z.string(), tagIds: z.array(z.string().uuid()), allDay: z.boolean(), startDate: dateSchema, startTime: z.string().nullable(), endDate: dateSchema, endTime: z.string().nullable(), content: z.string(), location: z.string(), attachments: z.array(attachmentSchema), updatedAt: z.string().datetime() }).strict();
export const tagSchema = z.object({ id: z.string().uuid(), name: z.string().trim().min(1), color: z.string().regex(/^#[\da-fA-F]{6}$/) }).strict();
export const snapshotSchema = z.object({ schemaVersion: z.literal(1), revision: z.number().int().nonnegative(), events: z.array(eventSchema), tags: z.array(tagSchema) }).strict();
export type DiaryEvent = z.infer<typeof eventSchema>;
export type Attachment = z.infer<typeof attachmentSchema>;
export type Tag = z.infer<typeof tagSchema>;
export type Snapshot = z.infer<typeof snapshotSchema>;
export const draftSchema = eventSchema.omit({ id: true, tagIds: true, updatedAt: true }).extend({ id: z.string().uuid().optional(), tagNames: z.array(z.string()) });
export type Draft = z.infer<typeof draftSchema>;
export const filterSchema = z.object({ keyword: z.string().optional(), tagIds: z.array(z.string().uuid()).optional(), startDate: dateSchema.optional(), endDate: dateSchema.optional() }).strict();
export type Filter = z.infer<typeof filterSchema>;
export const rangeSchema = z.object({ startDate: dateSchema, endDate: dateSchema }).strict().refine(r => r.startDate <= r.endDate, '暂无时序之力');
export type DateRange = z.infer<typeof rangeSchema>;
export type Result<T> = { ok: true; value: T } | { ok: false; error: { code: string; message: string; retryable: boolean } };
export interface DiaryAPI {
  location(): Promise<string>;
  openFolder(): Promise<string>;
  setDirty(dirty: boolean): void;
  selectMedia(): Promise<Result<Attachment[]>>;
  discardMedia(ids: string[]): Promise<Result<void>>;
  exportWord(ranges: DateRange[]): Promise<Result<{ count: number; unavailable: number } | null>>;
  snapshot(): Promise<Result<Snapshot>>;
  save(draft: Draft): Promise<Result<Snapshot>>;
  deleteEvent(id: string): Promise<Result<Snapshot>>;
  updateTag(tag: Tag): Promise<Result<Snapshot>>;
  deleteTag(id: string): Promise<Result<Snapshot>>;
}

import { addDays, format, startOfMonth, startOfWeek } from 'date-fns';
import { draftSchema, filterSchema, type DiaryEvent, type Draft, type Filter, type Snapshot } from './contracts';
export function normalizeDraft(input: Draft): Draft {
  const draft = draftSchema.parse(input);
  const complete = (time: string | null) => /^\d{2}:\d{2}$/.test(time || '');
  const allDay = draft.allDay || !complete(draft.startTime) || !complete(draft.endTime);
  if (!allDay && (![draft.startTime, draft.endTime].every(t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t!)))) throw new Error('时间格式无效');
  const start = draft.startDate + (allDay ? '' : `T${draft.startTime}`);
  const end = draft.endDate + (allDay ? '' : `T${draft.endTime}`);
  if (start > end) throw new Error('暂无时序之力');
  return { ...draft, allDay, startTime: allDay ? null : draft.startTime, endTime: allDay ? null : draft.endTime };
}
export function compareEvents(a: DiaryEvent, b: DiaryEvent) {
  return a.startDate.localeCompare(b.startDate) || Number(b.allDay) - Number(a.allDay) || (a.startTime || '').localeCompare(b.startTime || '') || a.id.localeCompare(b.id);
}
export function matches(event: DiaryEvent, filter: Filter): boolean {
  return (!filter.startDate || event.endDate >= filter.startDate) && (!filter.endDate || event.startDate <= filter.endDate)
    && (!filter.tagIds?.length || filter.tagIds.some(id => event.tagIds.includes(id)))
    && (!filter.keyword?.trim() || [event.title, event.content, event.location].some(v => v.toLocaleLowerCase().includes(filter.keyword!.trim().toLocaleLowerCase())));
}
export function search(events: DiaryEvent[], input: Filter) {
  const filter = filterSchema.parse(input);
  if (filter.startDate && filter.endDate && filter.startDate > filter.endDate) throw new Error('暂无时序之力');
  return events.filter(e => matches(e, filter)).sort(compareEvents);
}
export function blankDraft(date: string): Draft { return { title: '', content: '', location: '', tagNames: [], allDay: true, startDate: date, endDate: date, startTime: null, endTime: null, attachments: [] }; }
export function editDraft(event: DiaryEvent, snapshot: Snapshot): Draft {
  const { tagIds, updatedAt: _updated, ...rest } = event;
  void _updated;
  return { ...rest, tagNames: tagIds.map(id => snapshot.tags.find(t => t.id === id)?.name).filter((n): n is string => !!n) };
}
export function monthDays(month: Date) { const start = startOfWeek(startOfMonth(month), { weekStartsOn: 1 }); return Array.from({ length: 42 }, (_, i) => format(addDays(start, i), 'yyyy-MM-dd')); }
export function titleOf(event: Pick<DiaryEvent, 'title'>) { return event.title || '未命名事件'; }
export function timeLabel(event: DiaryEvent) { return `${event.startDate}${event.allDay ? '' : ` ${event.startTime}`} 至 ${event.endDate}${event.allDay ? ' · 全天' : ` ${event.endTime}`}`; }

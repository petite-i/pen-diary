import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { normalizeDraft, compareEvents } from '../../shared/rules';
import { tagSchema, type Draft, type Tag } from '../../shared/contracts';
import { Store } from '../storage/store';
const colors = ['#247B64', '#BA5363', '#4D72A7', '#94702C', '#78589E', '#287F88'];
export class EventService {
  constructor(readonly store: Store) {}
  async save(input: Draft) {
    const draft = normalizeDraft(input);
    return this.store.transaction(state => {
      if (draft.id && !state.events.some(e => e.id === draft.id)) throw new Error('事件已不存在');
      const tagIds: string[] = [];
      for (const raw of draft.tagNames) {
        const name = raw.trim(); if (!name) continue;
        let tag = state.tags.find(t => t.name.toLowerCase() === name.toLowerCase());
        if (!tag) { tag = { id: randomUUID(), name, color: colors[state.tags.length % colors.length] }; state.tags.push(tag); }
        if (!tagIds.includes(tag.id)) tagIds.push(tag.id);
      }
      const { tagNames: _names, ...fields } = draft; void _names;
      const event = { ...fields, id: draft.id || randomUUID(), tagIds, updatedAt: new Date().toISOString() };
      state.events = [...state.events.filter(e => e.id !== event.id), event].sort(compareEvents);
    });
  }
  delete(id: string) { z.string().uuid().parse(id); return this.store.transaction(state => { if (!state.events.some(e => e.id === id)) throw new Error('事件已不存在'); state.events = state.events.filter(e => e.id !== id); }); }
  updateTag(input: Tag) { const tag = tagSchema.parse(input); return this.store.transaction(state => {
    if (!state.tags.some(t => t.id === tag.id)) throw new Error('Tag 已不存在');
    if (state.tags.some(t => t.id !== tag.id && t.name.toLowerCase() === tag.name.toLowerCase())) throw new Error('Tag 名称已存在');
    state.tags = state.tags.map(t => t.id === tag.id ? tag : t);
  }); }
  deleteTag(id: string) { z.string().uuid().parse(id); return this.store.transaction(state => { state.tags = state.tags.filter(t => t.id !== id); state.events.forEach(e => { if (e.tagIds.includes(id)) { e.tagIds = e.tagIds.filter(t => t !== id); e.updatedAt = new Date().toISOString(); } }); }); }
}

import { useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { Attachment } from '../../shared/contracts';
import { Picture } from './Attachments';
export function MediaInput({ items, change, error, onBusy }: { items: Attachment[]; change(items: Attachment[]): void; error(message: string): void; onBusy(busy: boolean): void }) {
  const [busy, setBusy] = useState(false);
  return <section className="media-input"><button type="button" disabled={busy} onClick={async () => { setBusy(true); onBusy(true); try { const result = await window.diary.selectMedia(); if (result.ok) change([...items, ...result.value]); else error(result.error.message); } catch { error('图片导入失败'); } finally { setBusy(false); onBusy(false); } }}><ImagePlus size={16}/>{busy ? '导入中' : '添加图片'}</button><div className="thumbnails">{items.map(item => <div key={item.id}><Picture item={item} thumbnail/><button type="button" title={`移除 ${item.originalName}`} onClick={() => change(items.filter(a => a.id !== item.id))}><Trash2 size={14}/></button></div>)}</div></section>;
}

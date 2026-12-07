import { useState } from 'react';
import { Save, Trash2 } from 'lucide-react';
import type { Snapshot, Tag, Result } from '../../shared/contracts';
import { Modal } from '../components/Modal';
function TagRow({ tag, count, update, remove }: { tag: Tag; count: number; update(tag: Tag): Promise<void>; remove(): void }) {
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);
  const [busy, setBusy] = useState(false);
  return <div className="tag-row"><input type="color" aria-label={`${tag.name} 颜色`} value={color} onChange={e => setColor(e.target.value)}/><input aria-label={`${tag.name} 名称`} value={name} onChange={e => setName(e.target.value)}/><span>{count} 条事件</span><button title={`保存 ${tag.name}`} disabled={busy || !name.trim() || (name === tag.name && color === tag.color)} onClick={async () => { setBusy(true); try { await update({ ...tag, name, color }); } finally { setBusy(false); } }}><Save size={16}/></button><button title={`删除 ${tag.name}`} onClick={remove}><Trash2 size={16}/></button></div>;
}
export function TagsPage({ data, apply }: { data: Snapshot; apply(result: Result<Snapshot>): void }) {
  const [remove, setRemove] = useState<Tag | null>(null);
  const [busy, setBusy] = useState(false);
  return <><div className="page-heading"><h2>Tag 管理</h2><span className="secondary">{data.tags.length} 个 Tag</span></div><div className="tag-table">{data.tags.map(tag => <TagRow key={`${tag.id}-${tag.name}-${tag.color}`} tag={tag} count={data.events.filter(e => e.tagIds.includes(tag.id)).length} update={async input => apply(await window.diary.updateTag(input))} remove={() => setRemove(tag)}/>)}</div>{!data.tags.length && <p className="empty">暂无 Tag</p>}{remove && <Modal title={`删除 Tag「${remove.name}」？`} onClose={() => { if (!busy) setRemove(null); }}><p>将从所有事件中移除此 Tag，不删除事件及正文。</p><div className="form-actions"><button disabled={busy} onClick={() => setRemove(null)}>取消</button><button className="danger" disabled={busy} onClick={async () => { setBusy(true); try { const result = await window.diary.deleteTag(remove.id); apply(result); if (result.ok) setRemove(null); } finally { setBusy(false); } }}>删除 Tag</button></div></Modal>}</>;
}

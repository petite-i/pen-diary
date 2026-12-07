import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Save, X, Plus } from 'lucide-react';
import { normalizeDraft } from '../../shared/rules';
import type { Draft, Snapshot } from '../../shared/contracts';
import { Modal } from '../components/Modal';
import { MediaInput } from './MediaInput';
import { useRef } from 'react';
export function Editor({ initial, data, close, saved }: { initial: Draft; data: Snapshot; close(): void; saved(data: Snapshot): void }) {
  const { register, handleSubmit, watch, setValue, getValues, formState: { isDirty, isSubmitting } } = useForm<Draft>({ defaultValues: initial });
  const [tag, setTag] = useState('');
  const [error, setError] = useState('');
  const [discard, setDiscard] = useState(false);
  const [importing, setImporting] = useState(false);
  const tags = watch('tagNames'); const allDay = watch('allDay');
  const attachments = watch('attachments');
  const staged = useRef<string[]>([]);
  useEffect(() => () => { void window.diary.discardMedia(staged.current); }, []);
  useEffect(() => { window.diary.setDirty(isDirty || !!tag); return () => window.diary.setDirty(false); }, [isDirty, tag]);
  const requestClose = () => { if (isSubmitting || importing) return; if (isDirty || tag) setDiscard(true); else close(); };
  function addTag() { const name = tag.trim(); if (name && !tags.some(t => t.toLowerCase() === name.toLowerCase())) setValue('tagNames', [...tags, name], { shouldDirty: true }); setTag(''); }
  return <Modal title={initial.id ? '编辑事件' : '新建事件'} onClose={requestClose}><MediaInput items={attachments} error={setError} onBusy={setImporting} change={items => { staged.current.push(...items.filter(a => !initial.attachments.some(old => old.id === a.id)).map(a => a.id)); setValue('attachments', items, { shouldDirty: true }); }}/><form onSubmit={handleSubmit(async draft => {
    if (importing) { setError('图片正在导入，请稍候'); return; }
    try {
      const pendingTag = tag.trim();
      const normalized = normalizeDraft({ ...draft, tagNames: pendingTag ? [...draft.tagNames, pendingTag] : draft.tagNames });
      const result = await window.diary.save(normalized);
      if (result.ok) { saved(result.value); close(); } else setError(result.error.message);
    } catch (e) { setError(e instanceof Error && e.message === '暂无时序之力' ? e.message : '请检查日期和时间'); }
  })}><div className="fields"><label>标题<input {...register('title')}/></label><div className="field"><span>Tag</span><div className="tag-input"><input aria-label="输入 Tag" list="existing-tags" value={tag} onChange={e => setTag(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }}/><button type="button" title="添加 Tag" onClick={addTag}><Plus size={16}/></button></div><datalist id="existing-tags">{data.tags.map(t => <option key={t.id} value={t.name}/>)}</datalist><div className="tags">{tags.map((t, i) => <button type="button" key={`${t}-${i}`} title={`移除 ${t}`} onClick={() => setValue('tagNames', getValues('tagNames').filter((_, j) => i !== j), { shouldDirty: true })}>{t}<X size={12}/></button>)}</div></div><label className="checkbox"><input type="checkbox" {...register('allDay')}/>全天事件</label><div className="two-columns"><label>开始日期<input type="date" min="1900-01-01" max="2099-12-31" required {...register('startDate')}/></label><label>结束日期<input type="date" min="1900-01-01" max="2099-12-31" required {...register('endDate')}/></label><label>开始时间<input type="time" disabled={allDay} {...register('startTime')}/></label><label>结束时间<input type="time" disabled={allDay} {...register('endTime')}/></label></div><label>详细内容<textarea rows={7} {...register('content')}/></label><label>发生地点<input {...register('location')}/></label></div>{error && <p className="error" role="alert">{error}</p>}<div className="form-actions"><button type="button" disabled={isSubmitting} onClick={requestClose}>取消</button><button className="primary" type="submit" disabled={isSubmitting}><Save size={16}/>{isSubmitting ? '保存中' : '保存'}</button></div></form>{discard && <Modal title="放弃未保存的更改？" onClose={() => setDiscard(false)}><div className="form-actions"><button onClick={() => setDiscard(false)}>继续编辑</button><button className="danger" onClick={close}>放弃更改</button></div></Modal>}</Modal>;
}

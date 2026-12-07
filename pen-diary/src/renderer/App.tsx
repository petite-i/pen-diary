import { useEffect, useState } from 'react';
import { CalendarDays, Search, Tags, FileDown, FolderOpen, Plus, Pencil, Trash2 } from 'lucide-react';
import type { Draft, Result, Snapshot } from '../shared/contracts';
import { search, titleOf, timeLabel, blankDraft, editDraft } from '../shared/rules';
import { Calendar } from './features/Calendar';
import { Modal } from './components/Modal';
import { Editor } from './features/Editor';
import { Attachments } from './features/Attachments';
import { SearchPage } from './features/SearchPage';
import { TagsPage } from './features/TagsPage';
import { ExportPage } from './features/ExportPage';
type Layer = { type: 'day'; date: string } | { type: 'detail'; id: string } | { type: 'edit'; draft: Draft } | { type: 'delete'; id: string };
export function App() {
  const [page, setPage] = useState('日历');
  const [location, setLocation] = useState('');
  const [data, setData] = useState<Snapshot>({ schemaVersion: 1, revision: 0, events: [], tags: [] });
  const [stack, setStack] = useState<Layer[]>([]);
  const [message, setMessage] = useState('');
  function apply(result: Result<Snapshot>) { if (result.ok) setData(result.value); else setMessage(result.error.message); }
  useEffect(() => { window.diary.location().then(setLocation); window.diary.snapshot().then(apply); }, []);
  const pop = () => setStack(s => s.slice(0, -1));
  const push = (layer: Layer) => setStack(s => [...s, layer]);
  const content = page === '导出事件' ? <ExportPage notify={setMessage}/> : null;
  function renderLayer(layer: Layer, index: number) {
    if (layer.type === 'edit') return <Editor key={`edit-${index}`} initial={layer.draft} data={data} close={pop} saved={next => { setData(next); setMessage('保存成功'); }}/>;
    if (layer.type === 'delete') return <Modal key={`delete-${index}`} title="真的是最后了吗？" onClose={pop}><div className="form-actions"><button onClick={pop}>取消</button><button className="danger" onClick={async () => { const result = await window.diary.deleteEvent(layer.id); apply(result); if (result.ok) { setStack(s => s.filter(item => !('id' in item && item.id === layer.id))); setMessage('已删除'); } }}>删除</button></div></Modal>;
    if (layer.type === 'day') { const events = search(data.events, { startDate: layer.date, endDate: layer.date }); return <Modal key={`day-${index}`} title={layer.date} onClose={pop}><div className="event-list">{events.map(event => <button key={event.id} onClick={() => push({ type: 'detail', id: event.id })}>{titleOf(event)}</button>)}{!events.length && <p className="empty">又是风平浪静的一天呢</p>}</div><div className="form-actions"><button className="primary" onClick={() => push({ type: 'edit', draft: blankDraft(layer.date) })}><Plus size={16}/>新建事件</button></div></Modal>; }
    const event = data.events.find(e => e.id === layer.id);
    return event && <Modal key={`detail-${index}`} title={titleOf(event)} onClose={pop}><p className="secondary">{timeLabel(event)}</p><div className="tags">{event.tagIds.map(id => { const tag = data.tags.find(t => t.id === id); return tag && <span key={id} style={{ color: tag.color }}>{tag.name}</span>; })}</div><p className="prose">{event.content}</p>{event.location && <p>{event.location}</p>}<Attachments items={event.attachments}/><div className="form-actions"><button title="删除事件" onClick={() => push({ type: 'delete', id: event.id })}><Trash2 size={16}/></button><button onClick={() => push({ type: 'edit', draft: editDraft(event, data) })}><Pencil size={16}/>编辑</button></div></Modal>;
  }
  return <div className="shell"><aside><h1>拾日<span>QUIET DIARY</span></h1><nav>{[[CalendarDays, '日历'], [Search, '事件检索'], [Tags, 'Tag 管理'], [FileDown, '导出事件']].map(([Icon, label]) => { const I = Icon as typeof CalendarDays; return <button key={String(label)} className={page === label ? 'active' : ''} onClick={() => setPage(String(label))}><I size={18}/>{String(label)}</button>; })}</nav><footer><small title={location}>{location}</small><button onClick={() => window.diary.openFolder()}><FolderOpen size={16}/>打开数据文件夹</button></footer></aside><main>{page === '日历' ? <Calendar events={data.events} onDay={date => setStack([{ type: 'day', date }])} navigate={setPage}/> : page === '事件检索' ? <SearchPage data={data} open={id => push({ type: 'detail', id })}/> : page === 'Tag 管理' ? <TagsPage data={data} apply={result => { apply(result); if (result.ok) setMessage('Tag 已更新'); }}/> : content}</main>{message && <div role="status" className="toast" onClick={() => setMessage('')}>{message}</div>}{stack.map(renderLayer)}</div>;
}

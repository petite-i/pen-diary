import { useState } from 'react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { Plus, Trash2, Download } from 'lucide-react';
import { rangeSchema, type DateRange } from '../../shared/contracts';
export function ExportPage({ notify }: { notify(message: string): void }) {
  const [ranges, setRanges] = useState<DateRange[]>([{ startDate: format(startOfMonth(new Date()), 'yyyy-MM-dd'), endDate: format(endOfMonth(new Date()), 'yyyy-MM-dd') }]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const valid = ranges.length > 0 && ranges.every(r => rangeSchema.safeParse(r).success);
  return <><div className="page-heading"><h2>导出事件</h2><button disabled={busy} onClick={() => setRanges(r => [...r, { startDate: '', endDate: '' }])}><Plus size={16}/>添加日期范围</button></div><div className="export-ranges">{ranges.map((range, i) => <div className="export-row" key={i}><span>{String(i + 1).padStart(2, '0')}</span><label>开始日期<input type="date" min="1900-01-01" max="2099-12-31" disabled={busy} value={range.startDate} onChange={e => setRanges(r => r.map((v, j) => j === i ? { ...v, startDate: e.target.value } : v))}/></label><label>结束日期<input type="date" min="1900-01-01" max="2099-12-31" disabled={busy} value={range.endDate} onChange={e => setRanges(r => r.map((v, j) => j === i ? { ...v, endDate: e.target.value } : v))}/></label><button title={`删除日期范围 ${i + 1}`} disabled={busy} onClick={() => setRanges(r => r.filter((_, j) => i !== j))}><Trash2 size={16}/></button></div>)}</div>{!valid && <p className="error" role="alert">请填写有效的起止日期，开始日期不得晚于结束日期。</p>}{error && <p className="error" role="alert">{error}</p>}<div className="form-actions"><button className="primary" disabled={!valid || busy} onClick={async () => { setBusy(true); setError(''); try { const result = await window.diary.exportWord(ranges); if (!result.ok) setError(result.error.message); else if (result.value) notify(`导出完成：${result.value.count} 条事件${result.value.unavailable ? `，${result.value.unavailable} 个附件不可用` : ''}`); } catch { setError('导出失败，请重试'); } finally { setBusy(false); } }}><Download size={16}/>{busy ? '导出中' : '导出 Word'}</button></div></>;
}

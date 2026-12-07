import { addMonths, format, startOfMonth } from 'date-fns';
import { ChevronLeft, ChevronRight, CalendarArrowDown, Search, FileDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { monthDays, matches, titleOf, compareEvents } from '../../shared/rules';
import { ganzhi } from '../../shared/calendar';
import { dateSchema, type DiaryEvent } from '../../shared/contracts';
import { Modal } from '../components/Modal';
export function Calendar({ events, onDay, navigate }: { events: DiaryEvent[]; onDay(date: string): void; navigate(page: string): void }) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const [month, setMonth] = useState(startOfMonth(new Date()));
  const [selected, setSelected] = useState(today);
  const [jump, setJump] = useState(false);
  const [target, setTarget] = useState(today);
  const days = useMemo(() => monthDays(month), [month]);
  const byDate = useMemo(() => new Map(days.map(day => [day, events.filter(e => matches(e, { startDate: day, endDate: day })).sort(compareEvents)])), [days, events]);
  function select(date: string) { setSelected(date); onDay(date); }
  return <><div className="page-heading"><div><h2>日历</h2><p>{format(month, 'yyyy 年 M 月')} · {ganzhi(month)}</p></div><div className="actions"><button title="搜索" onClick={() => navigate('事件检索')}><Search size={18}/></button><button title="导出" onClick={() => navigate('导出事件')}><FileDown size={18}/></button></div></div><div className="calendar-toolbar"><div className="actions"><button title="上个月" disabled={format(month, 'yyyy-MM') <= '1900-01'} onClick={() => setMonth(addMonths(month, -1))}><ChevronLeft size={18}/></button><strong data-testid="month-title">{format(month, 'yyyy 年 M 月')}</strong><button title="下个月" disabled={format(month, 'yyyy-MM') >= '2099-12'} onClick={() => setMonth(addMonths(month, 1))}><ChevronRight size={18}/></button></div><div className="actions"><button onClick={() => { setMonth(startOfMonth(new Date())); setSelected(today); }}>今日</button><button onClick={() => setJump(true)}><CalendarArrowDown size={16}/>跳转日期</button></div></div><div className="weekdays">{'一二三四五六日'.split('').map(d => <span key={d}>{d}</span>)}</div><div className="calendar-grid">{days.map(day => { const list = byDate.get(day)!; return <button key={day} aria-label={day} disabled={!dateSchema.safeParse(day).success} className={`day ${day.slice(0, 7) !== format(month, 'yyyy-MM') ? 'muted' : ''} ${day === today ? 'today' : ''} ${day === selected ? 'selected' : ''} ${list.length ? 'has-events' : ''}`} onClick={() => select(day)}><span className="day-number">{Number(day.slice(-2))}</span>{list.slice(0, 3).map(e => <span className="day-event" key={e.id}>{titleOf(e)}</span>)}{list.length > 3 && <small>+{list.length - 3} 条</small>}</button>; })}</div>{jump && <Modal title="跳转日期" onClose={() => setJump(false)}><form onSubmit={e => { e.preventDefault(); if (dateSchema.safeParse(target).success) { setMonth(startOfMonth(new Date(`${target}T12:00:00`))); setSelected(target); setJump(false); } }}><label>日期<input aria-label="跳转日期值" type="date" min="1900-01-01" max="2099-12-31" required value={target} onChange={e => setTarget(e.target.value)}/></label><div className="form-actions"><button type="submit" className="primary">跳转</button></div></form></Modal>}</>;
}

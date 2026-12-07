import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Attachment } from '../../shared/contracts';
import { Modal } from '../components/Modal';
export function Picture({ item, thumbnail = false }: { item: Attachment; thumbnail?: boolean }) {
  const [failed, setFailed] = useState(false);
  return failed ? <span className="unavailable">附件不可用：{item.originalName}</span> : <img loading={thumbnail ? 'lazy' : 'eager'} src={`diary://media/${item.id}${thumbnail ? '?thumb=1' : ''}`} alt={item.originalName} onError={() => setFailed(true)}/>;
}
export function Attachments({ items }: { items: Attachment[] }) {
  const [index, setIndex] = useState<number | null>(null);
  return <><div className="thumbnails">{items.map((item, i) => <button title={item.originalName} key={item.id} onClick={() => setIndex(i)}><Picture item={item} thumbnail/></button>)}</div>{index !== null && <Modal title={`${items[index].originalName} · ${index + 1}/${items.length}`} full onClose={() => setIndex(null)}><div className="viewer"><button title="上一项" disabled={index === 0} onClick={() => setIndex(index - 1)}><ChevronLeft/></button><Picture key={items[index].id} item={items[index]}/><button title="下一项" disabled={index === items.length - 1} onClick={() => setIndex(index + 1)}><ChevronRight/></button></div></Modal>}</>;
}

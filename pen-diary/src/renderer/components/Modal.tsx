import * as Dialog from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import { useRef } from 'react';
export function Modal({ title, children, onClose, full = false }: { title: string; children: ReactNode; onClose(): void; full?: boolean }) {
  const previous = useRef(document.activeElement as HTMLElement | null);
  return <Dialog.Root open onOpenChange={open => { if (!open) onClose(); }}><Dialog.Portal><Dialog.Overlay className="overlay"/><Dialog.Content className={`modal ${full ? 'full' : ''}`} aria-describedby={undefined} onCloseAutoFocus={event => { event.preventDefault(); if (previous.current?.isConnected) previous.current.focus(); }} onPointerDownOutside={e => e.preventDefault()}><header><Dialog.Title>{title}</Dialog.Title><button title="关闭" aria-label="关闭" onClick={onClose}><X size={18}/></button></header>{children}</Dialog.Content></Dialog.Portal></Dialog.Root>;
}

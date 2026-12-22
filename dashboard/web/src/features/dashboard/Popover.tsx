import { useEffect, useRef, useState, type ReactNode } from 'react';
import s from './Header.module.css';

interface Props {
  label: string;
  className: string;
  button: ReactNode;
  children: ReactNode;
}

/** A button with a small panel under it. Closes on Escape and on a click outside. */
export function Popover({ label, className, button, children }: Props) {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      trigger.current?.focus();
    };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  return (
    <div className={s.popRoot} ref={root}>
      <button ref={trigger} type="button" className={className} aria-label={label} aria-expanded={open} onClick={() => setOpen(!open)}>
        {button}
      </button>
      {open && (
        <div className={s.pop} role="group" aria-label={label}>
          {children}
        </div>
      )}
    </div>
  );
}

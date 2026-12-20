import { useState } from 'react';
import { createPortal } from 'react-dom';
import type { Item } from '../content/types';
import type { ProfileId } from '../profiles/profiles';
import { addReport, describe, REASONS, type Reason } from '../reports/reports';
import type { Exercise } from '../session/exercises';
import { elWithArticle } from './display';

interface Props {
  profileId: ProfileId;
  item: Item;
  exercise?: Exercise;
  /** Where the complaint was raised: an exercise kind or «list». */
  where: string;
  /** What the learner wrote, if anything. */
  answer?: string;
  onClose: () => void;
}

/** «Что не так?» — reasons and a free comment, saved on the phone and sent with the next sync. */
export function ReportSheet({ profileId, item, exercise, where, answer, onClose }: Props) {
  const [reasons, setReasons] = useState<Reason[]>([]);
  const [comment, setComment] = useState('');
  const [sent, setSent] = useState(false);
  const toggle = (r: Reason) => setReasons((rs) => (rs.includes(r) ? rs.filter((x) => x !== r) : [...rs, r]));
  const ready = reasons.length > 0 || comment.trim().length > 0;
  const send = async () => {
    await addReport({ profileId, itemId: item.id, where, reasons, comment: comment.trim().slice(0, 1000), context: describe(item, exercise, answer) });
    setSent(true);
    setTimeout(onClose, 900);
  };
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-label="Пожаловаться" onClick={(e) => e.stopPropagation()}>
        {sent ? (
          <p className="sheet-done">Спасибо! Жалоба сохранена ✓</p>
        ) : (
          <>
            <h3>Что не так?</h3>
            <p className="sheet-item"><span className="greek" lang="el">{elWithArticle(item)}</span> — {item.ru.join(', ')}</p>
            <div className="reasons">
              {REASONS.map((r) => (
                <button key={r.id} className={`chip ${reasons.includes(r.id) ? 'on' : ''}`} aria-pressed={reasons.includes(r.id)} onClick={() => toggle(r.id)}>
                  {r.label}
                </button>
              ))}
            </div>
            <textarea
              className="report-comment" placeholder="Комментарий: что исправить (можно пусто)" aria-label="Комментарий"
              value={comment} onChange={(e) => setComment(e.target.value)} rows={3}
            />
            <div className="sheet-actions">
              <button className="ghost" onClick={onClose}>Отмена</button>
              <button className="primary" disabled={!ready} onClick={send}>Отправить</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** A small «⚑» button that opens the complaint sheet. */
export function ReportButton({ label = '⚑', className = 'ghost report-btn', ...props }: Omit<Props, 'onClose'> & { label?: string; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button className={className} aria-label="Пожаловаться" onClick={() => setOpen(true)}>{label}</button>
      {open && createPortal(<ReportSheet {...props} onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}

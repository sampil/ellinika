import { useState, type FormEvent } from 'react';
import { SyncError, type SyncApi } from '../sync/api';
import { normalizeCode, setFamilyCode } from '../sync/code';

export function FamilyCode({ api, onDone }: { api: SyncApi; onDone: () => void }) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const code = normalizeCode(value);
    if (!code) return;
    setBusy(true);
    setError('');
    try {
      if (!(await api.checkCode(code))) {
        setError('Неверный код');
        return;
      }
    } catch (err) {
      if (!(err instanceof SyncError && err.kind === 'network')) throw err;
      // Нет сети: сохраним код, проверим при синхронизации.
    } finally {
      setBusy(false);
    }
    setFamilyCode(code);
    onDone();
  }

  return (
    <form className="screen center code-screen" onSubmit={submit}>
      <div className="logo greek">Ελληνικά</div>
      <h1>Семейный код</h1>
      <p className="hint">Вводится один раз на устройстве — чтобы прогресс сохранялся и был виден на других устройствах.</p>
      <input
        aria-label="Семейный код" className="code-input" value={value} autoCapitalize="characters"
        autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(e) => setValue(e.target.value)}
      />
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary" type="submit" disabled={busy}>Войти</button>
    </form>
  );
}

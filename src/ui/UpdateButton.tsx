import { useState } from 'react';
import { buildLabel, checkForUpdate, type UpdateResult } from '../pwa/update';

const MESSAGE: Record<UpdateResult, string> = {
  updated: 'Обновляю…',
  latest: 'У вас последняя версия',
  offline: 'Нет сети — попробуйте позже',
};

/** Pulls the latest deploy (new lessons, fixes) without closing the tab. */
export function UpdateButton({ check = checkForUpdate }: { check?: () => Promise<UpdateResult> }) {
  const [state, setState] = useState<'idle' | 'busy' | UpdateResult>('idle');
  const run = async () => {
    setState('busy');
    setState(await check());
  };
  return (
    <div className="update">
      <button className="chip" onClick={run} disabled={state === 'busy' || state === 'updated'}>
        Обновить приложение
      </button>
      {state === 'busy' && <span className="update-note">Проверяю…</span>}
      {state !== 'idle' && state !== 'busy' && <span className="update-note" role="status">{MESSAGE[state]}</span>}
      {state === 'idle' && buildLabel() && <span className="update-note">Версия от {buildLabel()}</span>}
    </div>
  );
}

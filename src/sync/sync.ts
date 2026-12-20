import type { ProfileId } from '../profiles/profiles';
import { getCursor, getPending, markSynced, mergeEvents, setCursor } from '../progress/store';
import { getUnsentReports, markReportsSent } from '../reports/reports';
import { SyncError, type SyncApi } from './api';

/** Push what this device has not sent yet, then pull what other devices sent. */
export async function syncProfile(api: SyncApi, code: string, profileId: ProfileId): Promise<{ pushed: number; pulled: number }> {
  const pending = await getPending(profileId);
  if (pending.length) {
    await api.push(code, pending);
    await markSynced(profileId, pending.map((e) => e.id));
  }
  const { events, cursor } = await api.pull(code, profileId, await getCursor(profileId));
  const pulled = await mergeEvents(profileId, events);
  if (cursor) await setCursor(profileId, cursor);
  await sendReports(api, code, profileId);
  return { pushed: pending.length, pulled };
}

/** Complaints go after the progress; if they fail (an older server script), they wait for the next sync. */
async function sendReports(api: SyncApi, code: string, profileId: ProfileId): Promise<void> {
  if (!api.report) return;
  const reports = await getUnsentReports(profileId);
  if (!reports.length) return;
  try {
    await api.report(code, reports);
    await markReportsSent(profileId, reports.map((r) => r.id));
  } catch (e) {
    if (e instanceof SyncError && e.kind === 'bad-code') throw e;
  }
}

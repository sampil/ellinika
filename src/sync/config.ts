import { createApi, type SyncApi } from './api';

// Адрес веб-приложения Google Apps Script (server/apps-script.gs) — публичный, без кода семьи.
// Пустой адрес — синхронизация выключена.
export const SYNC_URL = '';

export const defaultApi: SyncApi | null = SYNC_URL ? createApi({ url: SYNC_URL }) : null;

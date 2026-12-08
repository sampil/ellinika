import { createApi, type SyncApi } from './api';

// Адрес веб-приложения Google Apps Script (server/apps-script.gs) — публичный, без кода семьи.
// Пустой адрес — синхронизация выключена.
export const SYNC_URL =
  'https://script.google.com/macros/s/AKfycbwIPuE86JzZizwsGKE9CntRrwowdmdlv2wPmeFdz14Td19puQNha_UMoYiTS37GzU35Kg/exec';

export const defaultApi: SyncApi | null = SYNC_URL ? createApi({ url: SYNC_URL }) : null;

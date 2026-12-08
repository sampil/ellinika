import { createApi, type SyncApi } from './api';

// Публичные значения (можно в репозиторий). Пустой ключ — синхронизация выключена.
export const SUPABASE_URL = 'https://ywdmxmfpfmynfuymqmfz.supabase.co';
export const SUPABASE_ANON_KEY = '';

export const defaultApi: SyncApi | null = SUPABASE_ANON_KEY
  ? createApi({ url: SUPABASE_URL, key: SUPABASE_ANON_KEY })
  : null;

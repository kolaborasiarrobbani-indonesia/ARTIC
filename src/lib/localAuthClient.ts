import { auth } from './firebase';
import type {
  ArticDatabase,
  FeatureKey,
  InstitutionSettings,
  LoginAgendaItem,
  LoginInstitutionInfo,
  MediaAttachment,
  StaffUser,
  UserLoginAccount,
  UserRole,
} from '../types/artic';

export class ApiHttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
  }
}

export interface LoginConfigResponse {
  institution: LoginInstitutionInfo;
  agendas: LoginAgendaItem[];
  superadminShortcutAvailable: boolean;
}

export const DEFAULT_LOGIN_INSTITUTION: LoginInstitutionInfo = {
  namaPesantren: 'Pondok Pesantren Arrobbani Wanasaba',
  semesterAktif: 'Ganjil',
  tahunAjaranAktif: '2026/2027',
};

let activeSessionBearerToken: string | null = null;

export function setSessionBearerToken(token: string | null): void {
  activeSessionBearerToken = token;
}

export async function getAuthBearerToken(memoryToken: string | null): Promise<string | null> {
  if (memoryToken) return memoryToken;
  if (activeSessionBearerToken) return activeSessionBearerToken;
  if (auth.currentUser) {
    return auth.currentUser.getIdToken();
  }
  return null;
}

async function apiJson<T>(
  url: string,
  options: RequestInit & { token?: string | null } = {}
): Promise<T> {
  const { token, headers, ...rest } = options;
  const resolvedToken = await getAuthBearerToken(token ?? null);
  const reqHeaders = new Headers(headers);
  if (!reqHeaders.has('Content-Type') && rest.body) {
    reqHeaders.set('Content-Type', 'application/json');
  }
  if (resolvedToken) {
    reqHeaders.set('Authorization', `Bearer ${resolvedToken}`);
  }

  const resp = await fetch(url, { ...rest, headers: reqHeaders });
  const text = await resp.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = {};
  }
  if (!resp.ok) {
    const msg =
      typeof data.error === 'string' ? data.error : `Permintaan gagal (${resp.status}).`;
    throw new ApiHttpError(msg, resp.status);
  }
  return data as T;
}

export async function fetchLoginConfig(): Promise<LoginConfigResponse> {
  try {
    return await apiJson<LoginConfigResponse>('/api/auth/login-config');
  } catch {
    return {
      institution: DEFAULT_LOGIN_INSTITUTION,
      agendas: [],
      superadminShortcutAvailable: false,
    };
  }
}

export async function fetchDefaultWorkspaceDataset(
  token: string | null = null
): Promise<ArticDatabase> {
  return apiJson<ArticDatabase>('/api/workspace/default-dataset', { token });
}

export async function loginWithUsernamePassword(
  username: string,
  password: string
): Promise<{ token: string; user: StaffUser }> {
  return apiJson<{ token: string; user: StaffUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function loginSuperadminShortcut(): Promise<{ token: string; user: StaffUser }> {
  return apiJson<{ token: string; user: StaffUser }>('/api/auth/superadmin-shortcut', {
    method: 'POST',
  });
}

export async function logoutUserSession(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await apiJson('/api/auth/logout', { method: 'POST', token });
  } catch {
    // Ignore logout errors on cleanup
  }
}

export async function fetchUserLoginAccounts(
  token: string | null
): Promise<{ users: UserLoginAccount[] }> {
  return apiJson<{ users: UserLoginAccount[] }>('/api/auth/users', {
    token,
  });
}

export async function saveUserLoginAccountApi(
  token: string | null,
  payload: {
    id?: string;
    username: string;
    nama: string;
    role: UserRole;
    jabatan: string;
    pembinaId?: string;
    aktif: boolean;
    allowedFeatures?: FeatureKey[];
    password?: string;
  }
): Promise<UserLoginAccount> {
  const res = await apiJson<{ user: UserLoginAccount }>('/api/auth/users', {
    method: 'POST',
    token,
    body: JSON.stringify(payload),
  });
  return res.user;
}

export async function revealUserLoginPasswordApi(
  token: string | null,
  id: string
): Promise<{ available: boolean; password: string | null }> {
  return apiJson<{ available: boolean; password: string | null }>(
    `/api/auth/users/${encodeURIComponent(id)}/reveal-password`,
    {
      method: 'POST',
      token,
    }
  );
}

export async function deleteUserLoginAccountApi(
  token: string | null,
  id: string
): Promise<void> {
  await apiJson(`/api/auth/users/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    token,
  });
}

// ==================== WORKSPACE API FOR PASSWORD LOGIN MODE ====================
export async function fetchServerWorkspace(
  token: string
): Promise<{ database: ArticDatabase }> {
  return apiJson<{ database: ArticDatabase }>('/api/workspace', {
    token,
  });
}

export async function saveServerSettings(
  token: string,
  settings: InstitutionSettings
): Promise<InstitutionSettings> {
  const res = await apiJson<{ settings: InstitutionSettings }>('/api/workspace/settings', {
    method: 'PUT',
    token,
    body: JSON.stringify(settings),
  });
  return res.settings;
}

export async function saveServerCollectionItem<T extends { id: string }>(
  token: string,
  collectionName: string,
  item: T
): Promise<T> {
  const res = await apiJson<{ item: T }>(
    `/api/workspace/collection/${encodeURIComponent(collectionName)}`,
    {
      method: 'POST',
      token,
      body: JSON.stringify(item),
    }
  );
  return res.item;
}

export async function deleteServerCollectionItem(
  token: string,
  collectionName: string,
  id: string
): Promise<void> {
  await apiJson(
    `/api/workspace/collection/${encodeURIComponent(collectionName)}/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
      token,
    }
  );
}

export async function syncServerWorkspace(
  token: string | null,
  database: ArticDatabase
): Promise<ArticDatabase> {
  const res = await apiJson<{ database: ArticDatabase }>('/api/workspace/sync', {
    method: 'POST',
    token,
    body: JSON.stringify(database),
  });
  return res.database;
}

function readFileAsBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        reject(new Error('Gagal membaca berkas.'));
        return;
      }
      resolve(result);
    };
    reader.onerror = () => reject(new Error('Gagal membaca berkas unggahan.'));
    reader.readAsDataURL(file);
  });
}

export async function uploadMediaFileApi(
  token: string | null,
  file: File,
  caption?: string
): Promise<MediaAttachment> {
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Ukuran berkas maksimal 15 MB.');
  }
  const dataBase64 = await readFileAsBase64(file);
  const res = await apiJson<{ media: MediaAttachment }>('/api/media/upload', {
    method: 'POST',
    token,
    body: JSON.stringify({
      fileName: file.name,
      mimeType: file.type || 'application/octet-stream',
      dataBase64,
      ...(caption ? { caption } : {}),
    }),
  });
  return res.media;
}

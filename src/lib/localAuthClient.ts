import { auth } from './firebase';
import type {
  ArticDatabase,
  InstitutionSettings,
  LoginAgendaItem,
  LoginInstitutionInfo,
  StaffUser,
  TempCredentialPreview,
  UserLoginAccount,
  UserRole,
} from '../types/artic';

export interface LoginConfigResponse {
  showTempCredentials: boolean;
  accounts: TempCredentialPreview[];
  institution: LoginInstitutionInfo;
  agendas: LoginAgendaItem[];
}

export const DEFAULT_LOGIN_INSTITUTION: LoginInstitutionInfo = {
  namaPesantren: 'Pondok Pesantren Arrobbani Wanasaba',
  semesterAktif: 'Ganjil',
  tahunAjaranAktif: '2026/2027',
  showTempCredentials: true,
};

export async function getAuthBearerToken(memoryToken: string | null): Promise<string | null> {
  if (memoryToken) return memoryToken;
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
  const data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  if (!resp.ok) {
    const msg =
      typeof data.error === 'string' ? data.error : `Permintaan gagal (${resp.status}).`;
    throw new Error(msg);
  }
  return data as T;
}

export async function fetchLoginConfig(): Promise<LoginConfigResponse> {
  try {
    return await apiJson<LoginConfigResponse>('/api/auth/login-config');
  } catch {
    return {
      showTempCredentials: false,
      accounts: [],
      institution: DEFAULT_LOGIN_INSTITUTION,
      agendas: [],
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

export async function logoutUserSession(token: string | null): Promise<void> {
  if (!token) return;
  try {
    await apiJson('/api/auth/logout', { method: 'POST', token });
  } catch {
    // Ignore logout errors on cleanup
  }
}

export async function setCredentialsVisibilityApi(
  token: string | null,
  showTempCredentials: boolean
): Promise<{ showTempCredentials: boolean }> {
  return apiJson<{ showTempCredentials: boolean }>('/api/auth/credentials-visibility', {
    method: 'PUT',
    token,
    body: JSON.stringify({ showTempCredentials }),
  });
}

export async function fetchUserLoginAccounts(
  token: string | null
): Promise<{ users: UserLoginAccount[]; showTempCredentials: boolean }> {
  return apiJson<{ users: UserLoginAccount[]; showTempCredentials: boolean }>('/api/auth/users', {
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
): Promise<{ database: ArticDatabase; showTempCredentials: boolean }> {
  return apiJson<{ database: ArticDatabase; showTempCredentials: boolean }>('/api/workspace', {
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
  token: string,
  database: ArticDatabase
): Promise<ArticDatabase> {
  const res = await apiJson<{ database: ArticDatabase }>('/api/workspace/sync', {
    method: 'POST',
    token,
    body: JSON.stringify(database),
  });
  return res.database;
}

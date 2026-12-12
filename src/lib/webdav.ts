import { Capacitor, CapacitorHttp } from '@capacitor/core';
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';
import { GtdStoreData } from '../types/gtd';
import { mergeStoreData } from './merge';

export interface WebDavConfig {
  enabled: boolean;
  serverUrl: string;
  username: string;
  password: string;
  folderName: string;
  autoSync: boolean;
  lastSyncedAt: string | null;
}

interface SimpleHttpResponse {
  status: number;
  ok: boolean;
  text: string;
}

const WEBDAV_CONFIG_KEY = 'flowgtd_webdav_v1';
const DATA_FILENAME = 'flowgtd-data.json';

export const DEFAULT_WEBDAV_CONFIG: WebDavConfig = {
  enabled: false,
  serverUrl: 'https://dav.jianguoyun.com/dav/',
  username: '',
  password: '',
  folderName: 'FlowGTD',
  autoSync: true,
  lastSyncedAt: null,
};

export function loadWebDavConfig(): WebDavConfig {
  try {
    const raw = localStorage.getItem(WEBDAV_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_WEBDAV_CONFIG };
    const parsed = JSON.parse(raw) as Partial<WebDavConfig>;
    return {
      ...DEFAULT_WEBDAV_CONFIG,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_WEBDAV_CONFIG };
  }
}

export function saveWebDavConfig(config: WebDavConfig): void {
  try {
    localStorage.setItem(WEBDAV_CONFIG_KEY, JSON.stringify(config));
  } catch (err) {
    console.error('保存 WebDAV 配置失败:', err);
  }
}

function encodeBasicAuth(username: string, password: string): string {
  const bytes = new TextEncoder().encode(`${username}:${password}`);
  let binary = '';
  for (const b of bytes) {
    binary += String.fromCharCode(b);
  }
  return `Basic ${btoa(binary)}`;
}

function isTauriRuntime(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

function isCapacitorNativeRuntime(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

function buildFullUrl(serverUrl: string, subPath: string): string {
  const cleanBase = serverUrl.trim().replace(/\/+$/, '');
  const cleanSub = subPath.replace(/^\/+/, '');
  return `${cleanBase}/${cleanSub}`;
}

async function webdavRequest(
  config: WebDavConfig,
  method: 'GET' | 'PUT' | 'MKCOL' | 'PROPFIND',
  subPath: string,
  body?: string
): Promise<SimpleHttpResponse> {
  const fullUrl = buildFullUrl(config.serverUrl, subPath);
  const headers: Record<string, string> = {
    Authorization: encodeBasicAuth(config.username.trim(), config.password.trim()),
  };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json; charset=utf-8';
  }
  if (method === 'PROPFIND') {
    headers['Depth'] = '0';
  }

  // 1. Tauri Desktop (.exe) -> Native Rust HTTP (no CORS)
  if (isTauriRuntime()) {
    const res = await tauriFetch(fullUrl, {
      method,
      headers,
      body,
    });
    const text = await res.text();
    return { status: res.status, ok: res.ok, text };
  }

  // 2. Capacitor Android (.apk) -> Native Android HTTP (no CORS)
  if (isCapacitorNativeRuntime()) {
    const res = await CapacitorHttp.request({
      url: fullUrl,
      method,
      headers,
      data: body,
      responseType: 'text',
    });
    const text =
      typeof res.data === 'string'
        ? res.data
        : res.data == null
        ? ''
        : JSON.stringify(res.data);
    return {
      status: res.status,
      ok: res.status >= 200 && res.status < 300,
      text,
    };
  }

  // 3. Local Dev Browser Preview -> Vite local proxy for Jianguoyun
  const isJianguoyun = fullUrl.startsWith('https://dav.jianguoyun.com/');
  const browserUrl =
    isJianguoyun && import.meta.env.DEV
      ? fullUrl.replace('https://dav.jianguoyun.com', '/webdav-proxy')
      : fullUrl;

  const res = await fetch(browserUrl, {
    method,
    headers,
    body,
  });
  const text = await res.text();
  return { status: res.status, ok: res.ok, text };
}

function explainHttpError(status: number): string {
  if (status === 401) return '认证失败：请检查坚果云邮箱或「应用密码」是否正确';
  if (status === 403) return '无权访问该目录，请检查应用密码权限或目录名称';
  if (status === 404) return '未找到目标路径，请检查服务器地址是否正确';
  if (status === 409) return '云端缺少同步文件夹：请先在坚果云新建「FlowGTD」文件夹，或先在电脑端同步一次';
  if (status === 503) return '坚果云请求过于频繁，请稍后再试';
  return `同步请求失败（HTTP ${status}）`;
}

export async function ensureWebDavFolder(config: WebDavConfig): Promise<void> {
  // Android HttpURLConnection does not support MKCOL; rely on GET/PUT directly on Android.
  if (isCapacitorNativeRuntime()) {
    return;
  }
  const folder = config.folderName.trim().replace(/^\/+|\/+$/g, '') || 'FlowGTD';
  const res = await webdavRequest(config, 'MKCOL', `${folder}/`);
  if (
    res.status === 201 ||
    res.status === 405 ||
    res.status === 200 ||
    res.status === 204 ||
    res.status === 301
  ) {
    return;
  }
  throw new Error(explainHttpError(res.status));
}

export async function testWebDavConnection(config: WebDavConfig): Promise<void> {
  if (!config.username.trim() || !config.password.trim()) {
    throw new Error('请先填写坚果云账号和应用密码');
  }
  if (isCapacitorNativeRuntime()) {
    const folder = config.folderName.trim().replace(/^\/+|\/+$/g, '') || 'FlowGTD';
    const res = await webdavRequest(config, 'GET', `${folder}/${DATA_FILENAME}`);
    if (res.ok || res.status === 404) {
      return;
    }
    throw new Error(explainHttpError(res.status));
  }
  await ensureWebDavFolder(config);
}

export async function syncWithWebDav(
  config: WebDavConfig,
  localStore: GtdStoreData
): Promise<{ merged: GtdStoreData; syncedAt: string }> {
  if (!config.username.trim() || !config.password.trim()) {
    throw new Error('请先配置坚果云账号和应用密码');
  }

  const folder = config.folderName.trim().replace(/^\/+|\/+$/g, '') || 'FlowGTD';
  const filePath = `${folder}/${DATA_FILENAME}`;

  await ensureWebDavFolder(config);

  let merged = localStore;
  const getRes = await webdavRequest(config, 'GET', filePath);

  if (getRes.ok) {
    const text = getRes.text;
    if (text.trim()) {
      try {
        const remoteData = JSON.parse(text) as Partial<GtdStoreData>;
        if (Array.isArray(remoteData.tasks) && Array.isArray(remoteData.projects)) {
          merged = mergeStoreData(localStore, {
            schemaVersion: 1,
            deviceId: remoteData.deviceId || 'remote',
            lastModifiedAt: remoteData.lastModifiedAt || new Date(0).toISOString(),
            tasks: remoteData.tasks,
            projects: remoteData.projects,
          });
        }
      } catch {
        throw new Error('云端备份文件格式异常，无法解析');
      }
    }
  } else if (getRes.status !== 404) {
    throw new Error(explainHttpError(getRes.status));
  }

  const putRes = await webdavRequest(
    config,
    'PUT',
    filePath,
    JSON.stringify(merged, null, 2)
  );
  if (!putRes.ok && putRes.status !== 201 && putRes.status !== 204) {
    throw new Error(explainHttpError(putRes.status));
  }

  return {
    merged,
    syncedAt: new Date().toISOString(),
  };
}

import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cloud,
  Download,
  HelpCircle,
  Loader2,
  RefreshCw,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import { exportJsonWithPicker } from '../lib/exportFile';
import { testWebDavConnection, WebDavConfig } from '../lib/webdav';
import { GtdStoreData } from '../types/gtd';

interface DataSyncModalProps {
  isOpen: boolean;
  store: GtdStoreData;
  webdavConfig: WebDavConfig;
  isSyncing: boolean;
  syncError: string | null;
  onClose: () => void;
  onSaveWebDavConfig: (config: WebDavConfig, triggerSync?: boolean) => void;
  onManualSync: () => Promise<{ ok: boolean; error?: string }>;
  onImport: (data: GtdStoreData) => void;
  onResetSeed: () => void;
}

function formatSyncTime(iso: string | null): string {
  if (!iso) return '尚未同步';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '尚未同步';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export const DataSyncModal: React.FC<DataSyncModalProps> = ({
  isOpen,
  store,
  webdavConfig,
  isSyncing,
  syncError,
  onClose,
  onSaveWebDavConfig,
  onManualSync,
  onImport,
  onResetSeed,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [serverUrl, setServerUrl] = useState('https://dav.jianguoyun.com/dav/');
  const [folderName, setFolderName] = useState('FlowGTD');
  const [autoSync, setAutoSync] = useState(true);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showLocalTools, setShowLocalTools] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [message, setMessage] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );

  useEffect(() => {
    if (!isOpen) return;
    setUsername(webdavConfig.username);
    setPassword(webdavConfig.password);
    setServerUrl(webdavConfig.serverUrl || 'https://dav.jianguoyun.com/dav/');
    setFolderName(webdavConfig.folderName || 'FlowGTD');
    setAutoSync(webdavConfig.autoSync);
    setMessage(null);
  }, [isOpen, webdavConfig]);

  if (!isOpen) return null;

  const buildDraftConfig = (enabled: boolean): WebDavConfig => ({
    ...webdavConfig,
    enabled,
    username: username.trim(),
    password: password.trim(),
    serverUrl: serverUrl.trim() || 'https://dav.jianguoyun.com/dav/',
    folderName: folderName.trim() || 'FlowGTD',
    autoSync,
  });

  const handleSaveAndSync = async (e: React.FormEvent) => {
    e.preventDefault();
    const draft = buildDraftConfig(true);
    setIsTesting(true);
    setMessage(null);
    try {
      await testWebDavConnection(draft);
      onSaveWebDavConfig(draft, true);
      setMessage({ type: 'ok', text: '连接成功，已开启坚果云同步并开始同步数据！' });
    } catch (err) {
      const text = err instanceof Error ? err.message : '连接失败，请检查网络或配置';
      setMessage({ type: 'err', text });
    } finally {
      setIsTesting(false);
    }
  };

  const handleDisableSync = () => {
    const draft = buildDraftConfig(false);
    onSaveWebDavConfig(draft, false);
    setMessage({ type: 'ok', text: '已关闭自动同步，本地数据不受影响。' });
  };

  const handleExport = async () => {
    const filename = `zeno-backup-${new Date().toISOString().slice(0, 10)}.json`;
    const content = JSON.stringify(store, null, 2);
    try {
      const res = await exportJsonWithPicker(filename, content);
      if (res.cancelled) {
        return;
      }
      setMessage({
        type: 'ok',
        text: res.locationText
          ? `已保存备份至：${res.locationText}`
          : '已保存 JSON 备份文件。',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '导出失败，请重试';
      setMessage({ type: 'err', text: msg });
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as GtdStoreData;
      if (!Array.isArray(parsed.tasks) || !Array.isArray(parsed.projects)) {
        setMessage({ type: 'err', text: '导入失败：不是有效的 Zeno 备份文件。' });
        return;
      }
      onImport(parsed);
      setMessage({ type: 'ok', text: '导入成功，数据已恢复。' });
    } catch {
      setMessage({ type: 'err', text: '导入失败：无法解析该 JSON 文件。' });
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="absolute inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/40 backdrop-blur-[1px] p-0 sm:p-4">
      <div className="w-full sm:max-w-md max-h-[92%] flex flex-col rounded-t-2xl sm:rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="shrink-0 flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-semibold text-slate-800">坚果云同步与备份</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Status Banner */}
          <div className="flex items-center justify-between rounded-xl border border-slate-200/80 bg-slate-50 px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0">
              {isSyncing ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-indigo-600" />
              ) : webdavConfig.enabled ? (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              ) : (
                <Cloud className="h-4 w-4 shrink-0 text-slate-400" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-700 truncate">
                  {isSyncing
                    ? '正在与坚果云同步...'
                    : webdavConfig.enabled
                    ? '已连接坚果云 WebDAV'
                    : '未开启云同步（仅本地存储）'}
                </p>
                {webdavConfig.enabled && (
                  <p className="text-[11px] text-slate-400">
                    上次同步：{formatSyncTime(webdavConfig.lastSyncedAt)}
                  </p>
                )}
              </div>
            </div>

            {webdavConfig.enabled && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={async () => {
                  setMessage(null);
                  const res = await onManualSync();
                  if (res.ok) {
                    setMessage({ type: 'ok', text: '坚果云同步成功，数据已保持最新。' });
                  } else if (res.error) {
                    setMessage({ type: 'err', text: res.error });
                  }
                }}
                className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                立即同步
              </button>
            )}
          </div>

          {syncError && (
            <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
              {syncError}
            </p>
          )}

          {/* WebDAV Config Form */}
          <form onSubmit={handleSaveAndSync} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-700">
                坚果云账号设置
              </span>
              <button
                type="button"
                onClick={() => setShowHelp((v) => !v)}
                className="inline-flex items-center gap-1 text-[11px] text-indigo-600 hover:underline"
              >
                <HelpCircle className="h-3.5 w-3.5" />
                如何获取应用密码？
              </button>
            </div>

            {showHelp && (
              <ol className="rounded-xl bg-indigo-50/70 border border-indigo-100 p-3 text-[11px] leading-relaxed text-indigo-900 space-y-1 list-decimal list-inside">
                <li>登录网页版坚果云，点右上角账号 →「账户信息」→「安全选项」</li>
                <li>在「第三方应用管理」里点击「添加应用」，名称填 <code className="font-semibold">Zeno</code></li>
                <li>点击「生成密码」，把生成的那串**应用密码**填到下方（不是登录密码）</li>
              </ol>
            )}

            <div className="space-y-2.5">
              <input
                type="email"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="坚果云登录邮箱"
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="坚果云应用密码（在安全选项中生成）"
                required
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div className="flex items-center justify-between py-0.5">
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={autoSync}
                  onChange={(e) => setAutoSync(e.target.checked)}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
                />
                修改任务与启动时自动同步
              </label>

              <button
                type="button"
                onClick={() => setShowAdvanced((v) => !v)}
                className="inline-flex items-center gap-0.5 text-[11px] text-slate-400 hover:text-slate-600"
              >
                {showAdvanced ? (
                  <ChevronDown className="h-3.5 w-3.5" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" />
                )}
                高级设置
              </button>
            </div>

            {showAdvanced && (
              <div className="space-y-2 rounded-xl bg-slate-50 p-3 border border-slate-200/70">
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    WebDAV 服务器地址
                  </label>
                  <input
                    type="url"
                    value={serverUrl}
                    onChange={(e) => setServerUrl(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    同步文件夹名称
                  </label>
                  <input
                    type="text"
                    value={folderName}
                    onChange={(e) => setFolderName(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-800 focus:border-indigo-500 focus:outline-none"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="submit"
                disabled={isTesting || isSyncing}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {isTesting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    测试连接中...
                  </>
                ) : (
                  '测试连接并开启同步'
                )}
              </button>

              {webdavConfig.enabled && (
                <button
                  type="button"
                  onClick={handleDisableSync}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-medium text-slate-500 hover:bg-slate-50"
                >
                  停用
                </button>
              )}
            </div>
          </form>

          {message && (
            <p
              className={`rounded-xl px-3 py-2 text-xs ${
                message.type === 'ok'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                  : 'bg-rose-50 text-rose-700 border border-rose-200'
              }`}
            >
              {message.text}
            </p>
          )}

          {/* Collapsible Manual JSON Backup Section */}
          <div className="pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setShowLocalTools((v) => !v)}
              className="w-full flex items-center justify-between py-1 text-xs font-medium text-slate-400 hover:text-slate-600"
            >
              <span>本地 JSON 手动备份与重置</span>
              {showLocalTools ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronRight className="h-4 w-4" />
              )}
            </button>

            {showLocalTools && (
              <div className="mt-2.5 space-y-2">
                <button
                  type="button"
                  onClick={handleExport}
                  className="w-full flex items-center justify-between rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <span className="flex items-center gap-2">
                    <Download className="h-4 w-4 text-indigo-600" />
                    导出 JSON 备份文件
                  </span>
                  <span className="text-slate-400">
                    {store.tasks.filter((t) => !t.deletedAt).length} 项任务
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Upload className="h-4 w-4 text-emerald-600" />
                  从 JSON 文件导入恢复
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />

                <button
                  type="button"
                  onClick={() => {
                    onResetSeed();
                    setMessage({ type: 'ok', text: '已清空本地数据。' });
                  }}
                  className="w-full flex items-center gap-2 rounded-xl border border-slate-200 px-3.5 py-2.5 text-xs font-medium text-slate-500 hover:bg-rose-50 hover:text-rose-600 hover:border-rose-200"
                >
                  <RotateCcw className="h-4 w-4" />
                  清空本地数据
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

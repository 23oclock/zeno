import { Capacitor, registerPlugin } from '@capacitor/core';
import { invoke } from '@tauri-apps/api/core';

interface FileExportNativePlugin {
  saveJsonFile(options: {
    filename: string;
    content: string;
  }): Promise<{ saved: boolean; cancelled?: boolean; path?: string }>;
}

const FileExport = registerPlugin<FileExportNativePlugin>('FileExport');

export interface ExportResult {
  saved: boolean;
  cancelled?: boolean;
  locationText?: string;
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

export async function exportJsonWithPicker(
  filename: string,
  content: string
): Promise<ExportResult> {
  // 1. Windows Desktop (Tauri) -> Native Save As dialog
  if (isTauriRuntime()) {
    const savedPath = await invoke<string | null>('save_json_file', {
      filename,
      content,
    });
    if (!savedPath) {
      return { saved: false, cancelled: true };
    }
    return { saved: true, locationText: savedPath };
  }

  // 2. Android (Capacitor) -> Native SAF ACTION_CREATE_DOCUMENT folder picker
  if (isCapacitorNativeRuntime()) {
    const res = await FileExport.saveJsonFile({ filename, content });
    if (res.cancelled || !res.saved) {
      return { saved: false, cancelled: true };
    }
    return { saved: true, locationText: res.path || filename };
  }

  // 3. Modern Desktop Browser -> File System Access API picker if available
  const win = window as unknown as {
    showSaveFilePicker?: (opts: {
      suggestedName?: string;
      types?: { description?: string; accept: Record<string, string[]> }[];
    }) => Promise<{
      name?: string;
      createWritable: () => Promise<{
        write: (data: string) => Promise<void>;
        close: () => Promise<void>;
      }>;
    }>;
  };

  if (typeof win.showSaveFilePicker === 'function') {
    try {
      const handle = await win.showSaveFilePicker({
        suggestedName: filename,
        types: [
          {
            description: 'JSON 备份文件',
            accept: { 'application/json': ['.json'] },
          },
        ],
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return { saved: true, locationText: handle.name || filename };
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        return { saved: false, cancelled: true };
      }
      throw err;
    }
  }

  // 4. Fallback Browser download
  const blob = new Blob([content], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
  return {
    saved: true,
    locationText: `系统「下载」文件夹/${filename}`,
  };
}

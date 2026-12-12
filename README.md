# Zeno

[English](#english) | [中文](#中文说明)

---

## English

**Zeno** is a minimalist, local-first personal task and project manager inspired by the GTD workflow, built to sync seamlessly between **Windows** and **Android**.

### Key Features

* **Focused GTD Workflow**: Inbox (with project-scoped deduplication), Next Actions (today-focused with a collapsible upcoming section), Waiting For, Someday/Maybe, Completed archive, and Projects.
* **Native Cross-Platform Experience**:
  * **Windows Desktop (Tauri v2)**: Lightweight portable `.exe`, frameless integrated titlebar, centered startup window, and mouse drag-and-drop reordering.
  * **Android App (Capacitor)**: Clean single-row category tabs with zero-lag horizontal swipe navigation, right-hand thumb-friendly completion button, long-press drag-and-drop reordering, and keyboard-safe viewport layout.
* **Productivity Essentials**: Unified date & time picker, recurring tasks (`daily` / `weekly` / `monthly`), due-time reminders, global search (`Ctrl + F`), left-side multi-select checkboxes with batch delete & undo.
* **Direct WebDAV Sync (Jianguoyun)**: Local-first storage with per-item `updatedAt` bidirectional merge and soft-delete tombstones. Native desktop and Android builds connect directly to WebDAV with no relay server required.
* **Native Save-As Backup**: Both Windows and Android open native OS directory pickers to export and import full JSON backups.

### Tech Stack

* **Frontend**: React 18 + TypeScript + Vite + Tailwind CSS + `@dnd-kit`
* **Windows Desktop**: Tauri v2 + `tauri-plugin-http` + `rfd`
* **Android**: Capacitor + custom native SAF `FileExportPlugin`

### Local Development & Build

```bash
# Install dependencies & start dev server
npm install
npm run dev

# Build portable Windows .exe (requires Rust & MSVC Build Tools)
npx tauri build --no-bundle

# Build Android .apk (requires JDK 21 & Android SDK API 36)
npm run build
npx cap copy android
cd android
.\gradlew.bat assembleDebug --no-daemon -I aliyun-init.gradle
```

---

## 中文说明

**Zeno** 是一款极简、本地优先、支持 **Windows 桌面端** 与 **Android 手机端** 双向同步的个人任务与项目管理软件（基于 GTD 理念设计）。

### 核心特性

* **标准 GTD 工作流**：收集箱（按项目区分的去重防重复录入）、下一步行动（默认聚焦今日 + 底部折叠「以后」）、等待中、将来/也许、已完成归档与项目拆解。
* **多端原生体验**：
  * **Windows 桌面端（Tauri v2）**：轻量免安装 `.exe`，无冗余系统标题栏、默认居中窗口、鼠标拖拽排序。
  * **Android 手机端（Capacitor）**：顶部单行标签 + 0 延迟左右滑动切换分类、单手右侧完成按钮、长按拖动排序、键盘弹出防遮挡适配。
* **效率功能**：统一日期与时间选择器、重复任务（每天/每周/每月）、到点提醒、全局搜索（`Ctrl + F`）、左侧多选框与批量删除（支持撤销）。
* **坚果云 WebDAV 直连同步**：本地优先存储，按每条任务/项目时间戳双向合并防冲突，原生端直连坚果云无需任何中转服务器。
* **原生选目录备份**：Windows 与 Android 均支持调用系统原生目录选择器导出/导入 JSON 完整备份。

### 技术栈

* 前端：React 18 + TypeScript + Vite + Tailwind CSS + `@dnd-kit`
* Windows 桌面端：Tauri v2 + `tauri-plugin-http` + `rfd`
* Android 手机端：Capacitor + 自定义原生 SAF 文件导出插件 (`FileExportPlugin`)

### 本地开发与打包

#### 1. 安装依赖与浏览器预览
```bash
npm install
npm run dev
```

#### 2. 打包 Windows 免安装 `.exe`
需提前安装 Rust (`rustc` / `cargo`) 与 Visual Studio C++ 构建工具：
```bash
npx tauri build --no-bundle
```
产物位于 `src-tauri/target/release/flow-gtd.exe`。

#### 3. 打包 Android `.apk`
需提前安装 JDK 21 与 Android SDK（API 36）：
```bash
npm run build
npx cap copy android
cd android
.\gradlew.bat assembleDebug --no-daemon -I aliyun-init.gradle
```
产物位于 `android/app/build/outputs/apk/debug/app-debug.apk`。

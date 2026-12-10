import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { AdbSideloadView } from './components/AdbSideloadView';
import { AndroidExportView } from './components/AndroidExportView';
import { EngineTuningView } from './components/EngineTuningView';
import { VrSimulatorView } from './components/VrSimulatorView';
import { generateAndroidProjectFiles } from './generator/androidProjectGenerator';
import { downloadProjectAsZip } from './generator/zipExporter';
import {
  AndroidProjectConfig,
  CustomDictEntry,
  FuzzyRules,
  KeyboardConfig,
  PinyinConfig,
  WorkspaceTab,
} from './types/ime';

const STORAGE_KEYS = {
  keyboard: 'horizon_pinyin_keyboard_v1',
  pinyin: 'horizon_pinyin_engine_v1',
  project: 'horizon_pinyin_android_v1',
  customDict: 'horizon_pinyin_custom_dict_v1',
  freq: 'horizon_pinyin_freq_v1',
};

const DEFAULT_KEYBOARD_CONFIG: KeyboardConfig = {
  curvatureDeg: 18,
  scale: 1,
  glassOpacity: 0.72,
  keyHeightPx: 48,
  soundEnabled: true,
  interactionMode: 'raycast',
  passthroughScene: 'study',
  showRayGuides: true,
};

const DEFAULT_PINYIN_CONFIG: PinyinConfig = {
  fuzzy: {
    z_zh: true,
    c_ch: true,
    s_sh: true,
    n_l: false,
    f_h: false,
    an_ang: true,
    en_eng: true,
    in_ing: true,
  },
  enableInitials: true,
  enableFreqLearning: true,
  candidatesPerPage: 7,
};

const DEFAULT_PROJECT_CONFIG: AndroidProjectConfig = {
  appName: 'Horizon 中文输入法',
  packageName: 'com.horizonime.questpinyin',
  serviceClassName: 'QuestPinyinImeService',
  versionName: '1.0.0',
  versionCode: 1,
  minSdk: 29,
  targetSdk: 34,
  includeGithubActions: true,
  githubRepoUrl: 'https://github.com/KingserJake/quest3-zh-ime.git',
};

const DEFAULT_CUSTOM_DICT: CustomDictEntry[] = [
  { id: 'c1', pinyin: 'tou shi mo shi', word: '透视模式', weight: 1050 },
  { id: 'c2', pinyin: 'jie zou guang jian', word: '节奏光剑', weight: 1020 },
  { id: 'c3', pinyin: 'kong jian ping', word: '空间屏', weight: 1000 },
  { id: 'c4', pinyin: 'ban tiao ming', word: '半条命', weight: 990 },
  { id: 'c5', pinyin: 'di san fang', word: '第三方', weight: 980 },
];

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...JSON.parse(raw) };
  } catch {
    return fallback;
  }
}

function loadArrayFromStorage<T>(key: string, fallback: T[]): T[] {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch {
    return fallback;
  }
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'simulator', label: 'VR 透视模拟器' },
  { id: 'engine', label: '全拼引擎与词库' },
  { id: 'export', label: 'Android 源码导出' },
  { id: 'adb', label: 'ADB 侧载指引' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('simulator');
  const [keyboardConfig, setKeyboardConfig] = useState<KeyboardConfig>(() =>
    loadFromStorage(STORAGE_KEYS.keyboard, DEFAULT_KEYBOARD_CONFIG)
  );
  const [pinyinConfig, setPinyinConfig] = useState<PinyinConfig>(() => {
    const saved = loadFromStorage(STORAGE_KEYS.pinyin, DEFAULT_PINYIN_CONFIG);
    return {
      ...DEFAULT_PINYIN_CONFIG,
      ...saved,
      fuzzy: { ...DEFAULT_PINYIN_CONFIG.fuzzy, ...(saved.fuzzy ?? {}) },
    };
  });
  const [projectConfig, setProjectConfig] = useState<AndroidProjectConfig>(() =>
    loadFromStorage(STORAGE_KEYS.project, DEFAULT_PROJECT_CONFIG)
  );
  const [customDict, setCustomDict] = useState<CustomDictEntry[]>(() =>
    loadArrayFromStorage(STORAGE_KEYS.customDict, DEFAULT_CUSTOM_DICT)
  );
  const [userFreqMap, setUserFreqMap] = useState<Record<string, number>>(() =>
    loadFromStorage(STORAGE_KEYS.freq, {})
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isQuickExporting, setIsQuickExporting] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.keyboard, JSON.stringify(keyboardConfig));
    } catch {
      // ignore storage quota errors
    }
  }, [keyboardConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.pinyin, JSON.stringify(pinyinConfig));
    } catch {
      // ignore
    }
  }, [pinyinConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.project, JSON.stringify(projectConfig));
    } catch {
      // ignore
    }
  }, [projectConfig]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.customDict, JSON.stringify(customDict));
    } catch {
      // ignore
    }
  }, [customDict]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.freq, JSON.stringify(userFreqMap));
    } catch {
      // ignore
    }
  }, [userFreqMap]);

  const handleUpdateKeyboardConfig = useCallback((patch: Partial<KeyboardConfig>) => {
    setKeyboardConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetKeyboardConfig = useCallback(() => {
    setKeyboardConfig(DEFAULT_KEYBOARD_CONFIG);
    showToast('已恢复 Quest 3 曲面键盘推荐默认参数');
  }, [showToast]);

  const handleUpdatePinyinConfig = useCallback((patch: Partial<PinyinConfig>) => {
    setPinyinConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleFuzzyRule = useCallback((key: keyof FuzzyRules) => {
    setPinyinConfig((prev) => ({
      ...prev,
      fuzzy: { ...prev.fuzzy, [key]: !prev.fuzzy[key] },
    }));
  }, []);

  const handleRecordWordUsage = useCallback((word: string) => {
    setUserFreqMap((prev) => ({
      ...prev,
      [word]: (prev[word] ?? 0) + 1,
    }));
  }, []);

  const handleAddCustomEntry = useCallback(
    (entry: Omit<CustomDictEntry, 'id'>) => {
      const next: CustomDictEntry = {
        ...entry,
        id: `custom-${Date.now()}`,
      };
      setCustomDict((prev) => [next, ...prev]);
      showToast(`已添加自定义词条「${entry.word}」并同步至 APK 词库`);
    },
    [showToast]
  );

  const handleDeleteCustomEntry = useCallback((id: string) => {
    setCustomDict((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleResetLearnedFreq = useCallback(() => {
    setUserFreqMap({});
    showToast('已清空本地动态词频学习记录');
  }, [showToast]);

  const handleUpdateProjectConfig = useCallback((patch: Partial<AndroidProjectConfig>) => {
    setProjectConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleHeaderQuickExport = async () => {
    if (isQuickExporting) return;
    setIsQuickExporting(true);
    try {
      const files = generateAndroidProjectFiles(
        projectConfig,
        keyboardConfig,
        pinyinConfig,
        customDict
      );
      await downloadProjectAsZip(
        files,
        `${projectConfig.packageName}-v${projectConfig.versionName}`
      );
      showToast(`已导出完整 Android 工程包（${files.length} 个文件，含云端出 APK 工作流）`);
    } finally {
      setIsQuickExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0F17] text-[#E6EDF7] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-[#0B0F17]/92 backdrop-blur-xl border-b border-white/8">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('simulator')}
            className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E7CF6] rounded"
          >
            Horizon Pinyin
          </button>

          {/* Zone 2: 4 Clean Single-Line Navigation Links */}
          <nav
            aria-label="主功能导航"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-white' : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span className="absolute inset-x-0 bottom-0 h-[2px] bg-[#2E7CF6]" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action */}
          <div className="shrink-0">
            <button
              type="button"
              disabled={isQuickExporting}
              onClick={handleHeaderQuickExport}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2E7CF6] hover:bg-[#2563EB] disabled:opacity-50 text-xs font-semibold text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isQuickExporting ? '打包中...' : '导出 Android 工程'}</span>
            </button>
          </div>
        </div>

        {/* Mobile compact single-line nav strip */}
        <nav
          aria-label="移动端导航"
          className="md:hidden flex items-center gap-5 px-5 overflow-x-auto border-t border-white/6 text-xs font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`py-2.5 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-[#2E7CF6] text-white'
                    : 'border-transparent text-[#94A3B8]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Workspace Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-5 sm:px-6 py-6 space-y-5">
        {/* Contextual Section Heading */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
              {activeTab === 'simulator'
                ? 'Quest 3 曲面中文键盘透视模拟器'
                : activeTab === 'engine'
                  ? '离线全拼引擎与自定义词库'
                  : activeTab === 'export'
                    ? 'Android InputMethodService 工程与 APK 导出'
                    : 'Quest 3 ADB 侧载与系统启用工作台'}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[#94A3B8]">
              <span>Meta Horizon OS</span>
              <span aria-hidden="true">·</span>
              <span>离线全拼 / 简拼 / 模糊音</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[#CBD5E1]">{projectConfig.packageName}</span>
            </div>
          </div>
        </div>

        {/* Active View */}
        {activeTab === 'simulator' && (
          <VrSimulatorView
            keyboardConfig={keyboardConfig}
            pinyinConfig={pinyinConfig}
            customDict={customDict}
            userFreqMap={userFreqMap}
            onUpdateKeyboardConfig={handleUpdateKeyboardConfig}
            onResetKeyboardConfig={handleResetKeyboardConfig}
            onRecordWordUsage={handleRecordWordUsage}
          />
        )}

        {activeTab === 'engine' && (
          <EngineTuningView
            pinyinConfig={pinyinConfig}
            customDict={customDict}
            userFreqMap={userFreqMap}
            onUpdatePinyinConfig={handleUpdatePinyinConfig}
            onToggleFuzzyRule={handleToggleFuzzyRule}
            onAddCustomEntry={handleAddCustomEntry}
            onDeleteCustomEntry={handleDeleteCustomEntry}
            onResetLearnedFreq={handleResetLearnedFreq}
          />
        )}

        {activeTab === 'export' && (
          <AndroidExportView
            projectConfig={projectConfig}
            keyboardConfig={keyboardConfig}
            pinyinConfig={pinyinConfig}
            customDict={customDict}
            onUpdateProjectConfig={handleUpdateProjectConfig}
            onExportSuccess={(count) =>
              showToast(`已导出完整 Android 工程包（${count} 个文件，含 GitHub Actions 自动出 APK 配置）`)
            }
          />
        )}

        {activeTab === 'adb' && <AdbSideloadView projectConfig={projectConfig} />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-white/6 py-4 px-5 sm:px-6 text-xs text-[#64748B]">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>Horizon Pinyin — Quest 3 中文全拼输入法开源工程工作台</span>
          <span>离线拼音引擎与配置自动保存于本地浏览器</span>
        </div>
      </footer>

      {/* Completion Toast */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl bg-[#131924] border border-[#2E7CF6]/45 text-xs text-white shadow-[0_14px_36px_rgba(0,0,0,0.55)]"
        >
          <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}

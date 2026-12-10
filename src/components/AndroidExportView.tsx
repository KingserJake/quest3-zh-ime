import React, { useMemo, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Download,
  FileCode2,
  FolderGit2,
  PackageCheck,
} from 'lucide-react';
import { generateAndroidProjectFiles } from '../generator/androidProjectGenerator';
import { downloadProjectAsZip } from '../generator/zipExporter';
import {
  AndroidProjectConfig,
  CustomDictEntry,
  GeneratedProjectFile,
  KeyboardConfig,
  PinyinConfig,
} from '../types/ime';

interface AndroidExportViewProps {
  projectConfig: AndroidProjectConfig;
  keyboardConfig: KeyboardConfig;
  pinyinConfig: PinyinConfig;
  customDict: CustomDictEntry[];
  onUpdateProjectConfig: (patch: Partial<AndroidProjectConfig>) => void;
  onExportSuccess: (fileCount: number) => void;
}

const PACKAGE_REGEX = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const CLASS_REGEX = /^[A-Z][A-Za-z0-9_]*$/;

const CATEGORY_LABELS: Record<GeneratedProjectFile['category'], string> = {
  kotlin: 'Kotlin 核心源码',
  resources: 'Android 清单、布局与词库',
  build: 'Gradle 构建配置',
  ci: '云端出包与说明文档',
};

export const AndroidExportView: React.FC<AndroidExportViewProps> = ({
  projectConfig,
  keyboardConfig,
  pinyinConfig,
  customDict,
  onUpdateProjectConfig,
  onExportSuccess,
}) => {
  const [selectedPath, setSelectedPath] = useState<string | null>(null);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  const isPackageValid = PACKAGE_REGEX.test(projectConfig.packageName.trim());
  const isServiceValid = CLASS_REGEX.test(projectConfig.serviceClassName.trim());
  const canExport = isPackageValid && isServiceValid && projectConfig.appName.trim().length > 0;

  const files = useMemo(
    () => generateAndroidProjectFiles(projectConfig, keyboardConfig, pinyinConfig, customDict),
    [projectConfig, keyboardConfig, pinyinConfig, customDict]
  );

  const activeFile = useMemo(() => {
    return files.find((f) => f.path === selectedPath) ?? files[0];
  }, [files, selectedPath]);

  const groupedFiles = useMemo(() => {
    const groups: Record<GeneratedProjectFile['category'], GeneratedProjectFile[]> = {
      kotlin: [],
      resources: [],
      build: [],
      ci: [],
    };
    for (const f of files) {
      groups[f.category].push(f);
    }
    return groups;
  }, [files]);

  const handleCopyFile = async (file: GeneratedProjectFile) => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedPath(file.path);
      window.setTimeout(() => setCopiedPath((curr) => (curr === file.path ? null : curr)), 1800);
    } catch {
      // Clipboard fallback ignored if blocked
    }
  };

  const handleDownloadZip = async () => {
    if (!canExport || isExporting) return;
    setIsExporting(true);
    try {
      await downloadProjectAsZip(
        files,
        `${projectConfig.packageName}-v${projectConfig.versionName}`
      );
      onExportSuccess(files.length);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Row: APK Metadata Config + Cloud Build Guide */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <section className="xl:col-span-8 bg-[#131924] border border-white/8 rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <PackageCheck className="w-4 h-4 text-[#60A5FA]" />
              <h2 className="text-base font-semibold text-white">Android APK 工程参数</h2>
            </div>
            <span className="text-xs text-[#94A3B8] font-mono tabular-nums">
              共 {files.length} 个工程文件 · 目标 API {projectConfig.targetSdk}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">输入法显示名称</label>
              <input
                type="text"
                value={projectConfig.appName}
                onChange={(e) => onUpdateProjectConfig({ appName: e.target.value })}
                className="w-full px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/10 text-sm text-white focus:outline-none focus:border-[#2E7CF6]"
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">Android 包名 (Application ID)</label>
              <input
                type="text"
                value={projectConfig.packageName}
                onChange={(e) => onUpdateProjectConfig({ packageName: e.target.value.trim() })}
                className={`w-full px-3 py-2 rounded-xl bg-[#0B0F17] border text-sm font-mono text-white focus:outline-none ${
                  isPackageValid
                    ? 'border-white/10 focus:border-[#2E7CF6]'
                    : 'border-[#F59E0B] focus:border-[#F59E0B]'
                }`}
              />
              {!isPackageValid && (
                <p className="mt-1 text-[11px] text-[#F59E0B]">
                  需符合反向域名格式，例如 com.horizonime.questpinyin
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">IME 服务类名</label>
              <input
                type="text"
                value={projectConfig.serviceClassName}
                onChange={(e) =>
                  onUpdateProjectConfig({ serviceClassName: e.target.value.trim() })
                }
                className={`w-full px-3 py-2 rounded-xl bg-[#0B0F17] border text-sm font-mono text-white focus:outline-none ${
                  isServiceValid
                    ? 'border-white/10 focus:border-[#2E7CF6]'
                    : 'border-[#F59E0B] focus:border-[#F59E0B]'
                }`}
              />
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">版本名 / 版本号</label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={projectConfig.versionName}
                  onChange={(e) => onUpdateProjectConfig({ versionName: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/10 text-sm font-mono text-white focus:outline-none focus:border-[#2E7CF6]"
                />
                <input
                  type="number"
                  min={1}
                  value={projectConfig.versionCode}
                  onChange={(e) =>
                    onUpdateProjectConfig({ versionCode: Math.max(1, Number(e.target.value) || 1) })
                  }
                  className="px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/10 text-sm font-mono tabular-nums text-white focus:outline-none focus:border-[#2E7CF6]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#94A3B8] mb-1.5">SDK 兼容范围（Quest 3）</label>
              <div className="px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/8 text-sm font-mono text-[#CBD5E1] tabular-nums">
                minSdk {projectConfig.minSdk} · targetSdk {projectConfig.targetSdk}
              </div>
            </div>

            <div className="flex flex-col justify-end">
              <button
                type="button"
                onClick={() =>
                  onUpdateProjectConfig({
                    includeGithubActions: !projectConfig.includeGithubActions,
                  })
                }
                className={`w-full flex items-center justify-between px-3 py-2 rounded-xl border text-xs transition-colors cursor-pointer ${
                  projectConfig.includeGithubActions
                    ? 'bg-[#2E7CF6]/14 border-[#2E7CF6]/50 text-white'
                    : 'bg-[#0B0F17] border-white/10 text-[#94A3B8]'
                }`}
              >
                <span>附带 GitHub Actions 云端出 APK</span>
                <span className="font-medium">
                  {projectConfig.includeGithubActions ? '已开启' : '关闭'}
                </span>
              </button>
            </div>
          </div>
        </section>

        {/* Cloud APK + GitHub Release Card */}
        <section className="xl:col-span-4 bg-[#131924] border border-white/8 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-[#60A5FA]" />
              <h3 className="text-sm font-semibold text-white">推送 GitHub 自动发布 Release APK</h3>
            </div>

            <div>
              <label className="block text-[11px] text-[#94A3B8] mb-1">
                你的 GitHub 仓库地址（选填，将同步写入推送脚本）
              </label>
              <input
                type="text"
                value={projectConfig.githubRepoUrl}
                onChange={(e) => onUpdateProjectConfig({ githubRepoUrl: e.target.value })}
                placeholder="https://github.com/你的用户名/quest3-chinese-ime.git"
                className="w-full px-3 py-1.5 rounded-lg bg-[#0B0F17] border border-white/10 text-xs font-mono text-white placeholder-[#64748B] focus:outline-none focus:border-[#2E7CF6]"
              />
            </div>

            <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                <span>解压后在目录执行以下命令</span>
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      projectConfig.githubRepoUrl.trim() ||
                      'https://github.com/YOUR_USERNAME/quest3-chinese-ime.git';
                    const cmd = `bash push-to-github.sh ${url}`;
                    navigator.clipboard?.writeText(cmd).catch(() => {});
                    setCopiedPath('__git_push__');
                    window.setTimeout(
                      () => setCopiedPath((c) => (c === '__git_push__' ? null : c)),
                      1800
                    );
                  }}
                  className="flex items-center gap-1 text-[#60A5FA] hover:text-white transition-colors cursor-pointer"
                >
                  {copiedPath === '__git_push__' ? (
                    <>
                      <Check className="w-3 h-3 text-[#16A34A]" />
                      <span>已复制</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3 h-3" />
                      <span>复制推送命令</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="font-mono text-[11px] text-[#E2E8F0] whitespace-pre-wrap break-all leading-relaxed">
                {`bash push-to-github.sh ${
                  projectConfig.githubRepoUrl.trim() ||
                  'https://github.com/YOUR_USERNAME/quest3-chinese-ime.git'
                }`}
              </pre>
            </div>

            <p className="text-[11px] text-[#94A3B8] leading-relaxed">
              推送后 GitHub Actions 将自动编译并创建{' '}
              <span className="font-mono text-white">v{projectConfig.versionName}</span> Release，
              直接把 APK 挂载到仓库的 <span className="text-white">Releases</span> 页面。
            </p>
          </div>

          <button
            type="button"
            disabled={!canExport || isExporting}
            onClick={handleDownloadZip}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#2E7CF6] hover:bg-[#2563EB] disabled:opacity-45 text-sm font-semibold text-white transition-colors cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>{isExporting ? '正在打包工程...' : '导出完整 Android 工程 (.zip)'}</span>
          </button>
        </section>
      </div>

      {/* Interactive Generated Source Code Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* File Explorer */}
        <div className="lg:col-span-4 bg-[#131924] border border-white/8 rounded-2xl p-4 space-y-4 max-h-[560px] overflow-y-auto">
          <div className="flex items-center gap-2 px-1">
            <Code2 className="w-4 h-4 text-[#60A5FA]" />
            <h3 className="text-sm font-semibold text-white">生成源码结构审查</h3>
          </div>

          {(['kotlin', 'resources', 'build', 'ci'] as GeneratedProjectFile['category'][]).map(
            (cat) => {
              const items = groupedFiles[cat];
              if (items.length === 0) return null;
              return (
                <div key={cat} className="space-y-1">
                  <div className="px-2 py-1 text-[11px] font-medium text-[#64748B]">
                    {CATEGORY_LABELS[cat]}
                  </div>
                  {items.map((file) => {
                    const isSelected = activeFile.path === file.path;
                    const shortName = file.path.split('/').pop() ?? file.path;
                    return (
                      <button
                        key={file.path}
                        type="button"
                        onClick={() => setSelectedPath(file.path)}
                        className={`w-full text-left px-2.5 py-2 rounded-xl transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-[#2E7CF6]/16 border border-[#2E7CF6]/45 text-white'
                            : 'border border-transparent text-[#CBD5E1] hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <FileCode2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              isSelected ? 'text-[#60A5FA]' : 'text-[#64748B]'
                            }`}
                          />
                          <span className="font-mono text-xs truncate">{shortName}</span>
                        </div>
                        <div className="mt-0.5 pl-5 text-[11px] text-[#64748B] truncate">
                          {file.path}
                        </div>
                      </button>
                    );
                  })}
                </div>
              );
            }
          )}
        </div>

        {/* Code Content Preview */}
        <div className="lg:col-span-8 bg-[#0D121B] border border-white/10 rounded-2xl overflow-hidden flex flex-col max-h-[560px]">
          <div className="flex items-center justify-between gap-3 px-4 py-3 bg-[#131924] border-b border-white/8">
            <div className="min-w-0">
              <div className="font-mono text-xs font-semibold text-white truncate">
                {activeFile.path}
              </div>
              <div className="text-[11px] text-[#94A3B8] truncate mt-0.5">
                {activeFile.description}
              </div>
            </div>
            <button
              type="button"
              onClick={() => handleCopyFile(activeFile)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/6 hover:bg-white/12 text-xs text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedPath === activeFile.path ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                  <span>已复制</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>复制文件</span>
                </>
              )}
            </button>
          </div>

          <pre className="p-4 overflow-auto text-xs leading-relaxed font-mono text-[#CBD5E1] flex-1">
            <code>
              {activeFile.content.length > 18000
                ? activeFile.content.slice(0, 18000) +
                  '\n\n# ... 其余词库条目已折叠预览，导出 ZIP 时将完整写入全部条目 ...'
                : activeFile.content}
            </code>
          </pre>
        </div>
      </div>
    </div>
  );
};

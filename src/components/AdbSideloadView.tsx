import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  RotateCcw,
  Terminal,
  Usb,
} from 'lucide-react';
import { AndroidProjectConfig } from '../types/ime';

interface AdbSideloadViewProps {
  projectConfig: AndroidProjectConfig;
}

interface CommandStep {
  id: string;
  stepNum: string;
  title: string;
  desc: string;
  command: string;
}

export const AdbSideloadView: React.FC<AdbSideloadViewProps> = ({ projectConfig }) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [apkFileName, setApkFileName] = useState('app-debug.apk');

  const pkg = projectConfig.packageName.trim() || 'com.horizonime.questpinyin';
  const service = projectConfig.serviceClassName.trim() || 'QuestPinyinImeService';
  const imeComponent = `${pkg}/.${service}`;

  const steps: CommandStep[] = [
    {
      id: 'devices',
      stepNum: '01',
      title: '确认 Quest 3 USB 调试已授权连接',
      desc: '通过手机 Meta Horizon App 开启头显“开发者模式”，用数据线连接电脑并在头显内点击“始终允许此电脑调试”。',
      command: 'adb devices',
    },
    {
      id: 'install',
      stepNum: '02',
      title: '侧载安装中文输入法 APK',
      desc: '将云端 Actions 或 Android Studio 编译出的 APK 推送安装至 Quest 3（也可使用 SideQuest 拖入安装）。',
      command: `adb install -r ${apkFileName.trim() || 'app-debug.apk'}`,
    },
    {
      id: 'list',
      stepNum: '03',
      title: '核验系统已识别输入法服务 ID',
      desc: '列出 Horizon OS 中注册的全部输入法组件，确认输出中包含你的自定义组件路径。',
      command: 'adb shell ime list -a',
    },
    {
      id: 'enable',
      stepNum: '04',
      title: '启用并设为 Quest 3 默认输入法',
      desc: '由于 Horizon OS 隐藏了标准 Android 输入法切换菜单，需要通过以下两条 ADB 命令激活并设为默认 IME。',
      command: `adb shell ime enable ${imeComponent}\nadb shell ime set ${imeComponent}`,
    },
  ];

  const allInOneScript = [
    `adb install -r ${apkFileName.trim() || 'app-debug.apk'}`,
    `adb shell ime enable ${imeComponent}`,
    `adb shell ime set ${imeComponent}`,
  ].join('\n');

  const rollbackCommand = 'adb shell ime reset';

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // ignore if clipboard unavailable
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner Strip */}
      <div className="bg-[#131924] border border-white/8 rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Usb className="w-4 h-4 text-[#60A5FA]" />
            <h2 className="text-base font-semibold text-white">
              Quest 3 ADB 侧载与输入法启用命令台
            </h2>
          </div>
          <p className="text-xs text-[#94A3B8]">
            当前目标组件已自动绑定：
            <span className="font-mono text-[#E2E8F0] ml-1.5">{imeComponent}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-[#0B0F17] border border-white/10 rounded-xl px-3 py-1.5">
            <span className="text-xs text-[#64748B] whitespace-nowrap">APK 文件名</span>
            <input
              type="text"
              value={apkFileName}
              onChange={(e) => setApkFileName(e.target.value)}
              className="w-40 bg-transparent text-xs font-mono text-white focus:outline-none"
            />
          </div>

          <button
            type="button"
            onClick={() => copyText('all', allInOneScript)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2E7CF6] hover:bg-[#2563EB] text-xs font-semibold text-white transition-colors whitespace-nowrap cursor-pointer"
          >
            {copiedId === 'all' ? (
              <>
                <Check className="w-3.5 h-3.5" />
                <span>已复制一键安装命令</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>复制全部安装启用命令</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Step Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {steps.map((step) => (
          <section
            key={step.id}
            className="bg-[#131924] border border-white/8 rounded-2xl p-5 flex flex-col justify-between gap-4"
          >
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-[#60A5FA] font-mono">
                <span>{step.stepNum}.</span>
                <span className="font-sans text-sm font-semibold text-white">{step.title}</span>
              </div>
              <p className="text-xs text-[#94A3B8] leading-relaxed">{step.desc}</p>
            </div>

            <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-3 flex items-start justify-between gap-3">
              <pre className="font-mono text-xs text-[#E2E8F0] whitespace-pre-wrap break-all leading-relaxed">
                {step.command}
              </pre>
              <button
                type="button"
                onClick={() => copyText(step.id, step.command)}
                className="p-1.5 rounded-lg bg-white/6 hover:bg-white/14 text-white/80 hover:text-white transition-colors shrink-0 cursor-pointer"
                aria-label={`复制步骤 ${step.stepNum} 命令`}
              >
                {copiedId === step.id ? (
                  <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </section>
        ))}
      </div>

      {/* Bottom Row: Safe Rollback + Horizon OS Compatibility Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <section className="lg:col-span-5 bg-[#131924] border border-white/8 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#60A5FA]" />
            <h3 className="text-sm font-semibold text-white">安全回滚：恢复 Quest 3 原生键盘</h3>
          </div>
          <p className="text-xs text-[#94A3B8] leading-relaxed">
            如果随时想切回 Meta Horizon OS 系统自带虚拟键盘，只需执行重置命令即可立即恢复，不会影响系统设置。
          </p>
          <div className="rounded-xl bg-[#0B0F17] border border-white/10 p-3 flex items-center justify-between gap-3">
            <code className="font-mono text-xs text-[#E2E8F0]">{rollbackCommand}</code>
            <button
              type="button"
              onClick={() => copyText('rollback', rollbackCommand)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/6 hover:bg-white/14 text-xs text-white transition-colors shrink-0 cursor-pointer"
            >
              {copiedId === 'rollback' ? (
                <>
                  <Check className="w-3 h-3 text-[#16A34A]" />
                  <span>已复制</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>复制</span>
                </>
              )}
            </button>
          </div>
        </section>

        <section className="lg:col-span-7 bg-[#131924] border border-white/8 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#D97706]" />
            <h3 className="text-sm font-semibold text-white">Meta Horizon OS 第三方输入法兼容提示</h3>
          </div>
          <ul className="space-y-2 text-xs text-[#CBD5E1] leading-relaxed">
            <li className="flex items-start gap-2">
              <Terminal className="w-3.5 h-3.5 text-[#64748B] shrink-0 mt-0.5" />
              <span>
                <strong>2D 安卓应用表现最佳</strong>：在侧载的 Chrome、Bilibili、微信、Notion 等标准 Android
                2D 应用中，第三方 InputMethodService 呼出与候选词上屏最稳定。
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Terminal className="w-3.5 h-3.5 text-[#64748B] shrink-0 mt-0.5" />
              <span>
                <strong>Meta 原生系统界面行为</strong>：部分 Quest 系统级弹窗或原生 VR 游戏内建了自研输入框，仍可能优先调用系统软键盘，属 Horizon OS 架构正常机制。
              </span>
            </li>
            <li className="flex items-start gap-2">
              <Terminal className="w-3.5 h-3.5 text-[#64748B] shrink-0 mt-0.5" />
              <span>
                <strong>头显内调参入口</strong>：安装后可在 Quest 3 应用库右上角筛选“未知来源（Unknown Sources）”打开「{projectConfig.appName}」随时开关模糊音与简拼。
              </span>
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
};

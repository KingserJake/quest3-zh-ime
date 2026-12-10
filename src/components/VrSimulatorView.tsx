import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Globe,
  Hand,
  MessageSquare,
  RotateCcw,
  Search,
  Send,
  Sliders,
  Sparkles,
  StickyNote,
  Volume2,
  VolumeX,
  Wand2,
} from 'lucide-react';
import { queryPinyin } from '../engine/pinyinEngine';
import { playSpatialKeySound } from '../engine/soundFeedback';
import {
  CandidateItem,
  ChatMessage,
  CustomDictEntry,
  KeyboardConfig,
  PassthroughScene,
  PinyinConfig,
  VrAppId,
} from '../types/ime';
import { CurvedVrKeyboard } from './CurvedVrKeyboard';

interface VrSimulatorViewProps {
  keyboardConfig: KeyboardConfig;
  pinyinConfig: PinyinConfig;
  customDict: CustomDictEntry[];
  userFreqMap: Record<string, number>;
  onUpdateKeyboardConfig: (patch: Partial<KeyboardConfig>) => void;
  onResetKeyboardConfig: () => void;
  onRecordWordUsage: (word: string) => void;
}

const SCENE_ASSETS: Record<
  PassthroughScene,
  { label: string; image: string | null; fallbackClass: string }
> = {
  study: {
    label: '彩色透视 · 书房',
    image: '/src/assets/images/quest_passthrough_study_1796864421229.jpg',
    fallbackClass: 'from-[#2A241E] via-[#1B222C] to-[#0F141D]',
  },
  living: {
    label: '彩色透视 · 客厅',
    image: '/src/assets/images/quest_passthrough_living_1796864422120.jpg',
    fallbackClass: 'from-[#2E2924] via-[#1F242B] to-[#11161E]',
  },
  void: {
    label: '沉浸暗室',
    image: null,
    fallbackClass: 'from-[#101829] via-[#0B101B] to-[#070A12]',
  },
};

const INITIAL_CHAT: ChatMessage[] = [
  {
    id: 'm1',
    sender: 'peer',
    author: '林远 · Quest 3',
    text: '晚上一起体验新的混合现实桌游吗？你那边输入法装好了没？',
    time: '20:14',
  },
];

const QUICK_DEMOS: Array<{ label: string; pinyin: string; hint: string }> = [
  { label: '连拼演示', pinyin: 'zhongwenshurufa', hint: '中文输入法' },
  { label: '简拼演示', pinyin: 'zwsrf', hint: '声母简拼' },
  { label: '模糊音演示', pinyin: 'surufa', hint: 's/sh 模糊' },
  { label: '透视词组', pinyin: 'caisetoushi', hint: '彩色透视' },
];

export const VrSimulatorView: React.FC<VrSimulatorViewProps> = ({
  keyboardConfig,
  pinyinConfig,
  customDict,
  userFreqMap,
  onUpdateKeyboardConfig,
  onResetKeyboardConfig,
  onRecordWordUsage,
}) => {
  const [activeApp, setActiveApp] = useState<VrAppId>('browser');
  const [isChinese, setIsChinese] = useState(true);
  const [isShift, setIsShift] = useState(false);
  const [isSymbolMode, setIsSymbolMode] = useState(false);
  const [rawPinyin, setRawPinyin] = useState('');
  const [candidatePage, setCandidatePage] = useState(0);
  const [activePhysicalKey, setActivePhysicalKey] = useState<string | null>(null);
  const [imageError, setImageError] = useState<Record<string, boolean>>({});

  // Target VR app states
  const [browserQuery, setBrowserQuery] = useState('Quest 3 彩色透视体验');
  const [searchHistory, setSearchHistory] = useState<string[]>([
    'Meta Horizon OS 中文输入法安装',
    'Quest 3 手势追踪技巧',
  ]);
  const [chatDraft, setChatDraft] = useState('');
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT);
  const [noteContent, setNoteContent] = useState(
    'Quest 3 空间工作记录：\n1. 曲面键盘 18° 视角下双射线点击很舒适。\n2. '
  );

  const queryResult = useMemo(
    () => queryPinyin(rawPinyin, pinyinConfig, customDict, userFreqMap),
    [rawPinyin, pinyinConfig, customDict, userFreqMap]
  );

  const appendCommittedText = useCallback(
    (text: string) => {
      if (activeApp === 'browser') {
        setBrowserQuery((prev) => prev + text);
      } else if (activeApp === 'chat') {
        setChatDraft((prev) => prev + text);
      } else {
        setNoteContent((prev) => prev + text);
      }
    },
    [activeApp]
  );

  const deleteLastChar = useCallback(() => {
    if (activeApp === 'browser') {
      setBrowserQuery((prev) => prev.slice(0, -1));
    } else if (activeApp === 'chat') {
      setChatDraft((prev) => prev.slice(0, -1));
    } else {
      setNoteContent((prev) => prev.slice(0, -1));
    }
  }, [activeApp]);

  const handleSelectCandidate = useCallback(
    (cand: CandidateItem) => {
      if (keyboardConfig.soundEnabled) playSpatialKeySound('commit');
      appendCommittedText(cand.word);
      onRecordWordUsage(cand.word);

      // Consume matched characters from rawPinyin
      const cleanRaw = rawPinyin.replace(/'/g, '');
      const remaining = cleanRaw.slice(cand.matchedLength);
      setRawPinyin(remaining);
      setCandidatePage(0);
    },
    [appendCommittedText, keyboardConfig.soundEnabled, onRecordWordUsage, rawPinyin]
  );

  const handleLetterKey = useCallback(
    (char: string) => {
      if (keyboardConfig.soundEnabled) playSpatialKeySound('key');
      if (!isChinese) {
        const out = isShift ? char.toUpperCase() : char.toLowerCase();
        appendCommittedText(out);
        if (isShift) setIsShift(false);
        return;
      }
      setRawPinyin((prev) => (prev.length < 36 ? prev + char.toLowerCase() : prev));
      setCandidatePage(0);
    },
    [appendCommittedText, isChinese, isShift, keyboardConfig.soundEnabled]
  );

  const handleBackspace = useCallback(() => {
    if (keyboardConfig.soundEnabled) playSpatialKeySound('delete');
    if (rawPinyin.length > 0) {
      setRawPinyin((prev) => prev.slice(0, -1));
      setCandidatePage(0);
    } else {
      deleteLastChar();
    }
  }, [deleteLastChar, keyboardConfig.soundEnabled, rawPinyin.length]);

  const handleSpace = useCallback(() => {
    if (isChinese && rawPinyin.length > 0) {
      if (queryResult.candidates.length > 0) {
        handleSelectCandidate(queryResult.candidates[0]);
      } else {
        if (keyboardConfig.soundEnabled) playSpatialKeySound('commit');
        appendCommittedText(rawPinyin);
        setRawPinyin('');
      }
      return;
    }
    if (keyboardConfig.soundEnabled) playSpatialKeySound('key');
    appendCommittedText(' ');
  }, [
    appendCommittedText,
    handleSelectCandidate,
    isChinese,
    keyboardConfig.soundEnabled,
    queryResult.candidates,
    rawPinyin,
  ]);

  const handleEnter = useCallback(() => {
    if (rawPinyin.length > 0) {
      if (keyboardConfig.soundEnabled) playSpatialKeySound('commit');
      appendCommittedText(rawPinyin);
      setRawPinyin('');
      setCandidatePage(0);
      return;
    }

    if (keyboardConfig.soundEnabled) playSpatialKeySound('commit');
    if (activeApp === 'browser') {
      const trimmed = browserQuery.trim();
      if (trimmed) {
        setSearchHistory((prev) => [trimmed, ...prev.filter((item) => item !== trimmed)].slice(0, 5));
      }
    } else if (activeApp === 'chat') {
      const trimmed = chatDraft.trim();
      if (trimmed) {
        const now = new Date();
        const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}`;
        setChatMessages((prev) => [
          ...prev,
          { id: `me-${Date.now()}`, sender: 'me', author: '我', text: trimmed, time: timeStr },
        ]);
        setChatDraft('');
      }
    } else {
      setNoteContent((prev) => prev + '\n');
    }
  }, [activeApp, appendCommittedText, browserQuery, chatDraft, keyboardConfig.soundEnabled, rawPinyin]);

  const handlePunctuation = useCallback(
    (symbol: string) => {
      if (keyboardConfig.soundEnabled) playSpatialKeySound('key');
      if (rawPinyin.length > 0 && queryResult.candidates.length > 0) {
        appendCommittedText(queryResult.candidates[0].word + symbol);
        onRecordWordUsage(queryResult.candidates[0].word);
        setRawPinyin('');
        setCandidatePage(0);
        return;
      }
      appendCommittedText(symbol);
    },
    [
      appendCommittedText,
      keyboardConfig.soundEnabled,
      onRecordWordUsage,
      queryResult.candidates,
      rawPinyin.length,
    ]
  );

  // Physical keyboard bridge so users can type seamlessly on desktop while seeing the Quest 3 glass keys light up
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;

      if (/^[a-zA-Z]$/.test(e.key)) {
        e.preventDefault();
        const lower = e.key.toLowerCase();
        setActivePhysicalKey(lower);
        handleLetterKey(lower);
        window.setTimeout(() => setActivePhysicalKey(null), 130);
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        setActivePhysicalKey('backspace');
        handleBackspace();
        window.setTimeout(() => setActivePhysicalKey(null), 130);
        return;
      }

      if (e.key === ' ') {
        e.preventDefault();
        setActivePhysicalKey('space');
        handleSpace();
        window.setTimeout(() => setActivePhysicalKey(null), 130);
        return;
      }

      if (e.key === 'Enter') {
        e.preventDefault();
        setActivePhysicalKey('enter');
        handleEnter();
        window.setTimeout(() => setActivePhysicalKey(null), 130);
        return;
      }

      if (e.key === 'Escape' && rawPinyin) {
        e.preventDefault();
        setRawPinyin('');
        setCandidatePage(0);
        return;
      }

      if (rawPinyin && /^[1-9]$/.test(e.key)) {
        const idx = Number(e.key) - 1;
        const pageStart = candidatePage * pinyinConfig.candidatesPerPage;
        const cand = queryResult.candidates[pageStart + idx];
        if (cand) {
          e.preventDefault();
          handleSelectCandidate(cand);
        }
        return;
      }

      if (rawPinyin && (e.key === '=' || e.key === '.')) {
        e.preventDefault();
        const maxPage = Math.max(
          0,
          Math.ceil(queryResult.candidates.length / pinyinConfig.candidatesPerPage) - 1
        );
        setCandidatePage((p) => Math.min(maxPage, p + 1));
        return;
      }

      if (rawPinyin && (e.key === '-' || e.key === ',')) {
        e.preventDefault();
        setCandidatePage((p) => Math.max(0, p - 1));
        return;
      }

      if (e.key === ',' || e.key === '.') {
        e.preventDefault();
        handlePunctuation(e.key === ',' ? (isChinese ? '，' : ',') : isChinese ? '。' : '.');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    candidatePage,
    handleBackspace,
    handleEnter,
    handleLetterKey,
    handlePunctuation,
    handleSelectCandidate,
    handleSpace,
    isChinese,
    pinyinConfig.candidatesPerPage,
    queryResult.candidates,
    rawPinyin,
  ]);

  const currentScene = SCENE_ASSETS[keyboardConfig.passthroughScene];

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
      {/* Main Quest 3 Passthrough Spatial Stage */}
      <div className="xl:col-span-9 flex flex-col gap-3">
        {/* Stage Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-[#131924] border border-white/8 rounded-xl px-4 py-2.5">
          {/* Simulated Quest 3 App Selector */}
          <div className="flex items-center gap-1 bg-[#0B0F17] p-1 rounded-lg border border-white/6">
            <button
              type="button"
              onClick={() => setActiveApp('browser')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeApp === 'browser'
                  ? 'bg-[#2E7CF6] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Quest 浏览器</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveApp('chat')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeApp === 'chat'
                  ? 'bg-[#2E7CF6] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Horizon 聊天</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveApp('notes')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                activeApp === 'notes'
                  ? 'bg-[#2E7CF6] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <StickyNote className="w-3.5 h-3.5" />
              <span>空间备忘录</span>
            </button>
          </div>

          {/* Quick Demo Injection */}
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="text-xs text-[#64748B] whitespace-nowrap mr-1">快速试打：</span>
            {QUICK_DEMOS.map((demo) => (
              <button
                key={demo.pinyin}
                type="button"
                onClick={() => {
                  setIsChinese(true);
                  setIsSymbolMode(false);
                  setRawPinyin(demo.pinyin);
                  setCandidatePage(0);
                }}
                className="px-2.5 py-1 rounded-md text-xs text-[#CBD5E1] bg-white/5 hover:bg-white/12 border border-white/8 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title={`填充拼音 ${demo.pinyin}（${demo.hint}）`}
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>

        {/* Spatial Passthrough Viewport */}
        <div
          className={`relative rounded-2xl overflow-hidden border border-white/10 min-h-[610px] flex flex-col justify-between p-5 sm:p-7 bg-gradient-to-br ${currentScene.fallbackClass}`}
        >
          {/* Generated Quest 3 Color Passthrough Room Background */}
          {currentScene.image && !imageError[keyboardConfig.passthroughScene] && (
            <img
              src={currentScene.image}
              alt={currentScene.label}
              referrerPolicy="no-referrer"
              onError={() =>
                setImageError((prev) => ({ ...prev, [keyboardConfig.passthroughScene]: true }))
              }
              className="absolute inset-0 w-full h-full object-cover scale-[1.01] select-none pointer-events-none"
            />
          )}

          {/* Measured contrast scrim so Horizon OS glass panels read crisply on bright rooms */}
          <div
            className="absolute inset-0 pointer-events-none"
            style={{
              background:
                keyboardConfig.passthroughScene === 'void'
                  ? 'radial-gradient(circle at 50% 25%, rgba(46,124,246,0.14), rgba(7,10,18,0.88) 70%)'
                  : 'linear-gradient(180deg, rgba(10,14,22,0.42) 0%, rgba(10,14,22,0.22) 45%, rgba(10,14,22,0.58) 100%)',
            }}
          />

          {/* Floating Horizon OS Target App Panel */}
          <div className="relative z-10 w-full max-w-[660px] mx-auto">
            <div className="rounded-2xl border border-white/18 bg-[#121822]/78 backdrop-blur-2xl shadow-[0_20px_50px_rgba(0,0,0,0.45)] overflow-hidden">
              {/* App Window Title Bar */}
              <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 text-xs text-white/75">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-white">
                    {activeApp === 'browser'
                      ? 'Meta Quest 浏览器'
                      : activeApp === 'chat'
                        ? 'Horizon 聊天 · 林远'
                        : '空间备忘录'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="text-white/50">{currentScene.label}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setRawPinyin('');
                    if (activeApp === 'browser') setBrowserQuery('');
                    else if (activeApp === 'chat') setChatDraft('');
                    else setNoteContent('');
                  }}
                  className="text-white/55 hover:text-white transition-colors cursor-pointer"
                >
                  清空内容
                </button>
              </div>

              {/* App Content Body */}
              <div className="p-4 min-h-[155px]">
                {activeApp === 'browser' && (
                  <div className="space-y-3">
                    <div className="flex items-center gap-2.5 rounded-xl bg-black/35 border border-[#2E7CF6]/55 px-3.5 py-2.5">
                      <Search className="w-4 h-4 text-[#60A5FA] shrink-0" />
                      <div className="flex-1 text-sm text-white min-h-[20px] break-all">
                        <span>{browserQuery}</span>
                        {rawPinyin && (
                          <span className="underline decoration-[#60A5FA] underline-offset-4 text-[#93C5FD] ml-0.5">
                            {queryResult.displayPinyin}
                          </span>
                        )}
                        <span className="inline-block w-[2px] h-4 bg-[#60A5FA] align-middle ml-0.5" />
                      </div>
                      <button
                        type="button"
                        onClick={handleEnter}
                        className="px-3 py-1 rounded-lg bg-[#2E7CF6] hover:bg-[#2563EB] text-xs font-medium text-white transition-colors shrink-0 cursor-pointer"
                      >
                        搜索
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      <div className="text-[11px] text-white/45">近期搜索记录</div>
                      <div className="flex flex-wrap gap-2">
                        {searchHistory.map((item) => (
                          <button
                            key={item}
                            type="button"
                            onClick={() => setBrowserQuery(item)}
                            className="text-xs text-white/80 hover:text-white bg-white/8 hover:bg-white/14 px-2.5 py-1 rounded-lg transition-colors cursor-pointer"
                          >
                            {item}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeApp === 'chat' && (
                  <div className="flex flex-col gap-3">
                    <div className="max-h-[104px] overflow-y-auto space-y-2 pr-1">
                      {chatMessages.map((msg) => (
                        <div
                          key={msg.id}
                          className={`flex flex-col ${
                            msg.sender === 'me' ? 'items-end' : 'items-start'
                          }`}
                        >
                          <div className="text-[11px] text-white/45 mb-0.5">
                            {msg.author} · <span className="tabular-nums">{msg.time}</span>
                          </div>
                          <div
                            className={`px-3 py-1.5 rounded-xl text-xs max-w-[82%] leading-relaxed ${
                              msg.sender === 'me'
                                ? 'bg-[#2E7CF6] text-white'
                                : 'bg-white/10 text-white/90'
                            }`}
                          >
                            {msg.text}
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-black/35 border border-[#2E7CF6]/55 px-3 py-2">
                      <div className="flex-1 text-sm text-white min-h-[20px] break-all">
                        {chatDraft || rawPinyin ? (
                          <>
                            <span>{chatDraft}</span>
                            {rawPinyin && (
                              <span className="underline decoration-[#60A5FA] underline-offset-4 text-[#93C5FD] ml-0.5">
                                {queryResult.displayPinyin}
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-white/40">用下方曲面键盘输入回复...</span>
                        )}
                        <span className="inline-block w-[2px] h-4 bg-[#60A5FA] align-middle ml-0.5" />
                      </div>
                      <button
                        type="button"
                        onClick={handleEnter}
                        className="p-1.5 rounded-lg bg-[#2E7CF6] hover:bg-[#2563EB] text-white transition-colors cursor-pointer"
                        aria-label="发送消息"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}

                {activeApp === 'notes' && (
                  <div className="space-y-2">
                    <div className="min-h-[112px] max-h-[120px] overflow-y-auto rounded-xl bg-black/30 border border-white/10 p-3 text-sm text-white/90 whitespace-pre-wrap leading-relaxed">
                      <span>{noteContent}</span>
                      {rawPinyin && (
                        <span className="underline decoration-[#60A5FA] underline-offset-4 text-[#93C5FD]">
                          {queryResult.displayPinyin}
                        </span>
                      )}
                      <span className="inline-block w-[2px] h-4 bg-[#60A5FA] align-middle ml-0.5" />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-white/50 tabular-nums">
                      <span>实时保存至当前会话</span>
                      <span>字数 {noteContent.length}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Floating Curved Horizon OS Keyboard */}
          <div className="relative z-10 mt-6">
            <CurvedVrKeyboard
              config={keyboardConfig}
              isChinese={isChinese}
              isShift={isShift}
              isSymbolMode={isSymbolMode}
              displayPinyin={queryResult.displayPinyin}
              rawPinyin={rawPinyin}
              candidates={queryResult.candidates}
              candidatesPerPage={pinyinConfig.candidatesPerPage}
              candidatePage={candidatePage}
              activePhysicalKey={activePhysicalKey}
              onLetterKey={handleLetterKey}
              onBackspace={handleBackspace}
              onSpace={handleSpace}
              onEnter={handleEnter}
              onToggleLanguage={() => {
                setRawPinyin('');
                setCandidatePage(0);
                setIsChinese((prev) => !prev);
              }}
              onToggleShift={() => setIsShift((prev) => !prev)}
              onToggleSymbol={() => {
                setRawPinyin('');
                setCandidatePage(0);
                setIsSymbolMode((prev) => !prev);
              }}
              onSelectCandidate={handleSelectCandidate}
              onClearBuffer={() => {
                setRawPinyin('');
                setCandidatePage(0);
              }}
              onPageChange={setCandidatePage}
              onPunctuation={handlePunctuation}
            />
          </div>
        </div>
      </div>

      {/* Right-side Spatial Ergonomics Inspector */}
      <aside className="xl:col-span-3 bg-[#131924] border border-white/8 rounded-2xl p-5 flex flex-col justify-between gap-5">
        <div className="space-y-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#60A5FA]" />
              <h2 className="text-sm font-semibold text-white">空间人体工学调校</h2>
            </div>
            <button
              type="button"
              onClick={onResetKeyboardConfig}
              className="flex items-center gap-1 text-xs text-[#94A3B8] hover:text-white transition-colors cursor-pointer"
              title="恢复推荐默认值"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>重置</span>
            </button>
          </div>

          {/* Interaction Mode Switcher */}
          <div className="space-y-2">
            <div className="text-xs text-[#94A3B8]">Quest 3 交互模式</div>
            <div className="grid grid-cols-2 gap-1.5 bg-[#0B0F17] p-1 rounded-xl border border-white/6">
              <button
                type="button"
                onClick={() => onUpdateKeyboardConfig({ interactionMode: 'raycast' })}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  keyboardConfig.interactionMode === 'raycast'
                    ? 'bg-[#2E7CF6] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>手柄射线</span>
              </button>
              <button
                type="button"
                onClick={() => onUpdateKeyboardConfig({ interactionMode: 'hand_poke' })}
                className={`flex items-center justify-center gap-1.5 py-2 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  keyboardConfig.interactionMode === 'hand_poke'
                    ? 'bg-[#2E7CF6] text-white'
                    : 'text-[#94A3B8] hover:text-white'
                }`}
              >
                <Hand className="w-3.5 h-3.5" />
                <span>手势戳击</span>
              </button>
            </div>
          </div>

          {/* Passthrough Environment Switcher */}
          <div className="space-y-2">
            <div className="text-xs text-[#94A3B8]">透视背景环境</div>
            <div className="grid grid-cols-3 gap-1.5 bg-[#0B0F17] p-1 rounded-xl border border-white/6">
              {(['study', 'living', 'void'] as PassthroughScene[]).map((scene) => (
                <button
                  key={scene}
                  type="button"
                  onClick={() => onUpdateKeyboardConfig({ passthroughScene: scene })}
                  className={`py-1.5 px-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                    keyboardConfig.passthroughScene === scene
                      ? 'bg-white/14 text-white'
                      : 'text-[#94A3B8] hover:text-white'
                  }`}
                >
                  {scene === 'study' ? '书房' : scene === 'living' ? '客厅' : '暗室'}
                </button>
              ))}
            </div>
          </div>

          {/* Sliders */}
          <div className="space-y-4 pt-1 border-t border-white/8">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">曲面弧度</span>
                <span className="font-mono text-[#60A5FA] tabular-nums">
                  {keyboardConfig.curvatureDeg}°
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={32}
                step={1}
                value={keyboardConfig.curvatureDeg}
                onChange={(e) =>
                  onUpdateKeyboardConfig({ curvatureDeg: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">磨砂玻璃不透明度</span>
                <span className="font-mono text-[#60A5FA] tabular-nums">
                  {Math.round(keyboardConfig.glassOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={48}
                max={90}
                step={2}
                value={Math.round(keyboardConfig.glassOpacity * 100)}
                onChange={(e) =>
                  onUpdateKeyboardConfig({ glassOpacity: Number(e.target.value) / 100 })
                }
                className="studio-slider w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">键帽高度（防误触）</span>
                <span className="font-mono text-[#60A5FA] tabular-nums">
                  {keyboardConfig.keyHeightPx}dp
                </span>
              </div>
              <input
                type="range"
                min={42}
                max={56}
                step={1}
                value={keyboardConfig.keyHeightPx}
                onChange={(e) =>
                  onUpdateKeyboardConfig({ keyHeightPx: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">悬浮面板缩放</span>
                <span className="font-mono text-[#60A5FA] tabular-nums">
                  {Math.round(keyboardConfig.scale * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={85}
                max={110}
                step={1}
                value={Math.round(keyboardConfig.scale * 100)}
                onChange={(e) =>
                  onUpdateKeyboardConfig({ scale: Number(e.target.value) / 100 })
                }
                className="studio-slider w-full"
              />
            </label>
          </div>

          {/* Sound & Ray Guides Toggles */}
          <div className="space-y-2.5 pt-3 border-t border-white/8">
            <button
              type="button"
              onClick={() =>
                onUpdateKeyboardConfig({ soundEnabled: !keyboardConfig.soundEnabled })
              }
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/8 hover:border-white/16 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 text-xs text-[#E2E8F0]">
                {keyboardConfig.soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-[#60A5FA]" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-[#64748B]" />
                )}
                <span>空间按键音效</span>
              </span>
              <span
                className={`text-xs font-medium ${
                  keyboardConfig.soundEnabled ? 'text-[#60A5FA]' : 'text-[#64748B]'
                }`}
              >
                {keyboardConfig.soundEnabled ? '已开启' : '已静音'}
              </span>
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateKeyboardConfig({ showRayGuides: !keyboardConfig.showRayGuides })
              }
              className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-[#0B0F17] border border-white/8 hover:border-white/16 transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2 text-xs text-[#E2E8F0]">
                <Sparkles className="w-3.5 h-3.5 text-[#60A5FA]" />
                <span>射线 / 指尖光环指示</span>
              </span>
              <span
                className={`text-xs font-medium ${
                  keyboardConfig.showRayGuides ? 'text-[#60A5FA]' : 'text-[#64748B]'
                }`}
              >
                {keyboardConfig.showRayGuides ? '显示' : '隐藏'}
              </span>
            </button>
          </div>
        </div>

        {/* Sync note */}
        <div className="pt-3 border-t border-white/8 text-[12px] text-[#94A3B8] leading-relaxed">
          以上曲率、玻璃不透明度与键帽高度会自动同步写入导出的 Android 工程默认常量中。
        </div>
      </aside>
    </div>
  );
};

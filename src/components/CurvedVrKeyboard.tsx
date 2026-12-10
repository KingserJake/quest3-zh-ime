import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CornerDownLeft,
  Delete,
  Globe,
  Space,
  X,
} from 'lucide-react';
import { CandidateItem, KeyboardConfig } from '../types/ime';

interface CurvedVrKeyboardProps {
  config: KeyboardConfig;
  isChinese: boolean;
  isShift: boolean;
  isSymbolMode: boolean;
  displayPinyin: string;
  rawPinyin: string;
  candidates: CandidateItem[];
  candidatesPerPage: number;
  candidatePage: number;
  activePhysicalKey: string | null;
  onLetterKey: (char: string) => void;
  onBackspace: () => void;
  onSpace: () => void;
  onEnter: () => void;
  onToggleLanguage: () => void;
  onToggleShift: () => void;
  onToggleSymbol: () => void;
  onSelectCandidate: (candidate: CandidateItem) => void;
  onClearBuffer: () => void;
  onPageChange: (nextPage: number) => void;
  onPunctuation: (symbol: string) => void;
}

interface KeyDef {
  id: string;
  label: string;
  subLabel?: string;
  action: 'char' | 'shift' | 'backspace' | 'symbol' | 'lang' | 'space' | 'enter' | 'punct';
  value?: string;
  span?: number; // flex grow weight
}

// Split each row cleanly into Left Wing, Center Panel, Right Wing for authentic 3D Quest 3 curvature
const LETTER_ROWS: Array<{ left: KeyDef[]; center: KeyDef[]; right: KeyDef[] }> = [
  {
    left: [
      { id: 'q', label: 'Q', action: 'char', value: 'q' },
      { id: 'w', label: 'W', action: 'char', value: 'w' },
      { id: 'e', label: 'E', action: 'char', value: 'e' },
    ],
    center: [
      { id: 'r', label: 'R', action: 'char', value: 'r' },
      { id: 't', label: 'T', action: 'char', value: 't' },
      { id: 'y', label: 'Y', action: 'char', value: 'y' },
      { id: 'u', label: 'U', action: 'char', value: 'u' },
    ],
    right: [
      { id: 'i', label: 'I', action: 'char', value: 'i' },
      { id: 'o', label: 'O', action: 'char', value: 'o' },
      { id: 'p', label: 'P', action: 'char', value: 'p' },
    ],
  },
  {
    left: [
      { id: 'a', label: 'A', action: 'char', value: 'a' },
      { id: 's', label: 'S', action: 'char', value: 's' },
      { id: 'd', label: 'D', action: 'char', value: 'd' },
    ],
    center: [
      { id: 'f', label: 'F', action: 'char', value: 'f' },
      { id: 'g', label: 'G', action: 'char', value: 'g' },
      { id: 'h', label: 'H', action: 'char', value: 'h' },
    ],
    right: [
      { id: 'j', label: 'J', action: 'char', value: 'j' },
      { id: 'k', label: 'K', action: 'char', value: 'k' },
      { id: 'l', label: 'L', action: 'char', value: 'l' },
    ],
  },
  {
    left: [
      { id: 'shift', label: 'Shift', action: 'shift', span: 1.45 },
      { id: 'z', label: 'Z', action: 'char', value: 'z' },
      { id: 'x', label: 'X', action: 'char', value: 'x' },
    ],
    center: [
      { id: 'c', label: 'C', action: 'char', value: 'c' },
      { id: 'v', label: 'V', action: 'char', value: 'v' },
      { id: 'b', label: 'B', action: 'char', value: 'b' },
      { id: 'n', label: 'N', action: 'char', value: 'n' },
    ],
    right: [
      { id: 'm', label: 'M', action: 'char', value: 'm' },
      { id: 'backspace', label: '退格', action: 'backspace', span: 1.55 },
    ],
  },
  {
    left: [
      { id: 'symbol', label: '符', action: 'symbol', span: 1.15 },
      { id: 'lang', label: '中/英', action: 'lang', span: 1.35 },
      { id: 'comma', label: '，', subLabel: ',', action: 'punct', value: 'comma', span: 0.9 },
    ],
    center: [{ id: 'space', label: '空格', action: 'space', span: 4.2 }],
    right: [
      { id: 'period', label: '。', subLabel: '.', action: 'punct', value: 'period', span: 0.9 },
      { id: 'enter', label: '发送 / 换行', action: 'enter', span: 1.7 },
    ],
  },
];

const SYMBOL_ROWS: Array<{ left: KeyDef[]; center: KeyDef[]; right: KeyDef[] }> = [
  {
    left: [
      { id: '1', label: '1', action: 'punct', value: '1' },
      { id: '2', label: '2', action: 'punct', value: '2' },
      { id: '3', label: '3', action: 'punct', value: '3' },
    ],
    center: [
      { id: '4', label: '4', action: 'punct', value: '4' },
      { id: '5', label: '5', action: 'punct', value: '5' },
      { id: '6', label: '6', action: 'punct', value: '6' },
      { id: '7', label: '7', action: 'punct', value: '7' },
    ],
    right: [
      { id: '8', label: '8', action: 'punct', value: '8' },
      { id: '9', label: '9', action: 'punct', value: '9' },
      { id: '0', label: '0', action: 'punct', value: '0' },
    ],
  },
  {
    left: [
      { id: 'cn_comma', label: '，', action: 'punct', value: '，' },
      { id: 'cn_period', label: '。', action: 'punct', value: '。' },
      { id: 'cn_q', label: '？', action: 'punct', value: '？' },
    ],
    center: [
      { id: 'cn_bang', label: '！', action: 'punct', value: '！' },
      { id: 'cn_dun', label: '、', action: 'punct', value: '、' },
      { id: 'cn_colon', label: '：', action: 'punct', value: '：' },
      { id: 'cn_semi', label: '；', action: 'punct', value: '；' },
    ],
    right: [
      { id: 'cn_lq', label: '“', action: 'punct', value: '“' },
      { id: 'cn_rq', label: '”', action: 'punct', value: '”' },
      { id: 'cn_ell', label: '…', action: 'punct', value: '…' },
    ],
  },
  {
    left: [
      { id: 'cn_lp', label: '（', action: 'punct', value: '（' },
      { id: 'cn_rp', label: '）', action: 'punct', value: '）' },
      { id: 'cn_lb', label: '【', action: 'punct', value: '【' },
    ],
    center: [
      { id: 'cn_rb', label: '】', action: 'punct', value: '】' },
      { id: 'cn_la', label: '《', action: 'punct', value: '《' },
      { id: 'cn_ra', label: '》', action: 'punct', value: '》' },
      { id: 'slash', label: '/', action: 'punct', value: '/' },
    ],
    right: [
      { id: 'at', label: '@', action: 'punct', value: '@' },
      { id: 'backspace', label: '退格', action: 'backspace', span: 1.55 },
    ],
  },
  {
    left: [
      { id: 'symbol', label: '返回', action: 'symbol', span: 1.3 },
      { id: 'lang', label: '中/英', action: 'lang', span: 1.2 },
    ],
    center: [{ id: 'space', label: '空格', action: 'space', span: 4.2 }],
    right: [
      { id: 'dash', label: '—', action: 'punct', value: '—', span: 0.9 },
      { id: 'enter', label: '发送 / 换行', action: 'enter', span: 1.7 },
    ],
  },
];

export const CurvedVrKeyboard: React.FC<CurvedVrKeyboardProps> = ({
  config,
  isChinese,
  isShift,
  isSymbolMode,
  displayPinyin,
  rawPinyin,
  candidates,
  candidatesPerPage,
  candidatePage,
  activePhysicalKey,
  onLetterKey,
  onBackspace,
  onSpace,
  onEnter,
  onToggleLanguage,
  onToggleShift,
  onToggleSymbol,
  onSelectCandidate,
  onClearBuffer,
  onPageChange,
  onPunctuation,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pointerPos, setPointerPos] = useState<{ x: number; y: number; inside: boolean }>({
    x: 0,
    y: 0,
    inside: false,
  });
  const [pressedKeyId, setPressedKeyId] = useState<string | null>(null);
  const [hoveredKeyId, setHoveredKeyId] = useState<string | null>(null);

  const totalPages = Math.max(1, Math.ceil(candidates.length / candidatesPerPage));
  const safePage = Math.min(candidatePage, totalPages - 1);
  const visibleCandidates = candidates.slice(
    safePage * candidatesPerPage,
    (safePage + 1) * candidatesPerPage
  );

  const triggerPressVisual = useCallback((id: string) => {
    setPressedKeyId(id);
    window.setTimeout(() => {
      setPressedKeyId((curr) => (curr === id ? null : curr));
    }, 130);
  }, []);

  const handleKeyPress = useCallback(
    (key: KeyDef) => {
      triggerPressVisual(key.id);
      switch (key.action) {
        case 'char':
          if (key.value) onLetterKey(key.value);
          break;
        case 'backspace':
          onBackspace();
          break;
        case 'space':
          onSpace();
          break;
        case 'enter':
          onEnter();
          break;
        case 'lang':
          onToggleLanguage();
          break;
        case 'shift':
          onToggleShift();
          break;
        case 'symbol':
          onToggleSymbol();
          break;
        case 'punct':
          if (key.value === 'comma') {
            onPunctuation(isChinese ? '，' : ',');
          } else if (key.value === 'period') {
            onPunctuation(isChinese ? '。' : '.');
          } else if (key.value) {
            onPunctuation(key.value);
          }
          break;
      }
    },
    [
      isChinese,
      onBackspace,
      onEnter,
      onLetterKey,
      onPunctuation,
      onSpace,
      onToggleLanguage,
      onToggleShift,
      onToggleSymbol,
      triggerPressVisual,
    ]
  );

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPointerPos({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
      inside: true,
    });
  };

  const handleMouseLeave = () => {
    setPointerPos((p) => ({ ...p, inside: false }));
    setHoveredKeyId(null);
  };

  useEffect(() => {
    if (!activePhysicalKey) return;
    triggerPressVisual(activePhysicalKey);
  }, [activePhysicalKey, triggerPressVisual]);

  const rows = isSymbolMode ? SYMBOL_ROWS : LETTER_ROWS;
  const angle = config.curvatureDeg;
  const wingZOffset = Math.round(angle * 0.85);
  const glassBg = `rgba(18, 24, 34, ${config.glassOpacity.toFixed(2)})`;
  const keyBg = `rgba(255, 255, 255, ${(0.08 + (1 - config.glassOpacity) * 0.08).toFixed(2)})`;

  const renderKeyButton = (key: KeyDef) => {
    const isPressed = pressedKeyId === key.id || activePhysicalKey === key.id;
    const isHovered = hoveredKeyId === key.id;
    const isPrimaryAction = key.action === 'enter';
    const isModifier =
      key.action === 'shift' ||
      key.action === 'backspace' ||
      key.action === 'symbol' ||
      key.action === 'lang';
    const isShiftActive = key.action === 'shift' && isShift;

    let displayLabel = key.label;
    if (key.action === 'char' && key.value) {
      displayLabel = isChinese ? key.value.toUpperCase() : isShift ? key.value.toUpperCase() : key.value;
    } else if (key.action === 'lang') {
      displayLabel = isChinese ? '中文' : 'EN';
    } else if (key.value === 'comma') {
      displayLabel = isChinese ? '，' : ',';
    } else if (key.value === 'period') {
      displayLabel = isChinese ? '。' : '.';
    } else if (key.action === 'space') {
      displayLabel = isChinese ? (rawPinyin ? '选第1项' : '全拼空格') : 'Space';
    }

    const baseBg = isPrimaryAction
      ? 'rgba(46, 124, 246, 0.88)'
      : isShiftActive
        ? 'rgba(46, 124, 246, 0.42)'
        : isModifier
          ? 'rgba(255, 255, 255, 0.06)'
          : keyBg;

    const hoverTransform =
      config.interactionMode === 'hand_poke'
        ? isPressed
          ? 'translateY(3px) scale(0.95)'
          : isHovered
            ? 'translateY(-1px) scale(1.02)'
            : 'translateY(0) scale(1)'
        : isPressed
          ? 'scale(0.96)'
          : isHovered
            ? 'translateY(-2px) scale(1.03)'
            : 'translateY(0) scale(1)';

    return (
      <button
        key={key.id}
        type="button"
        onMouseEnter={() => setHoveredKeyId(key.id)}
        onMouseLeave={() => setHoveredKeyId((curr) => (curr === key.id ? null : curr))}
        onClick={() => handleKeyPress(key)}
        style={{
          flex: `${key.span ?? 1} 1 0%`,
          height: `${config.keyHeightPx}px`,
          backgroundColor: isPressed
            ? isPrimaryAction
              ? 'rgba(37, 99, 235, 1)'
              : 'rgba(46, 124, 246, 0.52)'
            : isHovered && !isPrimaryAction
              ? 'rgba(255, 255, 255, 0.18)'
              : baseBg,
          transform: hoverTransform,
        }}
        className={`relative flex items-center justify-center rounded-xl border text-sm font-medium select-none transition-all duration-100 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2E7CF6] ${
          isPrimaryAction
            ? 'border-[#60A5FA]/50 text-white shadow-[0_2px_12px_rgba(46,124,246,0.32)]'
            : isHovered || isPressed
              ? 'border-[#60A5FA]/60 text-white'
              : 'border-white/12 text-[#F1F5F9]'
        }`}
      >
        {key.action === 'backspace' ? (
          <Delete className="w-4 h-4" />
        ) : key.action === 'enter' ? (
          <span className="flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap">
            <CornerDownLeft className="w-3.5 h-3.5" />
            <span>{displayLabel}</span>
          </span>
        ) : key.action === 'lang' ? (
          <span className="flex items-center gap-1 text-xs font-semibold whitespace-nowrap">
            <Globe className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span>{displayLabel}</span>
          </span>
        ) : key.action === 'symbol' ? (
          <span className="flex items-center gap-1 text-xs font-medium whitespace-nowrap">
            {isSymbolMode ? <ArrowLeft className="w-3.5 h-3.5" /> : null}
            <span>{displayLabel}</span>
          </span>
        ) : key.action === 'space' ? (
          <span className="flex items-center gap-1.5 text-xs text-white/80 whitespace-nowrap">
            <Space className="w-3.5 h-3.5" />
            <span>{displayLabel}</span>
          </span>
        ) : (
          <span className="text-[15px] font-semibold tracking-wide">{displayLabel}</span>
        )}
      </button>
    );
  };

  // Determine which controller origin shoots the raycast beam (left vs right hand)
  const containerWidth = containerRef.current?.clientWidth ?? 780;
  const containerHeight = containerRef.current?.clientHeight ?? 320;
  const isRightHand = pointerPos.x >= containerWidth * 0.5;
  const rayOriginX = isRightHand ? containerWidth * 0.86 : containerWidth * 0.14;
  const rayOriginY = containerHeight + 36;

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full flex flex-col items-center justify-end select-none"
      style={{
        perspective: '1150px',
        cursor: config.interactionMode === 'hand_poke' ? 'crosshair' : 'default',
      }}
    >
      {/* Scaled curved keyboard wrapper */}
      <div
        className="w-full max-w-[780px] transition-transform duration-150"
        style={{
          transform: `scale(${config.scale}) rotateX(6deg)`,
          transformStyle: 'preserve-3d',
        }}
      >
        {/* Floating Candidate & Composition Bar */}
        <div
          style={{ backgroundColor: glassBg }}
          className="mb-2.5 rounded-2xl border border-white/15 backdrop-blur-2xl px-4 py-2.5 shadow-[0_12px_36px_rgba(0,0,0,0.42)]"
        >
          <div className="flex items-center justify-between gap-3 min-h-[36px]">
            {rawPinyin ? (
              <div className="flex items-center gap-3 flex-1 min-w-0">
                {/* Segmented Pinyin composition readout */}
                <div className="flex items-center gap-1.5 pr-3 border-r border-white/12 shrink-0">
                  <span className="font-mono text-sm font-semibold text-[#60A5FA] tracking-wide">
                    {displayPinyin}
                  </span>
                  <button
                    type="button"
                    onClick={onClearBuffer}
                    title="清空当前拼音"
                    className="p-0.5 rounded-md text-white/50 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Candidates list */}
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-1 min-w-0">
                  {visibleCandidates.length > 0 ? (
                    visibleCandidates.map((cand, index) => (
                      <button
                        key={`${cand.word}-${index}`}
                        type="button"
                        onClick={() => onSelectCandidate(cand)}
                        className={`flex items-baseline gap-1 px-2.5 py-1 rounded-lg text-sm whitespace-nowrap shrink-0 transition-all duration-100 cursor-pointer ${
                          index === 0 && safePage === 0
                            ? 'bg-[#2E7CF6] text-white font-semibold shadow-[0_2px_10px_rgba(46,124,246,0.35)]'
                            : 'text-[#F1F5F9] hover:bg-white/14'
                        }`}
                      >
                        <span
                          className={`font-mono text-[11px] tabular-nums ${
                            index === 0 && safePage === 0 ? 'text-white/80' : 'text-white/45'
                          }`}
                        >
                          {index + 1}
                        </span>
                        <span>{cand.word}</span>
                      </button>
                    ))
                  ) : (
                    <span className="text-xs text-white/55">
                      暂无匹配词条，按回车直接上屏字母
                    </span>
                  )}
                </div>

                {/* Candidate pagination */}
                {totalPages > 1 && (
                  <div className="flex items-center gap-1 shrink-0 pl-2 border-l border-white/12">
                    <button
                      type="button"
                      disabled={safePage === 0}
                      onClick={() => onPageChange(Math.max(0, safePage - 1))}
                      className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      aria-label="上一页候选词"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <span className="font-mono text-[11px] text-white/55 tabular-nums px-0.5">
                      {safePage + 1}/{totalPages}
                    </span>
                    <button
                      type="button"
                      disabled={safePage >= totalPages - 1}
                      onClick={() => onPageChange(Math.min(totalPages - 1, safePage + 1))}
                      className="p-1 rounded-lg text-white/70 hover:text-white hover:bg-white/10 disabled:opacity-30 cursor-pointer"
                      aria-label="下一页候选词"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between w-full text-xs text-white/60">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-white/85">
                    {isChinese ? '全拼输入就绪' : 'English Mode'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {config.interactionMode === 'raycast'
                      ? '手柄双射线模式'
                      : '裸手近距戳击模式'}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="hidden sm:inline">支持鼠标点击或直接敲击实体键盘试打</span>
                </div>
                <span className="font-mono text-[11px] text-white/45 tabular-nums whitespace-nowrap">
                  曲率 {config.curvatureDeg}°
                </span>
              </div>
            )}
          </div>
        </div>

        {/* 3-Wing Curved Frosted Glass Keyboard Deck */}
        <div
          className="grid grid-cols-12 gap-1.5 items-stretch"
          style={{ transformStyle: 'preserve-3d' }}
        >
          {/* Left Curved Wing */}
          <div
            style={{
              backgroundColor: glassBg,
              transform: `rotateY(${angle}deg) translateZ(${wingZOffset}px)`,
              transformOrigin: 'right center',
            }}
            className="col-span-4 rounded-2xl border border-white/15 backdrop-blur-2xl p-2.5 flex flex-col gap-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.45)] transition-transform duration-150"
          >
            {rows.map((row, rIdx) => (
              <div key={`left-${rIdx}`} className="flex items-center gap-1.5">
                {row.left.map(renderKeyButton)}
              </div>
            ))}
          </div>

          {/* Center Core Deck */}
          <div
            style={{
              backgroundColor: glassBg,
            }}
            className="col-span-4 rounded-2xl border border-white/15 backdrop-blur-2xl p-2.5 flex flex-col gap-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.45)]"
          >
            {rows.map((row, rIdx) => (
              <div key={`center-${rIdx}`} className="flex items-center gap-1.5">
                {row.center.map(renderKeyButton)}
              </div>
            ))}
          </div>

          {/* Right Curved Wing */}
          <div
            style={{
              backgroundColor: glassBg,
              transform: `rotateY(${-angle}deg) translateZ(${wingZOffset}px)`,
              transformOrigin: 'left center',
            }}
            className="col-span-4 rounded-2xl border border-white/15 backdrop-blur-2xl p-2.5 flex flex-col gap-1.5 shadow-[0_18px_40px_rgba(0,0,0,0.45)] transition-transform duration-150"
          >
            {rows.map((row, rIdx) => (
              <div key={`right-${rIdx}`} className="flex items-center gap-1.5">
                {row.right.map(renderKeyButton)}
              </div>
            ))}
          </div>
        </div>

        {/* Horizon OS Spatial Drag Handle Bar */}
        <div className="mt-2.5 flex justify-center">
          <div className="w-24 h-1.5 rounded-full bg-white/30 backdrop-blur-md" />
        </div>
      </div>

      {/* Spatial Interaction Overlay: Controller Raycast Beam OR Hand Poke Proximity Ring */}
      {config.showRayGuides && pointerPos.inside && (
        <svg
          className="pointer-events-none absolute inset-0 w-full h-full overflow-visible z-20"
          aria-hidden="true"
        >
          {config.interactionMode === 'raycast' ? (
            <>
              <defs>
                <linearGradient id="questRayGrad" x1="0%" y1="100%" x2="0%" y2="0%">
                  <stop offset="0%" stopColor="#60A5FA" stopOpacity="0.06" />
                  <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.82" />
                </linearGradient>
              </defs>
              <line
                x1={rayOriginX}
                y1={rayOriginY}
                x2={pointerPos.x}
                y2={pointerPos.y}
                stroke="url(#questRayGrad)"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <circle
                cx={pointerPos.x}
                cy={pointerPos.y}
                r={pressedKeyId ? 6 : 4.5}
                fill="#FFFFFF"
                stroke="#2E7CF6"
                strokeWidth="2.5"
              />
            </>
          ) : (
            <>
              <circle
                cx={pointerPos.x}
                cy={pointerPos.y}
                r={pressedKeyId ? 10 : 18}
                fill="rgba(46, 124, 246, 0.14)"
                stroke="rgba(147, 197, 253, 0.78)"
                strokeWidth="1.5"
                className="transition-all duration-100"
              />
              <circle cx={pointerPos.x} cy={pointerPos.y} r="3" fill="#FFFFFF" />
            </>
          )}
        </svg>
      )}
    </div>
  );
};

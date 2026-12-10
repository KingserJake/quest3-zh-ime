import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { PHRASE_DICT, SINGLE_CHAR_DICT } from '../engine/pinyinDictionary';
import { queryPinyin } from '../engine/pinyinEngine';
import { CustomDictEntry, FuzzyRules, PinyinConfig } from '../types/ime';

interface EngineTuningViewProps {
  pinyinConfig: PinyinConfig;
  customDict: CustomDictEntry[];
  userFreqMap: Record<string, number>;
  onUpdatePinyinConfig: (patch: Partial<PinyinConfig>) => void;
  onToggleFuzzyRule: (key: keyof FuzzyRules) => void;
  onAddCustomEntry: (entry: Omit<CustomDictEntry, 'id'>) => void;
  onDeleteCustomEntry: (id: string) => void;
  onResetLearnedFreq: () => void;
}

const FUZZY_RULE_ITEMS: Array<{
  key: keyof FuzzyRules;
  label: string;
  example: string;
}> = [
  { key: 'z_zh', label: 'z ↔ zh', example: 'zong → 中 / 总' },
  { key: 'c_ch', label: 'c ↔ ch', example: 'cang → 常 / 藏' },
  { key: 's_sh', label: 's ↔ sh', example: 'surufa → 输入法' },
  { key: 'n_l', label: 'n ↔ l', example: 'lihao → 你好' },
  { key: 'f_h', label: 'f ↔ h', example: 'fuan → 换 / 返' },
  { key: 'an_ang', label: 'an ↔ ang', example: 'fan → 方 / 反' },
  { key: 'en_eng', label: 'en ↔ eng', example: 'zen → 正 / 怎' },
  { key: 'in_ing', label: 'in ↔ ing', example: 'xin → 行 / 新' },
];

export const EngineTuningView: React.FC<EngineTuningViewProps> = ({
  pinyinConfig,
  customDict,
  userFreqMap,
  onUpdatePinyinConfig,
  onToggleFuzzyRule,
  onAddCustomEntry,
  onDeleteCustomEntry,
  onResetLearnedFreq,
}) => {
  const [testInput, setTestInput] = useState('zhongwenshurufa');
  const [newPinyin, setNewPinyin] = useState('');
  const [newWord, setNewWord] = useState('');
  const [newWeight, setNewWeight] = useState(980);
  const [dictSearch, setDictSearch] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  const testResult = useMemo(
    () => queryPinyin(testInput, pinyinConfig, customDict, userFreqMap),
    [testInput, pinyinConfig, customDict, userFreqMap]
  );

  const filteredCustomDict = useMemo(() => {
    const q = dictSearch.trim().toLowerCase();
    if (!q) return customDict;
    return customDict.filter(
      (entry) =>
        entry.pinyin.toLowerCase().includes(q) || entry.word.toLowerCase().includes(q)
    );
  }, [customDict, dictSearch]);

  const learnedCount = Object.keys(userFreqMap).length;
  const totalSingleChars = useMemo(
    () => Object.values(SINGLE_CHAR_DICT).reduce((acc, s) => acc + s.length, 0),
    []
  );

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedPinyin = newPinyin.trim().toLowerCase().replace(/[^a-z\s']/g, '');
    const cleanedWord = newWord.trim();
    if (!cleanedPinyin) {
      setFormError('请输入有效的全拼编码（例如：kuaishou 或 tou xian）');
      return;
    }
    if (!cleanedWord) {
      setFormError('请输入对应的中文词条');
      return;
    }
    setFormError(null);
    onAddCustomEntry({
      pinyin: cleanedPinyin.replace(/'/g, ' '),
      word: cleanedWord,
      weight: newWeight,
    });
    setNewPinyin('');
    setNewWord('');
  };

  return (
    <div className="space-y-6">
      {/* Top Engine Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-[#131924] border border-white/8 rounded-xl p-4">
          <div className="text-xs text-[#94A3B8]">内置单字覆盖</div>
          <div className="mt-1.5 text-2xl font-semibold text-white font-mono tabular-nums">
            {totalSingleChars.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">覆盖全部标准汉语拼音音节</div>
        </div>
        <div className="bg-[#131924] border border-white/8 rounded-xl p-4">
          <div className="text-xs text-[#94A3B8]">内置高频词组</div>
          <div className="mt-1.5 text-2xl font-semibold text-white font-mono tabular-nums">
            {PHRASE_DICT.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">含日常对话与 Quest 3 空间词条</div>
        </div>
        <div className="bg-[#131924] border border-white/8 rounded-xl p-4">
          <div className="text-xs text-[#94A3B8]">用户自定义词条</div>
          <div className="mt-1.5 text-2xl font-semibold text-[#60A5FA] font-mono tabular-nums">
            {customDict.length}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">随 APK 词库资产同步打包</div>
        </div>
        <div className="bg-[#131924] border border-white/8 rounded-xl p-4">
          <div className="text-xs text-[#94A3B8]">本地词频记忆</div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-semibold text-white font-mono tabular-nums">
              {learnedCount}
            </span>
            {learnedCount > 0 && (
              <button
                type="button"
                onClick={onResetLearnedFreq}
                className="text-xs text-[#94A3B8] hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>清除记录</span>
              </button>
            )}
          </div>
          <div className="mt-1 text-xs text-[#64748B]">高频选词自动提升排序权重</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Fuzzy Rules & Core Engine Settings + Live Segmentation Tester */}
        <div className="lg:col-span-6 space-y-5">
          {/* Core Switches */}
          <section className="bg-[#131924] border border-white/8 rounded-2xl p-5 space-y-5">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-[#60A5FA]" />
              <h2 className="text-base font-semibold text-white">全拼切分与模糊音规则</h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() =>
                  onUpdatePinyinConfig({ enableInitials: !pinyinConfig.enableInitials })
                }
                className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  pinyinConfig.enableInitials
                    ? 'bg-[#2E7CF6]/12 border-[#2E7CF6]/45'
                    : 'bg-[#0B0F17] border-white/8 hover:border-white/16'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-white">声母简拼匹配</span>
                  <span
                    className={`text-xs font-medium ${
                      pinyinConfig.enableInitials ? 'text-[#60A5FA]' : 'text-[#64748B]'
                    }`}
                  >
                    {pinyinConfig.enableInitials ? '开启' : '关闭'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  支持仅输入首字母（如 zg → 中国、zwsrf → 中文输入法）
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  onUpdatePinyinConfig({
                    enableFreqLearning: !pinyinConfig.enableFreqLearning,
                  })
                }
                className={`text-left p-3.5 rounded-xl border transition-colors cursor-pointer ${
                  pinyinConfig.enableFreqLearning
                    ? 'bg-[#2E7CF6]/12 border-[#2E7CF6]/45'
                    : 'bg-[#0B0F17] border-white/8 hover:border-white/16'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-white">动态词频记忆</span>
                  <span
                    className={`text-xs font-medium ${
                      pinyinConfig.enableFreqLearning ? 'text-[#60A5FA]' : 'text-[#64748B]'
                    }`}
                  >
                    {pinyinConfig.enableFreqLearning ? '开启' : '关闭'}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  记录常用词条并自动将高频词排至候选栏首位
                </p>
              </button>
            </div>

            {/* Candidates per page */}
            <label className="block space-y-2 pt-2 border-t border-white/8">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#CBD5E1]">每页候选词数量（适配 VR 横向视野）</span>
                <span className="font-mono text-[#60A5FA] tabular-nums">
                  {pinyinConfig.candidatesPerPage} 个 / 页
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={9}
                step={1}
                value={pinyinConfig.candidatesPerPage}
                onChange={(e) =>
                  onUpdatePinyinConfig({ candidatesPerPage: Number(e.target.value) })
                }
                className="studio-slider w-full"
              />
            </label>

            {/* 8 Fuzzy Rules Grid */}
            <div className="space-y-2.5 pt-2 border-t border-white/8">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[#CBD5E1]">模糊音开关矩阵</span>
                <span className="text-xs text-[#64748B]">
                  已启用 {Object.values(pinyinConfig.fuzzy).filter(Boolean).length} / 8 项
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {FUZZY_RULE_ITEMS.map((item) => {
                  const enabled = pinyinConfig.fuzzy[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => onToggleFuzzyRule(item.key)}
                      className={`p-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                        enabled
                          ? 'bg-[#2E7CF6]/15 border-[#2E7CF6]/50 text-white'
                          : 'bg-[#0B0F17] border-white/8 text-[#94A3B8] hover:border-white/18'
                      }`}
                    >
                      <div className="font-mono text-xs font-semibold">{item.label}</div>
                      <div className="mt-0.5 text-[11px] text-[#94A3B8] truncate">
                        {item.example}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Live Segmentation Diagnostic Tester */}
          <section className="bg-[#131924] border border-white/8 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-white">实时全拼切分与候选测试台</h3>
              <span className="text-xs text-[#64748B]">支持验证模糊音与简拼效果</span>
            </div>

            <input
              type="text"
              value={testInput}
              onChange={(e) => setTestInput(e.target.value)}
              placeholder="输入拼音串测试，例如 surufa、zwsrf、zhongwen..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B0F17] border border-white/12 text-sm font-mono text-white placeholder-[#64748B] focus:outline-none focus:border-[#2E7CF6]"
            />

            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>音节切分结果</span>
                <span className="font-mono text-[#60A5FA]">
                  {testResult.displayPinyin || '（空）'}
                </span>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                {testResult.candidates.slice(0, 12).map((cand, idx) => (
                  <div
                    key={`${cand.word}-${idx}`}
                    className={`px-2.5 py-1.5 rounded-lg border text-xs flex items-center gap-1.5 ${
                      idx === 0
                        ? 'bg-[#2E7CF6]/18 border-[#2E7CF6]/50 text-white'
                        : 'bg-[#0B0F17] border-white/8 text-[#E2E8F0]'
                    }`}
                  >
                    <span className="font-mono text-[11px] text-[#64748B] tabular-nums">
                      {idx + 1}
                    </span>
                    <span className="font-medium">{cand.word}</span>
                    <span className="text-[11px] text-[#64748B]">
                      {cand.source === 'custom'
                        ? '自定义'
                        : cand.source === 'initial'
                          ? '简拼'
                          : cand.source === 'sentence'
                            ? '整句'
                            : cand.source === 'phrase'
                              ? '词组'
                              : '单字'}
                    </span>
                  </div>
                ))}
                {testResult.candidates.length === 0 && (
                  <p className="text-xs text-[#64748B]">请输入小写英文字母测试切分与候选排序。</p>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Right: Custom Vocabulary Manager */}
        <section className="lg:col-span-6 bg-[#131924] border border-white/8 rounded-2xl p-5 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[#60A5FA]" />
              <h2 className="text-base font-semibold text-white">个人自定义词库（同步打包至 APK）</h2>
            </div>
            <span className="text-xs font-mono text-[#94A3B8] tabular-nums">
              {customDict.length} 条
            </span>
          </div>

          {/* Add new custom word form */}
          <form onSubmit={handleAddSubmit} className="space-y-3 bg-[#0B0F17] p-4 rounded-xl border border-white/8">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-5">
                <label className="block text-[11px] text-[#94A3B8] mb-1">拼音编码（空格隔开音节）</label>
                <input
                  type="text"
                  value={newPinyin}
                  onChange={(e) => setNewPinyin(e.target.value)}
                  placeholder="例如：kong jian ping"
                  className="w-full px-3 py-2 rounded-lg bg-[#131924] border border-white/10 text-xs font-mono text-white placeholder-[#64748B] focus:outline-none focus:border-[#2E7CF6]"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] text-[#94A3B8] mb-1">对应中文词条</label>
                <input
                  type="text"
                  value={newWord}
                  onChange={(e) => setNewWord(e.target.value)}
                  placeholder="例如：空间屏"
                  className="w-full px-3 py-2 rounded-lg bg-[#131924] border border-white/10 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#2E7CF6]"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="block text-[11px] text-[#94A3B8] mb-1">权重</label>
                <input
                  type="number"
                  min={100}
                  max={2000}
                  value={newWeight}
                  onChange={(e) => setNewWeight(Number(e.target.value) || 950)}
                  className="w-full px-3 py-2 rounded-lg bg-[#131924] border border-white/10 text-xs font-mono tabular-nums text-white focus:outline-none focus:border-[#2E7CF6]"
                />
              </div>
            </div>

            {formError && <div className="text-xs text-[#F59E0B]">{formError}</div>}

            <div className="flex justify-end">
              <button
                type="submit"
                className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#2E7CF6] hover:bg-[#2563EB] text-xs font-medium text-white transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>添加至自定义词库</span>
              </button>
            </div>
          </form>

          {/* Search & List */}
          <div className="space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={dictSearch}
                onChange={(e) => setDictSearch(e.target.value)}
                placeholder="筛选拼音或词条..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#0B0F17] border border-white/8 text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#2E7CF6]"
              />
            </div>

            <div className="border border-white/8 rounded-xl overflow-hidden">
              <div className="grid grid-cols-12 px-4 py-2 bg-[#0B0F17] text-[11px] font-medium text-[#64748B] border-b border-white/8">
                <div className="col-span-4">中文词条</div>
                <div className="col-span-5">全拼编码</div>
                <div className="col-span-2 text-right">权重</div>
                <div className="col-span-1 text-right">操作</div>
              </div>

              <div className="divide-y divide-white/6 max-h-[340px] overflow-y-auto">
                {filteredCustomDict.length > 0 ? (
                  filteredCustomDict.map((entry) => (
                    <div
                      key={entry.id}
                      className="grid grid-cols-12 items-center px-4 py-2.5 text-xs hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="col-span-4 font-medium text-white truncate pr-2">
                        {entry.word}
                      </div>
                      <div className="col-span-5 font-mono text-[#94A3B8] truncate pr-2">
                        {entry.pinyin}
                      </div>
                      <div className="col-span-2 text-right font-mono text-[#64748B] tabular-nums">
                        {entry.weight}
                      </div>
                      <div className="col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => onDeleteCustomEntry(entry.id)}
                          aria-label={`删除 ${entry.word}`}
                          className="p-1 rounded-md text-[#64748B] hover:text-[#EF4444] hover:bg-white/5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="px-4 py-8 text-center text-xs text-[#64748B]">
                    {customDict.length === 0
                      ? '暂无自定义词条，可在上方添加常用游戏名、昵称或专业术语。'
                      : '未找到匹配的词条。'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};

export type WorkspaceTab = 'simulator' | 'engine' | 'export' | 'adb';

export type InteractionMode = 'raycast' | 'hand_poke';

export type PassthroughScene = 'study' | 'living' | 'void';

export type VrAppId = 'browser' | 'chat' | 'notes';

export interface FuzzyRules {
  z_zh: boolean;
  c_ch: boolean;
  s_sh: boolean;
  n_l: boolean;
  f_h: boolean;
  an_ang: boolean;
  en_eng: boolean;
  in_ing: boolean;
}

export interface KeyboardConfig {
  curvatureDeg: number; // 0 to 32 degrees
  scale: number; // 0.85 to 1.15
  glassOpacity: number; // 0.48 to 0.90
  keyHeightPx: number; // 42 to 56
  soundEnabled: boolean;
  interactionMode: InteractionMode;
  passthroughScene: PassthroughScene;
  showRayGuides: boolean;
}

export interface PinyinConfig {
  fuzzy: FuzzyRules;
  enableInitials: boolean; // 简拼
  enableFreqLearning: boolean; // 词频记忆
  candidatesPerPage: number; // 5 to 9
}

export interface AndroidProjectConfig {
  appName: string;
  packageName: string;
  serviceClassName: string;
  versionName: string;
  versionCode: number;
  minSdk: number;
  targetSdk: number;
  includeGithubActions: boolean;
  githubRepoUrl: string;
}

export interface CustomDictEntry {
  id: string;
  pinyin: string; // space-separated or raw lowercase letters
  word: string;
  weight: number;
}

export interface CandidateItem {
  word: string;
  pinyin: string;
  matchedLength: number; // how many chars of raw pinyin buffer this consumes
  source: 'custom' | 'phrase' | 'sentence' | 'char' | 'initial';
  score: number;
}

export interface PinyinQueryResult {
  rawInput: string;
  segmented: string[];
  displayPinyin: string;
  candidates: CandidateItem[];
}

export interface GeneratedProjectFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'yaml' | 'markdown' | 'tsv' | 'properties' | 'shell';
  category: 'kotlin' | 'resources' | 'build' | 'ci';
  description: string;
  content: string;
}

export interface ChatMessage {
  id: string;
  sender: 'peer' | 'me';
  author: string;
  text: string;
  time: string;
}

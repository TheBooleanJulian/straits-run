// Types for tbj-shell.js, for games written in TypeScript. Copy it next to the game's other types.
type TBJText = string | ({ en: string } & Record<string, string>);
type TBJMaybe<T> = T | (() => T);

interface TBJSettings {
  v: 1; muted: boolean;
  /** 0 to 100. */
  master: number; music: number; sfx: number;
  quality: 'auto' | 'ultra' | 'high' | 'medium' | 'low'; text: 100 | 115 | 130;
  /** null follows the device. */
  motion: boolean | null;
  keys: Record<string, string>;
}
interface TBJSlot<D> { slot: number; at: number; summary: { title: TBJText; detail?: TBJText }; data: D }
interface TBJPlace { name: TBJText; where: 'local' | 'cloud' | 'offline' | 'none'; note?: TBJText }

/** One of the game's own settings. `value` is read each time the panel is drawn. */
type TBJOption = { label: TBJMaybe<string>; note?: TBJMaybe<string> } & (
  | { type: 'switch'; value: boolean; disabled?: boolean; set(on: boolean): void }
  | { type: 'choice'; value: string; choices: [value: string, label: string][]; set(v: string): void }
  | { type: 'range'; value: number; min: number; max: number; step: number; show?(v: number): string; set(v: number): void });

interface TBJShellOptions<D> {
  id: string; title: string; version: string; /** Left out: the commit from build.js. */ hash?: string;
  /** HTML for the title, such as an inline SVG. */
  logo?: TBJMaybe<string>; tagline?: TBJMaybe<string>;
  /** Extra class for every panel, to give them the game's look. */
  panelClass?: string;
  lang?: string; languages?: [value: string, label: string][]; onLanguage?(lang: string): void;
  defaults?: Partial<TBJSettings>;
  /** Address of news.json, or its contents. */
  news?: string | object;
  controls?: TBJMaybe<{ id: string; label: TBJMaybe<string>; keys: string[] }[]>;
  /** Hide the game's own screens: the main menu is showing. */
  onMenu?(): void;
  play(): void; playLabel?: TBJMaybe<string>;
  /** More ways to play, listed after Play. `run` is called with the menu already hidden. */
  menu?: TBJMaybe<{ id: string; label: TBJMaybe<string>; run(): void }[]>;
  /** Shown under the menu's buttons, such as a notice or a choice of level. */
  aside?(): (Node | string)[];
  /** The game's own settings, shown first. */
  options?: TBJMaybe<TBJOption[]>;
  /** The game keeps its own save in this browser and calls `saved()` after each one. */
  autosaves?: boolean;
  /** Which volumes the game has. An empty list hides Sound. */
  sound?: ('music' | 'sfx')[];
  /** false hides Graphics; `ultra` adds that choice. */
  graphics?: false; ultra?: boolean; graphicsNote?: TBJMaybe<string>;
  continue?(): { label?: string; run(): void } | null;
  pause?: { can?(): boolean; live?(): boolean; stop?(): void; go?(): void; restart?(): void; quit(): void; /** More buttons. The menu closes and `go` runs before `run`. */ extra?: TBJMaybe<{ label: TBJMaybe<string>; run(): void }[]> };
  saves?: { slots: number; load(slot: number, data: D): void; valid?(data: unknown): boolean; places?(): TBJPlace[]; indicator?: HTMLElement };
  tutorial?: TBJMaybe<{ title: TBJText; text: TBJText; target?: string }[]>;
  intro?: TBJMaybe<{ text: TBJText; image?: string }[]>;
  credits?(): (Node | string)[];
  /** owner/name on GitHub, for the bug link. */
  repo?: string; itch?: string;
  orientation?: 'any' | 'landscape' | 'portrait';
}

interface TBJShellInstance<D> {
  /** Opened with one of the data-skip parameters: no splash, menu or tutorial. */
  readonly bare: boolean;
  readonly settings: Readonly<TBJSettings>;
  readonly screen: 'loading' | 'menu' | 'game' | 'failed';
  set(patch: Partial<TBJSettings>): void;
  onChange(f: (settings: TBJSettings, patch: Partial<TBJSettings>) => void): void;
  /** Volume from 0 to 1, with mute and the overall volume counted in. */
  level(kind: 'master' | 'music' | 'sfx'): number;
  motion(): boolean;
  key(e: KeyboardEvent): string | null; keyName(action: string): string; codes(action: string): string[];
  saves: { list(): (TBJSlot<D> | null)[]; latest(): TBJSlot<D> | null; write(slot: number, data: D, summary: { title: TBJText; detail?: TBJText }): boolean; remove(slot: number): void; free(): Promise<number | null> };
  saved(ok?: boolean): void;
  progress(p: number): void; start(o?: { menu?: boolean }): Promise<void>; fail(): void;
  menu(): void; hideMenu(): void; pause(): void; setLang(lang: string): void;
  coach(again?: boolean): Promise<void>; intro(again?: boolean): Promise<void>;
  openSettings(): void; openNews(): void; openCredits(): void; openSaves(): void;
}

declare const TBJShell: { version: string; bare: boolean; create<D = unknown>(o: TBJShellOptions<D>): TBJShellInstance<D> };

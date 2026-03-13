export class Game {
  settings: {
    maxPlayers: number;
    rounds: number;
    drawTime: number;
    wordCount: number;
    hints: number;
    isPrivate: boolean;
    category: string;
    language: string;
    wordMode: 'normal' | 'hidden' | 'combination';
  };
  currentRound: number;
  currentDrawerIndex: number;
  currentWord: string;
  phase: 'waiting' | 'word_select' | 'drawing' | 'round_end' | 'game_over';
  timer: ReturnType<typeof setInterval> | null;
  hintTimer: ReturnType<typeof setInterval> | null;
  timeLeft: number;
  hintsGiven: number;
  currentHintPattern: string;

  private _revealedPositions: Set<number> = new Set();
  private _hintQueue: number[] = [];

  constructor(settings: any) {
    this.settings = {
      maxPlayers: Number(settings.maxPlayers) || 8,
      rounds:     Number(settings.rounds)     || 3,
      drawTime:   Number(settings.drawTime)   || 80,
      wordCount:  Number(settings.wordCount)  || 3,
      hints:      settings.hints !== undefined ? Number(settings.hints) : 3,
      isPrivate:  Boolean(settings.isPrivate) || false,
      category:   settings.category   || 'mixed',
      language:   settings.language   || 'en',
      wordMode:   settings.wordMode   || 'normal',
    };
    this.currentRound       = 0;
    this.currentDrawerIndex = -1;
    this.currentWord        = '';
    this.phase              = 'waiting';
    this.timer              = null;
    this.hintTimer          = null;
    this.timeLeft           = 0;
    this.hintsGiven         = 0;
    this.currentHintPattern = '';
  }

  /* ── Word display per mode ──────────────────────────────────────
     normal      → drawer sees the real word
     hidden      → drawer does NOT see the word (draws blind)
     combination → drawer sees letters scrambled
  ────────────────────────────────────────────────────────────── */
  getWordForDrawer(word: string): string {
    switch (this.settings.wordMode) {
      case 'hidden':      return '???';
      case 'combination': return this._scramble(word);
      default:            return word;
    }
  }

  private _scramble(word: string): string {
    return word.split(' ').map(w =>
      w.split('').sort(() => Math.random() - 0.5).join('')
    ).join(' ');
  }

  /* ── Hint helpers ── */

  initHintPattern(word: string): string {
    this._revealedPositions = new Set();
    this.hintsGiven = 0;
    const indices: number[] = [];
    word.split('').forEach((c, i) => { if (c.trim()) indices.push(i); });
    for (let i = indices.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [indices[i], indices[j]] = [indices[j], indices[i]];
    }
    this._hintQueue = indices;
    this.currentHintPattern = this._buildPattern(word);
    return this.currentHintPattern;
  }

  private _buildPattern(word: string): string {
    return word
      .split('')
      .map((c, i) => (c === ' ' ? ' ' : this._revealedPositions.has(i) ? c : '_'))
      .join(' ');
  }

  revealNextHint(): string | null {
    if (this.settings.hints === 0)              return null;
    if (this.hintsGiven >= this.settings.hints) return null;
    if (!this._hintQueue.length)                return null;
    const pos = this._hintQueue.shift()!;
    this._revealedPositions.add(pos);
    this.hintsGiven++;
    this.currentHintPattern = this._buildPattern(this.currentWord);
    return this.currentHintPattern;
  }

  /* ── Round helpers ── */

  nextDrawer(players: { id: string }[]): void {
    this.currentDrawerIndex = (this.currentDrawerIndex + 1) % players.length;
    if (this.currentDrawerIndex === 0) this.currentRound++;
    this._revealedPositions = new Set();
    this._hintQueue         = [];
    this.hintsGiven         = 0;
    this.currentHintPattern = '';
    this.currentWord        = '';
  }

  isGameOver(): boolean {
    return this.currentRound > this.settings.rounds;
  }

  calculatePoints(timeLeft: number): number {
    const ratio = Math.max(0, timeLeft) / this.settings.drawTime;
    return Math.max(50, Math.round(500 * ratio));
  }

  clearTimer(): void {
    if (this.timer)     { clearInterval(this.timer);     this.timer     = null; }
    if (this.hintTimer) { clearInterval(this.hintTimer); this.hintTimer = null; }
  }
}
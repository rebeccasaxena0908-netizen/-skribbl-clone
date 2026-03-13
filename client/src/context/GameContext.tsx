import { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

export interface GamePlayer {
  id: string;
  name: string;
  score: number;
  isHost?: boolean;
}

export interface GameState {
  roomId: string;
  player: GamePlayer | null;
  players: GamePlayer[];
  settings: Record<string, any>;
  phase: string;
  drawerId: string;
  drawerName: string;
  currentWord: string;
  wordOptions: string[];
  round: number;
  totalRounds: number;
  drawTime: number;
  leaderboard: GamePlayer[];
  winner: GamePlayer | null;
}

const defaultState: GameState = {
  roomId:      '',
  player:      null,
  players:     [],
  settings:    {},
  phase:       'waiting',
  drawerId:    '',
  drawerName:  '',
  currentWord: '',
  wordOptions: [],
  round:       0,
  totalRounds: 3,
  drawTime:    80,
  leaderboard: [],
  winner:      null,
};

interface ContextType {
  state: GameState;
  setState: React.Dispatch<React.SetStateAction<GameState>>;
}

const GameContext = createContext<ContextType>({ state: defaultState, setState: () => {} });

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<GameState>(defaultState);
  return <GameContext.Provider value={{ state, setState }}>{children}</GameContext.Provider>;
}

export function useGame() {
  return useContext(GameContext);
}
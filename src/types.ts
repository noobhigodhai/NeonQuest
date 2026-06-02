export interface Track {
  id: string;
  title: string;
  artist: string;
  description: string;
  genre: string;
  duration: string;
  bpm: number;
  hue: number; // 0-360 for custom neon theme coloring
  tempo: number; // For synth timing
}

export type GameStatus = 'IDLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Direction = 'UP' | 'DOWN' | 'LEFT' | 'RIGHT';

export interface Position {
  x: number;
  y: number;
}

export const GAME_W = 720;
export const GAME_H = 1280;

export const BOARD_COLS = 8;
export const BOARD_ROWS = 8;

export const CELL = 78;
export const BOARD_PX = CELL * BOARD_COLS; // 624
export const BOARD_LEFT = Math.round((GAME_W - BOARD_PX) / 2); // 48
export const BOARD_TOP = 392;

export function cellCenter(row: number, col: number): { x: number; y: number } {
  return {
    x: BOARD_LEFT + col * CELL + CELL / 2,
    y: BOARD_TOP + row * CELL + CELL / 2,
  };
}

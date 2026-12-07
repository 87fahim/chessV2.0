import type { Page, WebSocket } from '@playwright/test';

export interface QueuedGameMove {
  from: string;
  to: string;
  promotion?: string;
}

function parseSocketIoEvent(payload: string): { event: string; data: unknown } | null {
  const jsonStart = payload.indexOf('[');
  if (jsonStart < 0) return null;
  try {
    const parsed: unknown = JSON.parse(payload.slice(jsonStart));
    if (!Array.isArray(parsed) || typeof parsed[0] !== 'string') return null;
    return { event: parsed[0], data: parsed[1] };
  } catch {
    return null;
  }
}

function readMove(data: unknown): QueuedGameMove | null {
  if (!data || typeof data !== 'object' || !('move' in data)) return null;
  const move = (data as { move?: { from?: string; to?: string; promotion?: string } }).move;
  if (!move?.from || !move?.to) return null;
  return { from: move.from, to: move.to, promotion: move.promotion };
}

/** Collect `game:move` frames this page sends after the collector is attached. */
export function collectSentGameMoves(page: Page): QueuedGameMove[] {
  const moves: QueuedGameMove[] = [];

  const attach = (ws: WebSocket) => {
    ws.on('framesent', (event) => {
      if (typeof event.payload !== 'string') return;
      const parsed = parseSocketIoEvent(event.payload);
      if (parsed?.event !== 'game:move') return;
      const move = readMove(parsed.data);
      if (move) moves.push(move);
    });
  };

  page.on('websocket', attach);
  return moves;
}

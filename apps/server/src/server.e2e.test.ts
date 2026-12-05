// End-to-end coverage for the online path: four real WebSocket clients, matched by
// the server's own public quick-match, play a full hand/deal through the real
// lobby → room → engine pipeline — no shortcuts, no mocked sockets. Everything else
// in this file (lobby.test.ts, room.test.ts) tests a layer in isolation; this is the
// one place that proves they actually work wired together over real sockets.
import { describe, expect, it } from 'vitest';
import type { AddressInfo } from 'node:net';
import { WebSocket } from 'ws';
import {
  getLegalActions,
  getTrixLegalActions,
  type TarneebState,
  type TrixAction,
  type TrixState,
} from '@tarneeb/engine';
import type { ClientMsg, RedactedView, ServerMsg } from '@tarneeb/room';
import { createGameServer } from './server.js';

const connect = (port: number): Promise<WebSocket> =>
  new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://localhost:${port}`);
    ws.once('open', () => resolve(ws));
    ws.once('error', reject);
  });

const send = (ws: WebSocket, m: ClientMsg) => ws.send(JSON.stringify(m));

/**
 * Plays this seat's turn the instant a `view` says it's awaiting them, by always
 * taking the first legal action — exercising the real server/room/engine pipeline
 * exactly like a human client's own click would, just without a human to click it.
 * Returns a getter for the latest view, for `waitForView` below to poll.
 */
function autoPlay(
  ws: WebSocket,
  playerId: string,
  legalActions: (state: unknown) => { type: string }[],
): () => RedactedView | null {
  let latest: RedactedView | null = null;
  ws.on('message', (data) => {
    const m = JSON.parse(String(data)) as ServerMsg;
    if (m.t !== 'view') return;
    latest = m.view;
    if (!m.view.yourTurn) return;
    const action = legalActions(m.view.state)[0];
    if (action) send(ws, { t: 'action', playerId, code: m.code, action });
  });
  return () => latest;
}

function waitForView(
  getLatest: () => RedactedView | null,
  predicate: (v: RedactedView) => boolean,
  timeoutMs = 20000,
): Promise<RedactedView> {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const tick = () => {
      const v = getLatest();
      if (v && predicate(v)) {
        resolve(v);
        return;
      }
      if (Date.now() - start > timeoutMs) {
        reject(new Error('timeout waiting for a matching view'));
        return;
      }
      setTimeout(tick, 25);
    };
    tick();
  });
}

describe('a real online match, start to finish over real sockets', () => {
  it('four quick-matched players play a full Tarneeb hand, then the server auto-advances to the next one', async () => {
    const wss = createGameServer(0, ':memory:');
    const port = (wss.address() as AddressInfo).port;
    try {
      const playerIds = ['A', 'B', 'C', 'D'];
      const sockets = await Promise.all(playerIds.map(() => connect(port)));
      const latestOf = sockets.map((ws, i) =>
        autoPlay(ws, playerIds[i]!, (s) => getLegalActions(s as TarneebState)),
      );

      for (const [i, ws] of sockets.entries()) {
        send(ws, {
          t: 'quickmatch',
          playerId: playerIds[i]!,
          name: playerIds[i]!,
          game: 'tarneeb',
          partnership: false,
        });
      }

      const handOver = await waitForView(latestOf[0]!, (v) => (v.state as TarneebState).phase === 'hand-over');
      const hs = handOver.state as TarneebState;
      expect(hs.tricks.length).toBe(13);
      expect(hs.tricksWon[0] + hs.tricksWon[1]).toBe(13); // every trick accounted for
      expect(hs.lastHand).not.toBeNull();
      expect(hs.lastHand!.delta.some((d) => d !== 0)).toBe(true); // the hand actually scored

      // holdDeals mode: the server holds the hand-over summary briefly, then applies
      // NEXT_HAND and settles the next hand's bots on its own — no client drives this.
      // (These auto-play "humans" respond instantly, so hand 2 may already be several
      // tricks in by the time our poll catches the handNumber bump — only the bump
      // itself, not the exact trick count at that instant, is the thing being proved.)
      await waitForView(latestOf[0]!, (v) => (v.state as TarneebState).handNumber === hs.handNumber + 1, 10000);

      for (const ws of sockets) ws.close();
    } finally {
      wss.close();
    }
  }, 30000);

  it('four quick-matched players play a full Trix deal, then the next deal starts', async () => {
    const wss = createGameServer(0, ':memory:');
    const port = (wss.address() as AddressInfo).port;
    try {
      const playerIds = ['A', 'B', 'C', 'D'];
      const sockets = await Promise.all(playerIds.map(() => connect(port)));
      const latestOf = sockets.map((ws, i) =>
        autoPlay(ws, playerIds[i]!, (s) => getTrixLegalActions(s as TrixState) as TrixAction[]),
      );

      for (const [i, ws] of sockets.entries()) {
        send(ws, {
          t: 'quickmatch',
          playerId: playerIds[i]!,
          name: playerIds[i]!,
          game: 'trix',
          partnership: false,
        });
      }

      const dealOver = await waitForView(latestOf[0]!, (v) => (v.state as TrixState).phase === 'deal-over');
      const ds = dealOver.state as TrixState;
      expect(ds.dealResult).not.toBeNull();

      // (Same caveat as the Tarneeb test above: these "humans" respond instantly, so
      // deal 2 may already be well underway — the dealNumber bump is what's proved.)
      await waitForView(latestOf[0]!, (v) => (v.state as TrixState).dealNumber === ds.dealNumber + 1, 10000);

      for (const ws of sockets) ws.close();
    } finally {
      wss.close();
    }
  }, 30000);
});

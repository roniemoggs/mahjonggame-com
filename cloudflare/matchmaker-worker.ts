/**
 * Companion Cloudflare Worker hosting the MatchmakerDurableObject.
 * Bind this Durable Object to your Cloudflare Pages project as `MATCHMAKER_DO`
 * for globally strongly-consistent matchmaking queues and private rooms.
 */

import {
  handleMatchmake,
  type MatchmakeStore,
  type Room,
  type Ticket,
} from '../functions/api/mahjong-matchmake';

interface DOStorageLike {
  get<T = unknown>(key: string): Promise<T | undefined>;
  put(key: string, value: unknown): Promise<void>;
  delete(key: string): Promise<boolean>;
  deleteAll(): Promise<void>;
  setAlarm(scheduledTime: number): Promise<void>;
}

interface DOStateLike {
  storage: DOStorageLike;
}

const TEN_MINUTES_MS = 10 * 60 * 1000;

class DurableObjectMatchmakeStore implements MatchmakeStore {
  constructor(private storage: DOStorageLike) {}

  async getTicket(ticketId: string): Promise<Ticket | null> {
    return (await this.storage.get<Ticket>(`ticket:${ticketId}`)) ?? null;
  }

  async putTicket(ticket: Ticket): Promise<void> {
    await this.storage.put(`ticket:${ticket.ticketId}`, ticket);
  }

  async getRoom(roomId: string): Promise<Room | null> {
    return (await this.storage.get<Room>(`room:${roomId}`)) ?? null;
  }

  async putRoom(room: Room): Promise<void> {
    await this.storage.put(`room:${room.roomId}`, room);
  }

  async getWaitingTicketsForQueue(queueKey: string): Promise<Ticket[]> {
    const rawIds = (await this.storage.get<string[]>(`queue:${queueKey}`)) ?? [];
    if (rawIds.length === 0) return [];

    const now = Date.now();
    const fetched = await Promise.all(rawIds.map((id) => this.getTicket(id)));
    const waiting = fetched.filter(
      (t): t is Ticket =>
        t !== null && t.status === 'waiting' && now - t.createdAt <= TEN_MINUTES_MS
    );
    waiting.sort((a, b) => a.createdAt - b.createdAt);

    if (waiting.length !== rawIds.length) {
      if (waiting.length === 0) {
        await this.storage.delete(`queue:${queueKey}`);
      } else {
        await this.storage.put(
          `queue:${queueKey}`,
          waiting.map((t) => t.ticketId)
        );
      }
    }
    return waiting;
  }

  async addTicketToQueue(queueKey: string, ticket: Ticket): Promise<void> {
    const rawIds = (await this.storage.get<string[]>(`queue:${queueKey}`)) ?? [];
    if (!rawIds.includes(ticket.ticketId)) {
      rawIds.push(ticket.ticketId);
    }
    await this.storage.put(`queue:${queueKey}`, rawIds);
  }

  async getPlayerActiveTicketId(playerId: string): Promise<string | null> {
    return (await this.storage.get<string>(`player:${playerId}`)) ?? null;
  }

  async setPlayerActiveTicketId(playerId: string, ticketId: string | null): Promise<void> {
    if (ticketId) {
      await this.storage.put(`player:${playerId}`, ticketId);
    } else {
      await this.storage.delete(`player:${playerId}`);
    }
  }

  async getPrivateRoomBots(roomCode: string): Promise<number> {
    return (await this.storage.get<number>(`bots:${roomCode}`)) ?? 0;
  }

  async setPrivateRoomBots(roomCode: string, count: number): Promise<void> {
    await this.storage.put(`bots:${roomCode}`, count);
  }

  async deletePrivateRoomBots(roomCode: string): Promise<void> {
    await this.storage.delete(`bots:${roomCode}`);
  }
}

export class MatchmakerDurableObject {
  private store: DurableObjectMatchmakeStore;

  constructor(private state: DOStateLike) {
    this.store = new DurableObjectMatchmakeStore(state.storage);
  }

  async fetch(request: Request): Promise<Response> {
    try {
      const payload = (await request.json().catch(() => ({}))) as Record<string, any>;
      const result = await handleMatchmake(payload, this.store);

      // Schedule automatic cleanup after 15 minutes of inactivity
      await this.state.storage.setAlarm(Date.now() + 15 * 60 * 1000);

      return new Response(JSON.stringify(result), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    } catch (err: any) {
      return new Response(
        JSON.stringify({ status: 'error', message: err?.message || 'Matchmaker DO error' }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json' },
        }
      );
    }
  }

  async alarm(): Promise<void> {
    // Purge stale shard storage when room/queue has been idle for 15 minutes
    await this.state.storage.deleteAll();
  }
}

export default {
  async fetch(): Promise<Response> {
    return new Response('Mahjong Matchmaker Durable Object Worker is running.', { status: 200 });
  },
};

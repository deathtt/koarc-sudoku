// src/firebase/rooms.ts
import {
  ref,
  set,
  get,
  onValue,
  update,
  runTransaction,
  off,
} from "firebase/database";
import { rtdb } from "./config";
import { generatePuzzle, Grid } from "../utils/sudokuGenerator";

export type RoomMode = "race" | "coop";
export type RoomVisibility = "public" | "private";

export interface RoomPlayer {
  uid: string;
  name: string;
  joinedAt: number;
  finishedAt?: number;
  progress?: number;
}

export interface Room {
  code: string;
  hostUid: string;
  mode: RoomMode;
  visibility: RoomVisibility;
  maxPlayers: number;
  status: "waiting" | "active" | "finished";
  puzzle: Grid;
  solution: Grid;
  players: Record<string, RoomPlayer>;
  sharedGrid?: Grid;
  createdAt: number;
}

const MAX_PLAYERS = 10;
const ROOM_CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomRoomCode(): string {
  let code = "";
  for (let i = 0; i < 6; i++) code += ROOM_CODE_CHARS[Math.floor(Math.random() * ROOM_CODE_CHARS.length)];
  return code;
}

export async function createRoom(opts: {
  hostUid: string;
  hostName: string;
  mode: RoomMode;
  visibility: RoomVisibility;
  difficulty: string;
}): Promise<string> {
  if (!opts.hostUid) throw new Error("Sign in before creating a room.");
  const supportedDifficulties = ["easy", "medium", "hard"];
  if (!supportedDifficulties.includes(opts.difficulty)) throw new Error("Choose a valid puzzle difficulty.");

  // Use a transaction to avoid replacing another room if two hosts happen to
  // generate the same six-character code. RTDB rejects undefined properties,
  // so only include sharedGrid for co-op rooms.
  for (let attempt = 0; attempt < 5; attempt++) {
    const code = randomRoomCode();
    const now = Date.now();
    const { puzzle, solution } = generatePuzzle(`room:${code}:${now}`, opts.difficulty);
    const room: Room = {
      code,
      hostUid: opts.hostUid,
      mode: opts.mode,
      visibility: opts.visibility,
      maxPlayers: MAX_PLAYERS,
      status: "waiting",
      puzzle,
      solution,
      players: {
        [opts.hostUid]: { uid: opts.hostUid, name: opts.hostName || "Player", joinedAt: now, progress: 0 },
      },
      ...(opts.mode === "coop" ? { sharedGrid: puzzle.map((row) => row.slice()) } : {}),
      createdAt: now,
    };
    const result = await runTransaction(ref(rtdb, `rooms/${code}`), (existing) => existing === null ? room : undefined);
    if (!result.committed) continue;

    if (opts.visibility === "public") {
      await set(ref(rtdb, `publicRoomIndex/${code}`), {
        code,
        mode: opts.mode,
        difficulty: opts.difficulty,
        playerCount: 1,
        maxPlayers: MAX_PLAYERS,
        createdAt: now,
      });
    }
    return code;
  }
  throw new Error("Couldn't reserve a unique room code. Please try again.");
}

export async function joinRoom(code: string, uid: string, name: string): Promise<void> {
  if (!uid) throw new Error("Sign in before joining a room.");
  const normalizedCode = code.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(normalizedCode)) throw new Error("Room codes must be 6 valid characters.");
  const roomRef = ref(rtdb, `rooms/${normalizedCode}`);
  const snap = await get(roomRef);
  if (!snap.exists()) throw new Error("Room not found. Check the code and try again.");
  const room = snap.val() as Room;
  const players = room.players || {};
  if (players[uid]) return;
  if (Object.keys(players).length >= MAX_PLAYERS) throw new Error("This room is full (10/10 players).");
  if (room.status !== "waiting") throw new Error("This game has already started.");

  await update(ref(rtdb, `rooms/${normalizedCode}/players/${uid}`), {
    uid, name: name || "Player", joinedAt: Date.now(), progress: 0,
  });
  if (room.visibility === "public") {
    await update(ref(rtdb, `publicRoomIndex/${normalizedCode}`), { playerCount: Object.keys(players).length + 1 });
  }
}

export function listenToRoom(code: string, callback: (room: Room | null) => void) {
  const roomRef = ref(rtdb, `rooms/${code}`);
  onValue(roomRef, (snap) => callback(snap.exists() ? (snap.val() as Room) : null));
  return () => off(roomRef);
}

export function listenToPublicRooms(callback: (rooms: any[]) => void) {
  const indexRef = ref(rtdb, "publicRoomIndex");
  onValue(indexRef, (snap) => {
    const val = snap.val() || {};
    callback(Object.values(val));
  });
  return () => off(indexRef);
}

export function startRoom(code: string): Promise<void> {
  return update(ref(rtdb, `rooms/${code}`), { status: "active", startedAt: Date.now() });
}

export async function submitRaceProgress(code: string, uid: string, filledCount: number) {
  await update(ref(rtdb, `rooms/${code}/players/${uid}`), { progress: filledCount });
}

export async function submitRaceFinish(code: string, uid: string, elapsedMs: number, correct: boolean) {
  if (!correct) return;
  await runTransaction(ref(rtdb, `rooms/${code}/players/${uid}/finishedAt`), (current) => {
    if (current) return current;
    return elapsedMs;
  });
}

export async function updateSharedCell(code: string, row: number, col: number, value: number) {
  await update(ref(rtdb, `rooms/${code}/sharedGrid/${row}`), { [col]: value });
}

export function leaveRoom(code: string, uid: string) {
  return set(ref(rtdb, `rooms/${code}/players/${uid}`), null);
}

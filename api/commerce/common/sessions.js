// Ported from examples/demo_common/sessions.py (Apache-2.0)
// TODO: Replace in-memory store with Supabase `commerce_sessions` table for multi-instance Vercel production.

import crypto from "node:crypto";

export class SessionConflictError extends Error {}

export class SessionStore {
  constructor() {
    this._records = new Map();
  }

  start({ sessionId = null, principalId = "guest", role = "shopping", createState }) {
    const id = sessionId || crypto.randomUUID();
    if (!this._records.has(id)) {
      this._records.set(id, {
        sessionId: id,
        principalId,
        role,
        version: 1,
        messages: [],
        state: createState(),
        updatedAt: Date.now(),
      });
    }
    return this.read(id);
  }

  read(sessionId) {
    return this._records.get(sessionId) || null;
  }

  readState(sessionId) {
    const rec = this._records.get(sessionId);
    return rec ? rec.state : null;
  }

  writeState(sessionId, newState, expectedVersion) {
    const rec = this._records.get(sessionId);
    if (!rec) throw new Error(`Unknown session: ${sessionId}`);
    if (expectedVersion != null && rec.version !== expectedVersion) {
      throw new SessionConflictError(`Session version mismatch (${rec.version} !== ${expectedVersion})`);
    }
    rec.state = newState;
    rec.version += 1;
    rec.updatedAt = Date.now();
    return rec.version;
  }

  readMessages(sessionId) {
    const rec = this._records.get(sessionId);
    return rec ? rec.messages : [];
  }

  writeMessages(sessionId, messages) {
    const rec = this._records.get(sessionId);
    if (!rec) throw new Error(`Unknown session: ${sessionId}`);
    rec.messages = messages;
    rec.updatedAt = Date.now();
  }

  delete(sessionId) {
    return this._records.delete(sessionId);
  }

  sessionIdsForUser(principalId) {
    const ids = [];
    for (const [id, rec] of this._records.entries()) {
      if (rec.principalId === principalId) ids.push(id);
    }
    return ids;
  }
}

export const sharedSessionStore = new SessionStore();

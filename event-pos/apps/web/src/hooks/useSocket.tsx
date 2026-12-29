"use client";

import { useEffect, useRef, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { getApiBase } from '@/lib/api';

export type ConnectionStatus = 'connecting' | 'connected' | 'disconnected' | 'error';

interface UseSocketOptions {
  eventId?: string | null;
  stationId?: string | null;
}

export function useSocket({ eventId, stationId }: UseSocketOptions = {}) {
  const socketRef = useRef<Socket | null>(null);
  const eventIdRef = useRef<string | null | undefined>(eventId);
  const stationIdRef = useRef<string | null | undefined>(stationId);
  const [status, setStatus] = useState<ConnectionStatus>('connecting');

  useEffect(() => {
    eventIdRef.current = eventId;
  }, [eventId]);

  useEffect(() => {
    stationIdRef.current = stationId;
  }, [stationId]);

  useEffect(() => {
    const socket = io(getApiBase(), {
      reconnection: true,
      reconnectionDelay: 1500,
      reconnectionDelayMax: 8000,
      reconnectionAttempts: Infinity,
      timeout: 8000,
    });

    socketRef.current = socket;

    const joinRooms = () => {
      if (eventIdRef.current) {
        socket.emit('join-event', eventIdRef.current);
      }
      if (stationIdRef.current) {
        socket.emit('join-station', stationIdRef.current);
      }
      if (stationIdRef.current && eventIdRef.current) {
        socket.emit('station-online', {
          stationId: stationIdRef.current,
          eventId: eventIdRef.current,
        });
      }
    };

    socket.on('connect', () => {
      setStatus('connected');
      joinRooms();
    });

    socket.on('disconnect', () => {
      setStatus('disconnected');
    });

    socket.on('connect_error', () => {
      setStatus('error');
    });

    socket.on('reconnect', () => {
      setStatus('connected');
      joinRooms();
    });

    socket.on('reconnect_attempt', () => {
      setStatus('connecting');
    });

    return () => {
      socket.disconnect();
      socketRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (eventId && socketRef.current?.connected) {
      socketRef.current.emit('join-event', eventId);
    }
  }, [eventId]);

  useEffect(() => {
    if (stationId && socketRef.current?.connected) {
      socketRef.current.emit('join-station', stationId);
    }
  }, [stationId]);

  const on = useCallback((event: string, handler: (...args: any[]) => void) => {
    socketRef.current?.on(event, handler);
    return () => {
      socketRef.current?.off(event, handler);
    };
  }, []);

  const emit = useCallback((event: string, ...args: any[]) => {
    socketRef.current?.emit(event, ...args);
  }, []);

  return { socket: socketRef, status, on, emit };
}

export function ConnectionBadge({
  status,
  dark = true,
}: {
  status: ConnectionStatus;
  dark?: boolean;
}) {
  const config: Record<ConnectionStatus, { dot: string; label: string }> = {
    connected:    { dot: 'bg-[#A6E22E] shadow-[0_0_8px_rgba(166,226,46,0.75)]', label: 'Online' },
    connecting:   { dot: 'bg-amber-400 animate-pulse', label: 'Sync...' },
    disconnected: { dot: 'bg-rose-500', label: 'Offline' },
    error:        { dot: 'bg-rose-500 animate-pulse', label: 'Rete assente' },
  };

  const { dot, label } = config[status];

  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
        dark
          ? 'bg-white/[0.07] text-white/85 border border-white/10'
          : 'bg-black/[0.05] text-slate-700 border border-black/[0.07]'
      }`}
      title={`Stato server: ${label}`}
    >
      <span className={`w-2 h-2 rounded-full shrink-0 ${dot}`} />
      <span className="hidden sm:inline">{label}</span>
    </div>
  );
}

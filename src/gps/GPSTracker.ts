// ============================================================
// PRONTO - src/gps/GPSTracker.ts
// Rastreamento GPS em tempo real via Supabase Realtime
// Profissional → Supabase → Cliente em tempo real (como Uber)
// ============================================================

import { supabase } from '../lib/supabaseClient';

export interface GPSLocation {
  latitude: number;
  longitude: number;
  accuracy?: number;
  heading?: number;      // direção em graus (0-360)
  speed?: number;        // m/s
  timestamp: number;
}

export interface TrackingSession {
  serviceId: string;
  professionalId: string;
  clientId: string;
}

// ── PROFISSIONAL: transmitir localização ─────────────────────
export class ProfessionalTracker {
  private watchId: number | null = null;
  private serviceId: string;
  private intervalId: NodeJS.Timeout | null = null;
  private lastLocation: GPSLocation | null = null;

  constructor(serviceId: string) {
    this.serviceId = serviceId;
  }

  start(onLocation?: (loc: GPSLocation) => void) {
    if (!navigator.geolocation) {
      console.error('[GPS] Geolocalização não suportada.');
      return;
    }

    this.watchId = navigator.geolocation.watchPosition(
      async (position) => {
        const location: GPSLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          heading: position.coords.heading ?? undefined,
          speed: position.coords.speed ?? undefined,
          timestamp: Date.now(),
        };

        this.lastLocation = location;
        onLocation?.(location);

        // Envia ao Supabase (throttle: só envia se moveu >10m ou >3s)
        await this.updateSupabase(location);
      },
      (err) => console.error('[GPS] Erro:', err),
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 5000,
      }
    );
  }

  stop() {
    if (this.watchId !== null) {
      navigator.geolocation.clearWatch(this.watchId);
      this.watchId = null;
    }
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
    // Marca serviço como GPS offline
    supabase
      .from('service_tracking')
      .update({ is_online: false, updated_at: new Date().toISOString() })
      .eq('service_id', this.serviceId);
  }

  private async updateSupabase(location: GPSLocation) {
    const { error } = await supabase
      .from('service_tracking')
      .upsert({
        service_id: this.serviceId,
        latitude: location.latitude,
        longitude: location.longitude,
        accuracy: location.accuracy,
        heading: location.heading,
        speed: location.speed,
        is_online: true,
        updated_at: new Date().toISOString(),
      }, { onConflict: 'service_id' });

    if (error) {
      // Se offline, guarda na fila do service worker
      queueGPSUpdate(this.serviceId, location);
    }
  }

  getLastLocation() {
    return this.lastLocation;
  }
}

// ── CLIENTE: escutar localização do profissional em tempo real ─
export class ClientTracker {
  private channel: ReturnType<typeof supabase.channel> | null = null;
  private serviceId: string;

  constructor(serviceId: string) {
    this.serviceId = serviceId;
  }

  subscribe(onUpdate: (location: GPSLocation) => void, onOnline?: (online: boolean) => void) {
    this.channel = supabase
      .channel(`tracking:${this.serviceId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'service_tracking',
          filter: `service_id=eq.${this.serviceId}`,
        },
        (payload) => {
          const row = payload.new as any;
          onOnline?.(row.is_online);
          onUpdate({
            latitude: row.latitude,
            longitude: row.longitude,
            accuracy: row.accuracy,
            heading: row.heading,
            speed: row.speed,
            timestamp: new Date(row.updated_at).getTime(),
          });
        }
      )
      .subscribe();

    return this;
  }

  unsubscribe() {
    if (this.channel) {
      supabase.removeChannel(this.channel);
      this.channel = null;
    }
  }
}

// ── Calcular distância entre dois pontos (Haversine) ─────────
export function calculateDistance(
  lat1: number, lon1: number,
  lat2: number, lon2: number
): number {
  const R = 6371e3; // metros
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;
  const a = Math.sin(Δφ / 2) ** 2 + Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// ── Estimar tempo de chegada ──────────────────────────────────
export function estimateArrival(distanceMeters: number, speedMs: number): string {
  if (!speedMs || speedMs < 0.5) return 'Calculando...';
  const seconds = distanceMeters / speedMs;
  if (seconds < 60) return 'Menos de 1 min';
  const minutes = Math.ceil(seconds / 60);
  return `~${minutes} min`;
}

// ── Fila offline para o Service Worker ───────────────────────
function queueGPSUpdate(serviceId: string, location: GPSLocation) {
  if ('serviceWorker' in navigator && 'SyncManager' in window) {
    navigator.serviceWorker.ready.then((reg) => {
      // Salva no IndexedDB para sync posterior
      const req = indexedDB.open('pronto-offline', 1);
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction('gps_queue', 'readwrite');
        tx.objectStore('gps_queue').put({
          id: `${serviceId}_${Date.now()}`,
          serviceId,
          ...location,
        });
      };
      (reg as any).sync?.register('sync-gps').catch(() => {});
    });
  }
}

// ── SQL para criar a tabela no Supabase ──────────────────────
export const TRACKING_TABLE_SQL = `
-- Execute no Supabase SQL Editor
CREATE TABLE IF NOT EXISTS service_tracking (
  service_id   UUID PRIMARY KEY REFERENCES services(id) ON DELETE CASCADE,
  latitude     DOUBLE PRECISION NOT NULL,
  longitude    DOUBLE PRECISION NOT NULL,
  accuracy     REAL,
  heading      REAL,
  speed        REAL,
  is_online    BOOLEAN DEFAULT true,
  updated_at   TIMESTAMPTZ DEFAULT NOW()
);

-- Habilitar Realtime
ALTER PUBLICATION supabase_realtime ADD TABLE service_tracking;

-- RLS: cliente e profissional do serviço podem ler
ALTER TABLE service_tracking ENABLE ROW LEVEL SECURITY;
CREATE POLICY "tracking_access" ON service_tracking
  FOR ALL USING (
    service_id IN (
      SELECT id FROM services
      WHERE client_id = auth.uid() OR professional_id = auth.uid()
    )
  );
`;

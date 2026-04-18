// ============================================================
// PRONTO - src/gps/MapView.tsx
// Mapa em tempo real: profissional → cliente (estilo Uber)
// Usa Google Maps API via @react-google-maps/api
// ============================================================

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { ClientTracker, GPSLocation, calculateDistance, estimateArrival } from './GPSTracker';

declare global {
  interface Window { google: any; }
}

interface MapViewProps {
  serviceId: string;
  clientLocation: { lat: number; lng: number };
  professionalName: string;
  professionalAvatar?: string;
  onArrived?: () => void;
}

const ARRIVED_THRESHOLD_METERS = 50;
const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_KEY;

export function MapView({
  serviceId,
  clientLocation,
  professionalName,
  professionalAvatar,
  onArrived,
}: MapViewProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<any>(null);
  const markerRef = useRef<any>(null);
  const pathRef = useRef<any[]>([]);
  const polylineRef = useRef<any>(null);

  const [profLocation, setProfLocation] = useState<GPSLocation | null>(null);
  const [isOnline, setIsOnline] = useState(false);
  const [distance, setDistance] = useState<number | null>(null);
  const [eta, setEta] = useState('Calculando...');
  const [arrived, setArrived] = useState(false);

  // Inicializa o Google Maps
  useEffect(() => {
    if (!mapRef.current || mapInstance.current) return;

    const initMap = () => {
      mapInstance.current = new window.google.maps.Map(mapRef.current!, {
        center: clientLocation,
        zoom: 15,
        disableDefaultUI: true,
        zoomControl: true,
        styles: mapStyles,
      });

      // Marcador do cliente (destino)
      new window.google.maps.Marker({
        position: clientLocation,
        map: mapInstance.current,
        icon: {
          url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(clientMarkerSVG),
          scaledSize: new window.google.maps.Size(44, 44),
          anchor: new window.google.maps.Point(22, 22),
        },
        title: 'Sua localização',
      });
    };

    if (window.google?.maps) {
      initMap();
    } else {
      const script = document.createElement('script');
      script.src = `https://maps.googleapis.com/maps/api/js?key=${GOOGLE_MAPS_KEY}`;
      script.onload = initMap;
      document.head.appendChild(script);
    }
  }, [clientLocation]);

  // Atualiza marcador do profissional
  const updateProfessionalMarker = useCallback((loc: GPSLocation) => {
    if (!mapInstance.current) return;
    const pos = { lat: loc.latitude, lng: loc.longitude };

    if (!markerRef.current) {
      markerRef.current = new window.google.maps.Marker({
        position: pos,
        map: mapInstance.current,
        icon: {
          url: 'data:image/svg+xml;charset=UTF-8,' + encodeURIComponent(carMarkerSVG(loc.heading ?? 0)),
          scaledSize: new window.google.maps.Size(48, 48),
          anchor: new window.google.maps.Point(24, 24),
        },
        title: professionalName,
      });
    } else {
      // Animação suave de movimento
      animateMarker(markerRef.current, markerRef.current.getPosition(), pos);
    }

    // Trilha no mapa
    pathRef.current.push(pos);
    if (polylineRef.current) {
      polylineRef.current.setPath(pathRef.current);
    } else {
      polylineRef.current = new window.google.maps.Polyline({
        path: pathRef.current,
        geodesic: true,
        strokeColor: '#FF4500',
        strokeOpacity: 0.6,
        strokeWeight: 3,
        map: mapInstance.current,
      });
    }

    // Centraliza câmera
    mapInstance.current.panTo(pos);

    // Distância e ETA
    const dist = calculateDistance(loc.latitude, loc.longitude, clientLocation.lat, clientLocation.lng);
    setDistance(Math.round(dist));
    setEta(estimateArrival(dist, loc.speed ?? 0));

    // Verifica chegada
    if (dist <= ARRIVED_THRESHOLD_METERS && !arrived) {
      setArrived(true);
      onArrived?.();
    }
  }, [clientLocation, professionalName, arrived, onArrived]);

  // Subscreve ao rastreamento em tempo real
  useEffect(() => {
    const tracker = new ClientTracker(serviceId);
    tracker.subscribe(
      (loc) => {
        setProfLocation(loc);
        updateProfessionalMarker(loc);
      },
      (online) => setIsOnline(online)
    );
    return () => tracker.unsubscribe();
  }, [serviceId, updateProfessionalMarker]);

  return (
    <div style={styles.wrapper}>
      {/* Mapa */}
      <div ref={mapRef} style={styles.map} />

      {/* HUD - info do profissional */}
      <div style={styles.hud}>
        <div style={styles.profCard}>
          <div style={styles.avatar}>
            {professionalAvatar ? (
              <img src={professionalAvatar} alt={professionalName} style={styles.avatarImg} />
            ) : (
              <span style={styles.avatarFallback}>{professionalName[0]}</span>
            )}
            <div style={{ ...styles.onlineDot, background: isOnline ? '#22c55e' : '#ef4444' }} />
          </div>
          <div style={styles.profInfo}>
            <span style={styles.profName}>{professionalName}</span>
            <span style={styles.profStatus}>
              {arrived ? '✅ Chegou!' : isOnline ? 'A caminho...' : 'Conectando...'}
            </span>
          </div>
          <div style={styles.etaBox}>
            <span style={styles.etaTime}>{arrived ? '0 min' : eta}</span>
            {distance !== null && (
              <span style={styles.etaDist}>
                {distance < 1000 ? `${distance}m` : `${(distance / 1000).toFixed(1)}km`}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Badge chegou */}
      {arrived && (
        <div style={styles.arrivedBanner}>
          🎉 {professionalName} chegou! Confirme o início do serviço.
        </div>
      )}
    </div>
  );
}

// ── Animação suave do marcador ────────────────────────────────
function animateMarker(marker: any, from: any, to: { lat: number; lng: number }, steps = 20) {
  let step = 0;
  const interval = setInterval(() => {
    step++;
    const progress = step / steps;
    const lat = from.lat() + (to.lat - from.lat()) * progress;
    const lng = from.lng() + (to.lng - from.lng()) * progress;
    marker.setPosition({ lat, lng });
    if (step >= steps) clearInterval(interval);
  }, 16);
}

// ── SVGs dos marcadores ───────────────────────────────────────
const clientMarkerSVG = `
<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 44 44">
  <circle cx="22" cy="22" r="20" fill="#FF4500" stroke="white" stroke-width="3"/>
  <text x="22" y="27" text-anchor="middle" font-size="16" fill="white">📍</text>
</svg>`;

const carMarkerSVG = (heading: number) => `
<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 48 48">
  <g transform="rotate(${heading}, 24, 24)">
    <circle cx="24" cy="24" r="22" fill="#1a1a1a" stroke="white" stroke-width="2"/>
    <text x="24" y="30" text-anchor="middle" font-size="20" fill="white">🔧</text>
  </g>
</svg>`;

// ── Estilos do mapa estilo escuro (como Uber) ─────────────────
const mapStyles = [
  { elementType: 'geometry', stylers: [{ color: '#1d2c4d' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8ec3b9' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1a3646' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#304a7d' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#255763' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#0e1626' }] },
];

const styles: Record<string, React.CSSProperties> = {
  wrapper: { position: 'relative', width: '100%', height: '100%', minHeight: 400 },
  map: { width: '100%', height: '100%', borderRadius: 16 },
  hud: {
    position: 'absolute', bottom: 16, left: 16, right: 16, zIndex: 10,
  },
  profCard: {
    background: 'rgba(255,255,255,0.97)',
    borderRadius: 16,
    padding: '14px 16px',
    display: 'flex',
    alignItems: 'center',
    gap: 12,
    boxShadow: '0 4px 20px rgba(0,0,0,0.20)',
  },
  avatar: { position: 'relative', flexShrink: 0 },
  avatarImg: { width: 48, height: 48, borderRadius: '50%', objectFit: 'cover' },
  avatarFallback: {
    width: 48, height: 48, borderRadius: '50%', background: '#FF4500',
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    color: '#fff', fontWeight: 800, fontSize: 20,
  },
  onlineDot: {
    position: 'absolute', bottom: 2, right: 2,
    width: 12, height: 12, borderRadius: '50%', border: '2px solid white',
  },
  profInfo: { flex: 1, display: 'flex', flexDirection: 'column', gap: 2 },
  profName: { fontWeight: 700, fontSize: 15, color: '#1a1a1a' },
  profStatus: { fontSize: 12, color: '#666' },
  etaBox: { display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2 },
  etaTime: { fontSize: 18, fontWeight: 800, color: '#FF4500' },
  etaDist: { fontSize: 11, color: '#999' },
  arrivedBanner: {
    position: 'absolute', top: 16, left: 16, right: 16, zIndex: 10,
    background: '#22c55e', color: '#fff', borderRadius: 12,
    padding: '14px 16px', textAlign: 'center',
    fontWeight: 700, fontSize: 15,
    boxShadow: '0 4px 16px rgba(34,197,94,0.40)',
  },
};

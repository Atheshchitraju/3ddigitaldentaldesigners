import React, { useCallback, useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WebView, type WebViewMessageEvent } from "react-native-webview";

type Props = {
  pickupLat?: number;
  pickupLng?: number;
  scannerLat?: number;
  scannerLng?: number;
};

const FALLBACK = { lat: 12.9716, lng: 77.5946 };

export default function LeafletTrackingMap({
  pickupLat,
  pickupLng,
  scannerLat,
  scannerLng,
}: Props) {
  const webRef = useRef<WebView>(null);

  const sendPositions = useCallback(() => {
    webRef.current?.postMessage(
      JSON.stringify({
        pickupLat,
        pickupLng,
        scannerLat,
        scannerLng,
      }),
    );
  }, [pickupLat, pickupLng, scannerLat, scannerLng]);

  useEffect(() => {
    const timer = setTimeout(sendPositions, 150);
    return () => clearTimeout(timer);
  }, [sendPositions]);

  const handleMessage = (_event: WebViewMessageEvent) => {
    // Reserved for future map interactions.
  };

  const html = `<!doctype html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>
  html, body, #map { height: 100%; width: 100%; margin: 0; padding: 0; }
  body { overflow: hidden; background: #F7F4EF; }
  .leaflet-control-attribution { font-size: 9px; }
  .pickup-pin, .bike-pin { background: transparent; border: 0; }
  .pickup-dot {
    width: 18px; height: 18px; border-radius: 50%;
    background: #230A43; border: 4px solid #FFFFFF;
    box-shadow: 0 3px 12px rgba(59,7,100,.35);
  }
  .bike-wrap {
    width: 42px; height: 42px; border-radius: 21px;
    background: #E5B84B; border: 3px solid #FFFFFF;
    display:flex; align-items:center; justify-content:center;
    box-shadow: 0 4px 14px rgba(59,7,100,.35);
  }
  .bike-wrap svg { width: 25px; height: 25px; }
</style>
</head>
<body>
<div id="map"></div>
<script>
(function(){
  const fallback = [${FALLBACK.lat}, ${FALLBACK.lng}];
  const map = L.map('map', { zoomControl: false, attributionControl: true }).setView(fallback, 12);
  L.control.zoom({ position: 'bottomright' }).addTo(map);

  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  }).addTo(map);

  const pickupIcon = L.divIcon({
    className: 'pickup-pin',
    html: '<div class="pickup-dot"></div>',
    iconSize: [18,18], iconAnchor: [9,9]
  });

  const bikeIcon = L.divIcon({
    className: 'bike-pin',
    html: '<div class="bike-wrap"><svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="6" cy="17" r="3" stroke="#1B0636" stroke-width="1.8"/><circle cx="18" cy="17" r="3" stroke="#1B0636" stroke-width="1.8"/><path d="M6 17l3.2-7h3.2l2.1 7M9.2 10H7.5M12.4 10l2.3 0 2.1 4M10 6.5h2.3" stroke="#1B0636" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></div>',
    iconSize: [42,42], iconAnchor: [21,21]
  });

  let pickupMarker = null;
  let scannerMarker = null;
  let routeLine = null;

  function valid(v) { return typeof v === 'number' && isFinite(v) && v !== 0; }

  function update(data) {
    const hasPickup = valid(data.pickupLat) && valid(data.pickupLng);
    const hasScanner = valid(data.scannerLat) && valid(data.scannerLng);

    if (hasPickup) {
      const p = [data.pickupLat, data.pickupLng];
      if (!pickupMarker) pickupMarker = L.marker(p, {icon: pickupIcon}).addTo(map).bindPopup('Pickup / clinic');
      else pickupMarker.setLatLng(p);
    }

    if (hasScanner) {
      const s = [data.scannerLat, data.scannerLng];
      if (!scannerMarker) scannerMarker = L.marker(s, {icon: bikeIcon}).addTo(map).bindPopup('Scanner / captain');
      else scannerMarker.setLatLng(s);
    }

    if (routeLine) map.removeLayer(routeLine);
    if (hasPickup && hasScanner) {
      routeLine = L.polyline([[data.pickupLat, data.pickupLng], [data.scannerLat, data.scannerLng]], {
        color: '#230A43', weight: 5, opacity: 0.75, dashArray: '10 8'
      }).addTo(map);
    }

    const points = [];
    if (hasPickup) points.push([data.pickupLat, data.pickupLng]);
    if (hasScanner) points.push([data.scannerLat, data.scannerLng]);
    if (points.length === 2) map.fitBounds(points, { padding: [45,45], maxZoom: 15 });
    else if (points.length === 1) map.setView(points[0], 15);
  }

  function receive(event) {
    try { update(JSON.parse(event.data)); } catch (_) {}
  }
  window.addEventListener('message', receive);
  document.addEventListener('message', receive);
  update(${JSON.stringify({ pickupLat, pickupLng, scannerLat, scannerLng })});
})();
</script>
</body>
</html>`;

  return (
    <View style={styles.container}>
      <WebView
        ref={webRef}
        originWhitelist={["*"]}
        source={{ html }}
        onMessage={handleMessage}
        javaScriptEnabled
        domStorageEnabled
        mixedContentMode="always"
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, overflow: "hidden", borderRadius: 22 },
  webview: { flex: 1, backgroundColor: "transparent" },
});

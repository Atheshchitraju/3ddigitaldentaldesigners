import React, { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";

interface LeafletMapProps {
  latitude: number;
  longitude: number;
  serviceable: boolean;
  onLocationSelected: (
    latitude: number,
    longitude: number,
  ) => void;
}

export default function LeafletMap({
  latitude,
  longitude,
  serviceable,
  onLocationSelected,
}: LeafletMapProps) {
  const html = useMemo(() => {
    const markerColor = serviceable
      ? "#159A62"
      : "#D94B63";

    return `
<!DOCTYPE html>
<html>
<head>
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1.0, maximum-scale=1.0"
  />

  <link
    rel="stylesheet"
    href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"
  />

  <style>
    html,
    body,
    #map {
      margin: 0;
      padding: 0;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }

    .selected-marker {
      width: 24px;
      height: 24px;
      background: ${markerColor};
      border: 4px solid white;
      border-radius: 50%;
      box-shadow: 0 2px 8px rgba(0,0,0,0.35);
    }
  </style>
</head>

<body>
  <div id="map"></div>

  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>

  <script>
    const initialLatitude = ${latitude};
    const initialLongitude = ${longitude};

    const map = L.map("map", {
      zoomControl: true,
      attributionControl: true,
    }).setView(
      [initialLatitude, initialLongitude],
      16
    );

    L.tileLayer(
      "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
      {
        maxZoom: 19,
        attribution: "&copy; OpenStreetMap contributors",
      }
    ).addTo(map);

    const markerElement = L.divIcon({
      className: "",
      html: '<div class="selected-marker"></div>',
      iconSize: [24, 24],
      iconAnchor: [12, 12],
    });

    let marker = L.marker(
      [initialLatitude, initialLongitude],
      {
        icon: markerElement,
      }
    ).addTo(map);

    function selectLocation(lat, lng) {
      marker.setLatLng([lat, lng]);

      window.ReactNativeWebView.postMessage(
        JSON.stringify({
          type: "locationSelected",
          latitude: lat,
          longitude: lng,
        })
      );
    }

    map.on("click", function(event) {
      selectLocation(
        event.latlng.lat,
        event.latlng.lng
      );
    });
  </script>
</body>
</html>
`;
  }, [latitude, longitude, serviceable]);

  return (
    <View style={styles.container}>
      <WebView
        originWhitelist={["*"]}
        source={{ html }}
        javaScriptEnabled
        domStorageEnabled
        onMessage={(event) => {
          try {
            const data = JSON.parse(
              event.nativeEvent.data
            );

            if (
              data.type ===
              "locationSelected"
            ) {
              onLocationSelected(
                Number(data.latitude),
                Number(data.longitude)
              );
            }
          } catch (error) {
            console.error(
              "Leaflet map message error:",
              error
            );
          }
        }}
        style={styles.webview}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
  },

  webview: {
    flex: 1,
    backgroundColor: "#E5E7EB",
  },
});
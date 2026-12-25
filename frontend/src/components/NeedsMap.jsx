import { useEffect, useRef } from 'react';
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet';
import L from 'leaflet';
import { formatDistanceToNow } from 'date-fns';
import { MapPin, Users, AlertCircle, LocateFixed } from 'lucide-react';

const INDIA_CENTER = [20.5937, 78.9629];
const INDIA_ZOOM = 5;

const createIcon = (colorClass, ringClass, isSelected) =>
  L.divIcon({
    className: 'custom-need-marker',
    html: `
      <div class="relative flex items-center justify-center ${isSelected ? 'scale-125' : ''} transition-transform duration-150">
        ${isSelected ? `<span class="absolute w-7 h-7 rounded-full ${ringClass} animate-ping opacity-60"></span>` : ''}
        <div class="w-4 h-4 rounded-full border-2 border-white shadow-lg ${colorClass} ${isSelected ? 'ring-2 ring-offset-1 ring-gray-900' : ''}"></div>
      </div>
    `,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });

const getMarkerIcon = (urgency, isSelected) => {
  if (urgency >= 8) return createIcon('bg-red-500', 'bg-red-400', isSelected);
  if (urgency >= 5) return createIcon('bg-amber-500', 'bg-amber-400', isSelected);
  return createIcon('bg-emerald-500', 'bg-emerald-400', isSelected);
};

const MapController = ({ selectedNeed, mapRef }) => {
  const map = useMap();

  useEffect(() => {
    mapRef.current = map;
    const t = setTimeout(() => map.invalidateSize(), 150);
    return () => clearTimeout(t);
  }, [map, mapRef]);

  useEffect(() => {
    if (
      selectedNeed &&
      selectedNeed.latitude !== null &&
      selectedNeed.latitude !== undefined &&
      selectedNeed.longitude !== null &&
      selectedNeed.longitude !== undefined
    ) {
      map.flyTo([Number(selectedNeed.latitude), Number(selectedNeed.longitude)], 12, {
        duration: 0.7
      });
    }
  }, [selectedNeed, map]);

  return null;
};

const NeedsMap = ({ needs, selectedNeedId, onSelectNeed }) => {
  const mapRef = useRef(null);

  const mappableNeeds = needs.filter(
    (n) => n.latitude !== null && n.latitude !== undefined && n.longitude !== null && n.longitude !== undefined
  );

  const selectedNeed = mappableNeeds.find((n) => n.id === selectedNeedId) || null;

  const handleResetView = () => {
    mapRef.current?.flyTo(INDIA_CENTER, INDIA_ZOOM, { duration: 0.6 });
  };

  return (
    <div className="w-full h-full relative bg-slate-100 dark:bg-slate-900 z-0">
      <MapContainer
        center={INDIA_CENTER}
        zoom={INDIA_ZOOM}
        style={{ width: '100%', height: '100%' }}
        zoomControl={false}
        className="z-0 [&_.leaflet-tile-pane]:dark:invert [&_.leaflet-tile-pane]:dark:hue-rotate-180 [&_.leaflet-tile-pane]:dark:brightness-90 [&_.leaflet-tile-pane]:dark:contrast-90"
      >
        <MapController selectedNeed={selectedNeed} mapRef={mapRef} />
        <ZoomControl position="bottomleft" />
        {/* Free OpenStreetMap tiles — no API key required */}
        <TileLayer
          url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          maxZoom={19}
        />

        {mappableNeeds.map((need) => (
          <Marker
            key={need.id}
            position={[Number(need.latitude), Number(need.longitude)]}
            icon={getMarkerIcon(need.urgency_score, selectedNeedId === need.id)}
            eventHandlers={{
              click: () => onSelectNeed(need.id)
            }}
          >
            <Popup>
              <div className="min-w-[180px] p-0.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-gray-900 capitalize text-sm">{need.category}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                      need.urgency_score >= 8
                        ? 'bg-red-100 text-red-700'
                        : need.urgency_score >= 5
                        ? 'bg-amber-100 text-amber-700'
                        : 'bg-emerald-100 text-emerald-700'
                    }`}
                  >
                    {need.urgency_score}/10
                  </span>
                </div>
                <p className="text-xs text-gray-600 flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0 text-gray-400" />
                  <span className="truncate">{need.location_text || 'Unknown location'}</span>
                </p>
                <div className="flex items-center justify-between text-[11px] text-gray-500 pt-1 border-t border-gray-100">
                  <span className="flex items-center gap-1">
                    <Users className="w-3 h-3" /> {need.people_affected || 0}
                  </span>
                  <span>
                    {need.created_at ? `${formatDistanceToNow(new Date(need.created_at))} ago` : ''}
                  </span>
                </div>
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>

      {/* Top-left floating status pill & Reset View */}
      <div className="absolute top-4 left-4 z-[400] flex items-center gap-2">
        <div className="flex items-center gap-2 bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border border-gray-200/80 dark:border-gray-700/80 shadow-md rounded-xl px-3 py-2">
          <MapPin className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span className="text-xs font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
            {mappableNeeds.length} {mappableNeeds.length === 1 ? 'need' : 'needs'} mapped
          </span>
        </div>

        <button
          onClick={handleResetView}
          className="flex items-center gap-1.5 bg-white/95 dark:bg-gray-900/95 hover:bg-indigo-50 dark:hover:bg-gray-800 backdrop-blur-md border border-gray-200/80 dark:border-gray-700/80 shadow-md rounded-xl px-3 py-2 text-xs font-semibold text-gray-700 dark:text-gray-200 transition"
          title="Reset map to India overview"
        >
          <LocateFixed className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span className="hidden lg:inline">Reset View</span>
        </button>
      </div>

      {/* Bottom-right floating urgency legend */}
      <div className="absolute bottom-6 right-4 z-[400] bg-white/95 dark:bg-gray-900/95 backdrop-blur-md border border-gray-200/80 dark:border-gray-700/80 shadow-md rounded-xl px-3.5 py-2.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-1.5">
          <AlertCircle className="w-3 h-3" /> Urgency
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-gray-700 dark:text-gray-200">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-red-500 ring-2 ring-red-200 dark:ring-red-900" />
            High (8+)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 ring-2 ring-amber-200 dark:ring-amber-900" />
            Med (5–7)
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-emerald-200 dark:ring-emerald-900" />
            Low (1–4)
          </span>
        </div>
      </div>
    </div>
  );
};

export default NeedsMap;

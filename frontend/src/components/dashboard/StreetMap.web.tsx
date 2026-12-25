import { useColors } from "@/services/appTheme";
import { useEffect, useRef, useState } from "react";
import type * as Leaflet from "leaflet";
import type { Pair } from "@/services/navigation";
import type { StreetMapProps } from "./mapTypes";
import "./streetMap.css";

const tiles = process.env.EXPO_PUBLIC_MAP_TILES || "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

export default function StreetMap({latitude,longitude,path,alternatives,alerts,tracking,target,onPin}: StreetMapProps) {
  const colors=useColors();
  const pins = JSON.stringify(alerts.map(a=>[a.latitude,a.longitude,a.id,a.title]));
  const host = useRef<HTMLDivElement>(null);
  const [scene, setScene] = useState<{ L: typeof Leaflet; map: Leaflet.Map }>();
  const [failed, setFailed] = useState(false);
  const follow = useRef(true);
  const origin = useRef({latitude,longitude});
  const callback = useRef(onPin);
  useEffect(() => { callback.current = onPin; }, [onPin]);

  useEffect(() => {
    let alive = true;
    let cleanup: (() => void) | undefined;
    import("leaflet").then(L => {
      if (!alive || !host.current) return;
      const map = L.map(host.current, { zoomControl:false, minZoom:2, maxZoom:19,
        scrollWheelZoom:"center", zoomAnimation:false, attributionControl:false });
      L.control.zoom({position:"bottomright"}).addTo(map);
      L.control.attribution({prefix:false,position:"bottomleft"}).addTo(map);
      const layer = L.tileLayer(tiles, { maxZoom:19, attribution:
        '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · OSRM' });
      layer.on("tileerror",()=>setFailed(true)).on("tileload",()=>setFailed(false)).addTo(map);
      map.on("dragstart",()=>{ follow.current=false; });
      const observer = new ResizeObserver(()=>map.invalidateSize({pan:false}));
      observer.observe(host.current);
      setScene({L,map});
      cleanup = () => { observer.disconnect(); map.remove(); };
    }).catch(()=>setFailed(true));
    return () => { alive=false; cleanup?.(); };
  }, []);

  useEffect(() => {
    if (!scene) return;
    const {L,map} = scene;
    follow.current = !path || tracking;
    if (!path) {
      map.setView([origin.current.latitude,origin.current.longitude],11);
      return;
    }
    const route = L.layerGroup().addTo(map);
    alternatives?.forEach(line=>L.polyline(line,{color:"#889fc9",weight:5}).addTo(route));
    L.polyline(path,{color:"#101b45",weight:10,opacity:1}).addTo(route);
    const ribbon = L.polyline(path,{color:"#61fd9a",weight:5,opacity:1}).addTo(route);
    for (const [i, label] of [[0,"A"],[path.length-1,"B"]] as const) {
      L.marker(path[i], {icon:L.divIcon({className:"rn-end",html:label,iconSize:[28,28]})}).addTo(route);
    }
    if (tracking) map.setView([origin.current.latitude,origin.current.longitude],16);
    else map.fitBounds(ribbon.getBounds(),{padding:[36,44],maxZoom:16});
    return () => { route.remove(); };
  },[scene,path,tracking,alternatives]);

  useEffect(() => {
    if (!scene) return;
    const {L,map} = scene;
    const pos: Pair = [latitude,longitude];
    const dot = L.marker(pos,{interactive:false,icon:L.divIcon({className:"rn-gps",iconSize:[19,19]})}).addTo(map);
    if (follow.current) map.panTo(pos,{animate:false});
    return () => { dot.remove(); };
  },[scene,latitude,longitude,tracking,path]);

  const focusId = target?.id, focusLat = target?.latitude, focusLon = target?.longitude, zoom = target?.zoom;
  useEffect(()=>{
    if (!scene || focusId == null || focusLat == null || focusLon == null || !zoom) return;
    follow.current = zoom === 16;
    scene.map.setView([focusLat,focusLon],zoom);
  },[scene,focusId,focusLat,focusLon,zoom]);

  useEffect(()=>{
    if (!scene) return;
    const {L,map} = scene;
    const markers = L.layerGroup().addTo(map);
    const items: [number,number,string,string][] = JSON.parse(pins);
    items.forEach(([lat,lon,id,title],i)=>{
      const icon = L.divIcon({className:"rn-hazard",html:String(i+1),iconSize:[29,29]});
      L.marker([lat,lon],{icon,title,zIndexOffset:500}).on("click",()=>void callback.current(id)).addTo(markers);
    });
    return ()=>{ markers.remove(); };
  },[scene,pins]);

  return <div style={{height:"100%",width:"100%",position:"relative",isolation:"isolate",background:colors.background}}>
    <style>{`
      .rn-street.leaflet-container{background:${colors.background};font-family:system-ui,sans-serif}
      .rn-street .leaflet-tile-pane{filter:${colors.light?"none":"invert(1) hue-rotate(255deg) saturate(.92) brightness(1.5) contrast(.89)"}}
      .rn-street .leaflet-bar a{background:${colors.surface};color:${colors.text};border-color:${colors.border};width:40px;height:40px;line-height:40px}
      .rn-street .leaflet-bar{border-radius:16px;overflow:hidden;border:1px solid ${colors.border}}
      .rn-street .leaflet-control-attribution{background:${colors.surface};color:${colors.textSecondary};font-size:10px}
      .rn-street .leaflet-control-attribution a{color:${colors.highlight}}
      .rn-street .rn-hazard,.rn-street .rn-end,.rn-street .rn-gps{
        display:grid;place-items:center;color:#180f21;font-size:14px;font-weight:bold;
        background:#ffad47;border:2px solid #fff;border-radius:50%;box-sizing:border-box;box-shadow:0 2px 8px #03082199}
      .rn-street .rn-end{background:#65ffa0;border-radius:9px}
      .rn-street .rn-gps{background:#3478ff;box-shadow:0 0 0 10px #337bff55}
    `}</style>
    <div ref={host} className="rn-street" style={{height:"100%",width:"100%"}}/>
    {failed && <div style={{position:"absolute",top:8,left:8,zIndex:1000,background:colors.background,padding:8,color:colors.text}}>Street tiles unavailable</div>}
  </div>;
}

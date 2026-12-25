import { useColors } from "@/services/appTheme";
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Platform, StyleSheet, Text, View } from "react-native";
import { isRunningInExpoGo } from "expo";
import Constants from "expo-constants";
import MapView, { Marker, Polyline, type MapStyleElement } from "react-native-maps";
import type { Point } from "@/services/navigation";
import type { StreetMapProps } from "./mapTypes";

const night: MapStyleElement[] = [
  { elementType:"geometry", stylers:[{color:"#142439"}] },
  { elementType:"labels.text.fill", stylers:[{color:"#d7e6f6"}] },
  { elementType:"labels.text.stroke", stylers:[{color:"#101a31"}] },
  { featureType:"road", elementType:"geometry", stylers:[{color:"#435979"}] },
  { featureType:"road.highway", elementType:"geometry", stylers:[{color:"#52828a"}] },
  { featureType:"poi.park", elementType:"geometry", stylers:[{color:"#183f3e"}] },
  { featureType:"water", elementType:"geometry", stylers:[{color:"#08152d"}] },
];

const HazardPin = memo(function HazardPin({latitude, longitude, title, id, number, onPin}:
  Point & {title:string; id:string; number:number; onPin:StreetMapProps["onPin"]}) {
  return <Marker coordinate={{latitude,longitude}} anchor={{x:.5,y:.5}} zIndex={3}
    accessibilityLabel={number + ". " + title} onPress={()=>onPin(id)} tracksViewChanges={false}>
    <View style={s.pin} collapsable={false}><Text style={s.label}>{number}</Text></View>
  </Marker>;
});

function region(center:Point, delta:number) {
  return {latitude:center.latitude,longitude:center.longitude,latitudeDelta:delta,longitudeDelta:delta};
}

export default function StreetMap(props:StreetMapProps) {
  const colors=useColors();
  if (Platform.OS==="android" && !isRunningInExpoGo() &&
      !Constants.expoConfig?.extra?.androidMapsConfigured) {
    return <View style={s.unavailable}><Text style={[s.message,{color:colors.text}]}>
      This custom Android build needs Google Maps credentials. Scan the project QR code in Expo Go, or rebuild with GOOGLE_MAPS_API_KEY.
    </Text></View>;
  }
  return <NativeMap {...props}/>;
}

function NativeMap({latitude,longitude,path,alternatives,alerts,tracking,target,onPin}:StreetMapProps) {
  const colors = useColors();
  const map = useRef<MapView>(null);
  const [ready, setReady] = useState(false);
  const follow = useRef(true);
  const point = useMemo(()=>({latitude,longitude}),[latitude,longitude]);
  const latest = useRef(point);
  useEffect(()=>{latest.current=point;},[point]);
  const coordinates = useMemo(()=>path?.map(([lat,lon])=>({latitude:lat,longitude:lon})),[path]);
  const otherLines=useMemo(()=>alternatives?.map(line=>line.map(([latitude,longitude])=>({latitude,longitude}))),[alternatives]);
  const [initial] = useState(()=>region(point,tracking ? .006 : .105));

  // Only reset zoom on a route or mode change. The live feed updates once a second.
  useEffect(()=>{
    if (!ready) return;
    follow.current = !coordinates || tracking;
    if (coordinates && !tracking) {
      map.current?.fitToCoordinates(coordinates,{
        edgePadding:{top:42,left:40,right:40,bottom:52},animated:false,
      });
    } else {
      map.current?.animateToRegion(region(latest.current,tracking ? .006 : .105),0);
    }
  },[ready,coordinates,tracking]);

  useEffect(()=>{
    if (ready && follow.current) map.current?.animateCamera({center:point},{duration:350});
  },[ready,point]);

  useEffect(()=>{
    if (!ready || !target) return;
    follow.current = target.zoom===16;
    map.current?.animateToRegion(region(follow.current ? latest.current : target,follow.current ? .006 : .003),300);
  },[ready,target]);

  return <MapView ref={map} style={s.map} initialRegion={initial} userInterfaceStyle={colors.light?"light":"dark"}
    customMapStyle={Platform.OS==="android" && !colors.light ? night : undefined}
    onMapReady={()=>setReady(true)} onPanDrag={()=>{follow.current=false;}}
    zoomControlEnabled zoomEnabled scrollEnabled rotateEnabled={false} pitchEnabled={false}
    toolbarEnabled={false} moveOnMarkerPress={false} showsMyLocationButton={false}
    loadingEnabled loadingBackgroundColor="#101931" loadingIndicatorColor="#78ffa0">
    {otherLines?.map((line,i)=><Polyline key={i} coordinates={line} strokeWidth={5} strokeColor="#889fc9"/>)}
    {coordinates && <Polyline zIndex={2} coordinates={coordinates} strokeWidth={6} strokeColor="#61fd9a"/>}
    {coordinates && <Marker coordinate={coordinates[0]} title="Start" pinColor="#4fc7ff"/>}
    {coordinates && <Marker coordinate={coordinates[coordinates.length-1]} title="Destination" pinColor="#69ea93"/>}
    <Marker coordinate={point} anchor={{x:.5,y:.5}} zIndex={2} tracksViewChanges={false}
      accessibilityLabel="Current location">
      <View style={s.dot} collapsable={false}/>
    </Marker>
    {alerts.map((a,i)=><HazardPin key={a.id+":"+i} id={a.id} number={i+1} title={a.title}
      latitude={a.latitude} longitude={a.longitude} onPin={onPin}/>)}
  </MapView>;
}

const s=StyleSheet.create({
  map:{width:"100%",height:"100%"},
  unavailable:{flex:1,justifyContent:"center",padding:20},
  message:{fontSize:15,textAlign:"center"},
  dot:{width:20,height:20,borderRadius:10,borderWidth:3,borderColor:"white",backgroundColor:"#3478ff"},
  pin:{height:32,minWidth:32,paddingHorizontal:4,borderRadius:16,borderWidth:2,borderColor:"white",
    backgroundColor:"#ffad47",alignItems:"center",justifyContent:"center"},
  label:{fontSize:14,fontWeight:"800",color:"#121830"},
});

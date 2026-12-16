import { useCallback, useEffect, useState } from "react";
import { AppState, Platform } from "react-native";
import * as Location from "expo-location";

export type Fix = { latitude: number; longitude: number; accuracy: number | null };
type Status = "checking" | "permission" | "off" | "unavailable" | "ready";
const web = Platform.OS === "web";

export async function allowLocation() {
  if (web) {
    if (!navigator.geolocation) return false;
    return new Promise<boolean>(resolve => {
      navigator.geolocation.getCurrentPosition(() => resolve(true), () => resolve(false),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 5000 });
    });
  }
  return (await Location.requestForegroundPermissionsAsync()).granted;
}

export function usePosition(locked: boolean) {
  const [status, setStatus] = useState<Status>("checking");
  const [point, setPoint] = useState<Fix>();
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(AppState.currentState !== "background");

  useEffect(() => {
    const sub = AppState.addEventListener("change", state => {
      setActive(state === "active");
      if (state !== "active") {
        setStatus("checking");
        setPoint(undefined);
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!active || locked) return;
    let alive = true, checking = false, watching = false;
    let stop: (() => void) | undefined;
    let watchdog: ReturnType<typeof setTimeout>;
    let generation = 0;
    function clear() {
      generation++;
      clearTimeout(watchdog);
      stop?.();
      stop = undefined;
      watching = false;
    }
    function block(reason: Status) {
      clear();
      setPoint(undefined);
      setStatus(reason);
    }
    async function check() {
      if (!alive || checking) return;
      checking = true;
      try {
        if (web) {
          if (!navigator.geolocation) return block("unavailable");
          const permission = await navigator.permissions?.query({ name: "geolocation" }).catch(() => null);
          if (!alive) return;
          if (permission && permission.state !== "granted") return block("permission");
        } else {
          const [permission, enabled] = await Promise.all([
            Location.getForegroundPermissionsAsync(), Location.hasServicesEnabledAsync(),
          ]);
          if (!alive) return;
          if (!enabled) return block("off");
          if (!permission.granted) return block("permission");
        }
        if (watching) return;
        watching = true;
        const current = ++generation;
        const valid = () => alive && generation === current;
        const fail = () => { if (valid()) block("unavailable"); };
        const accept = ({ latitude, longitude, accuracy }: Fix) => {
          if (!valid()) return;
          clearTimeout(watchdog);
          setPoint({ latitude, longitude, accuracy });
          setStatus("ready");
        };
        watchdog = setTimeout(fail, 22000);
        if (web) {
          const id = navigator.geolocation.watchPosition(p => accept(p.coords), fail,
            { enableHighAccuracy:true, maximumAge:5000, timeout:20000 });
          stop = () => navigator.geolocation.clearWatch(id);
        } else {
          const sub = await Location.watchPositionAsync({
            accuracy: Location.Accuracy.High, timeInterval: 5000, distanceInterval: 5,
            mayShowUserSettingsDialog: false,
          }, p => accept(p.coords), fail);
          if (valid()) stop = () => sub.remove();
          else sub.remove();
        }
      } catch {
        if (alive) block("unavailable");
      } finally { checking = false; }
    }
    void check();
    const timer = setInterval(check, 3000);
    return () => { alive = false; clearInterval(timer); clear(); };
  }, [active, locked, attempt]);

  const retry = useCallback(async () => {
    setStatus("checking");
    try {
      if (status === "permission" || web) {
        if (!await allowLocation()) {
          setStatus("permission");
          return;
        }
      } else if (Platform.OS === "android" && status === "off") {
        await Location.enableNetworkProviderAsync();
      }
    } catch { setStatus("unavailable"); }
    finally { setAttempt(n => n + 1); }
  }, [status]);
  return { active, status, point, retry };
}

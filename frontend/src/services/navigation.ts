export type Point = { latitude: number; longitude: number };
export type Place = Point & { name: string };
export type Pair = [number, number];
type Step = {
  index: number; kind: string; modifier: string; road: string; exit: number | null; seconds: number;
};
export type Route = {
  key: string; summary?: string; meters: number; seconds: number; path: Pair[]; steps: Step[];
};

export function instruction(step: Step) {
  const { kind, modifier, exit, road } = step;
  const side = modifier.includes("left") ? "left" : modifier.includes("right") ? "right" : "";
  const onto = road ? " onto " + road : "";
  if (kind === "arrive") return "Arrive at destination" + (side ? " on the " + side : "");
  if (kind === "depart") return road ? "Start on " + road : "Start driving";
  if (modifier === "uturn") return "Make a U-turn" + onto;
  if (kind.startsWith("exit ")) return "Exit the roundabout" + onto;
  if (kind.includes("roundabout") || kind === "rotary")
    return (exit ? "At the roundabout take exit " + exit : "Enter the roundabout") + onto;
  if (kind === "fork") return (side ? "Keep " + side : "Continue straight") + onto;
  if (kind === "merge") return "Merge" + (side ? " " + side : "") + onto;
  if (kind.endsWith("ramp")) return (kind === "off ramp" ? "Take the exit" : "Take the ramp") +
    (side ? " on the " + side : "") + onto;
  if (side) {
    if (modifier.startsWith("slight")) return "Bear " + side + onto;
    return "Turn " + modifier + onto;
  }
  return "Continue straight" + (road ? " on " + road : "");
}

export function prepare(route: Route) {
  const { path, meters } = route;
  const cumulative = [0];
  for (let i = 1; i < path.length; i++) {
    const [a,b] = path[i-1], [c,d] = path[i];
    cumulative.push(cumulative[i-1] + 111195 * Math.hypot(c-a, (d-b)*Math.cos((a+c)*Math.PI/360)));
  }
  const scale = meters / cumulative[cumulative.length-1];
  const at = cumulative.map(x => x * scale);
  const turns = route.steps.map(step => ({...step, at: at[step.index], text: instruction(step)}));
  return {...route, at, turns};
}

export type Trip = ReturnType<typeof prepare>;

// Project GPS onto segments. At crossings, prefer the current stretch of road.
export function locate(trip: Trip, point: Point, previous?: number) {
  const { path, at } = trip;
  const lat = point.latitude, lon = point.longitude;
  const xScale = 111195 * Math.cos(lat * Math.PI/180);
  let gap = Infinity, progress = 0, best = Infinity;
  for (let i = 1; i < path.length; i++) {
    const [a,b] = path[i-1], [c,d] = path[i];
    if (lat < Math.min(a,c)-.002 || lat > Math.max(a,c)+.002) continue;
    const x = (lon-b)*xScale, y = (lat-a)*111195;
    const dx = (d-b)*xScale, dy = (c-a)*111195;
    const f = Math.max(0, Math.min(1, (x*dx+y*dy)/(dx*dx+dy*dy || 1)));
    const distance = Math.hypot(x-dx*f,y-dy*f);
    const along = at[i-1]+f*(at[i]-at[i-1]);
    const penalty = previous == null ? 0 : Math.min(32, Math.abs(along-previous)*.025);
    if (distance + penalty < best) {
      best = distance + penalty;
      progress = along;
      gap = distance;
    }
  }
  return { gap, progress };
}

export function guidance(trip: Trip, progress: number) {
  const { turns, meters } = trip;
  const index = turns.findIndex((step,i) => i > 0 && step.at > progress);
  const next = turns[index < 0 ? turns.length-1 : index];
  const seconds = turns.reduce((sum, step, i) => {
    const end = turns[i+1]?.at ?? meters;
    return sum + step.seconds * Math.max(0, Math.min(1, (end-progress)/(end-step.at || 1)));
  },0);
  return { next, remaining: Math.max(0, Math.round(meters-progress)), seconds,
    distance: Math.max(0, Math.round(next.at-progress)), arrived: meters-progress <= 20 };
}

export function duration(seconds: number) {
  const mins = Math.ceil(seconds/60);
  return mins < 60 ? mins + " min" : Math.floor(mins/60) + " h " + mins%60 + " min";
}

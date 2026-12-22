import type { Pair, Point } from "@/services/navigation";

export type StreetMapProps = Point & {
  path?: Pair[];
  alternatives?: Pair[][];
  alerts: (Point & { id: string; title: string })[];
  tracking: boolean;
  target?: Point & { zoom: number; id: number };
  onPin: (id: string) => void;
};

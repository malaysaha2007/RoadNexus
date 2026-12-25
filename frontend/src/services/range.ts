export function formatRange(meters:number,units:string) {
  if(units==="Imperial") return meters<161?Math.round(meters*3.28084)+" ft":(meters/1609.344).toFixed(1)+" mi";
  return meters<1000?meters+" m":Number((meters/1000).toFixed(1))+" km";
}

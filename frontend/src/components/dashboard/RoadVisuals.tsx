import { useColors } from "@/services/appTheme";
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import Svg, { Circle, Path, Text as Label } from "react-native-svg";
import type { Peer } from "@/services/road";


const compass=["N","NE","E","SE","S","SW","W","NW"];
export const direction=(degrees:number)=>compass[Math.round(degrees/45)%8];

export function Radar({running,peers}:{running:boolean;peers:Peer[]}) {
  const COLORS = useColors();
  const [spin]=useState(()=>new Animated.Value(0));
  const [sector,setSector]=useState<number>();
  useEffect(()=>{
    if (!running) return;
    const loop=Animated.loop(Animated.timing(spin,{toValue:1,duration:4200,easing:Easing.linear,useNativeDriver:true,isInteraction:false}));
    loop.start();
    return ()=>loop.stop();
  },[spin,running]);
  const visible=peers.filter(p=>sector===undefined || p.sector===sector);
  const closest=Math.min(...visible.map(p=>p.band));
  return <View style={{alignItems:"center",gap:6}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Radar. Tap a compass direction to filter, or the centre to reset."
      onPress={({nativeEvent:e})=>{
        const x=e.locationX-76,y=76-e.locationY;
        setSector(Math.hypot(x,y)<16 ? undefined : (Math.round(Math.atan2(x,y)*4/Math.PI)+8)%8);
      }} style={{width:152,height:152}}>
      <View pointerEvents="none">
        <Svg width={152} height={152}>
          {[58,46,34,22,10].map(r=><Circle key={r} cx={76} cy={76} r={r} stroke={COLORS.tint} fill="#163d5230"/>)}
          <Path d="M18 76H134M76 18V134M35 35L117 117M35 117L117 35" stroke={COLORS.surfaceLight} strokeDasharray="2 4"/>
          {compass.map((label,i)=><Label key={label} x={76+69*Math.sin(i*Math.PI/4)} y={79-69*Math.cos(i*Math.PI/4)}
            fill={sector===i?COLORS.green:COLORS.textSecondary} textAnchor="middle" fontSize={10}>{label}</Label>)}
          {visible.map((p,i)=><Circle key={i} cx={76+11*p.band*Math.sin(p.sector*Math.PI/4)}
            cy={76-11*p.band*Math.cos(p.sector*Math.PI/4)} r={4} fill={COLORS.green}/>)}
          <Path d="M76 69L82 82L76 79L70 82Z" fill={COLORS.text}/>
        </Svg>
        {running && <Animated.View style={{position:"absolute",width:152,height:152,transform:[{rotate:spin.interpolate({inputRange:[0,1],outputRange:["0deg","360deg"]})}]}}>
          <Svg width={152} height={152}><Path d="M76 76L49 25A58 58 0 0 1 76 18Z" fill="#58eac429"/><Path d="M76 76V18" stroke={COLORS.green}/></Svg>
        </Animated.View>}
      </View>
    </Pressable>
    <Pressable onPress={()=>setSector(undefined)}><Text style={{color:COLORS.green,fontSize:13,fontWeight:"600"}}>
      {sector===undefined?"All directions":compass[sector]} · {visible.length}{visible.length?" · nearest "+(closest-1)+"–"+closest+" km":""}
    </Text></Pressable>
  </View>;
}

const Ring=Animated.createAnimatedComponent(Circle);
export function Gauge({score}:{score:number|null}) {
  const COLORS = useColors();
  const [value]=useState(()=>new Animated.Value(0));
  useEffect(()=>{
    const anim=Animated.timing(value,{toValue:score??0,duration:650,easing:Easing.out(Easing.cubic),useNativeDriver:false,isInteraction:false});
    anim.start();return ()=>anim.stop();
  },[score,value]);
  const length=2*Math.PI*48;
  return <Svg width={118} height={118} viewBox="0 0 120 120">
    <Circle cx={60} cy={60} r={48} stroke={COLORS.surfaceLight} strokeWidth={9} fill="none"/>
    <Ring cx={60} cy={60} r={48} stroke={score===null?"transparent":score<60?COLORS.red:COLORS.orange}
      strokeWidth={9} strokeLinecap="round" fill="none" transform="rotate(-90 60 60)"
      strokeDasharray={[length,length]} strokeDashoffset={value.interpolate({inputRange:[0,100],outputRange:[length,0]})}/>
    <Label x={60} y={66} fill={COLORS.text} textAnchor="middle" fontWeight="bold" fontSize={34}>{score??"—"}</Label>
    <Label x={60} y={84} fill={COLORS.textSecondary} textAnchor="middle" fontSize={12}>/ 100</Label>
  </Svg>;
}

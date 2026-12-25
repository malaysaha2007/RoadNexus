import { useColors } from "@/services/appTheme";
import { Image, Pressable, Text, View } from "react-native";
import * as Picker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import { Ionicons } from "@expo/vector-icons";
import { type Profile, suggestedName } from "../../types/profile";
import { Field, LinkButton, useFormStyles } from "./FormUI";

type Props = {
  profile: Profile;
  update: (patch:Partial<Profile>) => void;
  step: number;
  editing: boolean;
  same: boolean;
  toggleSame: () => void;
  run: (action:()=>Promise<void>) => void;
};

export function EmailField({value, change, locked}: {value:string; change:(value:string)=>void; locked?:boolean}) {
  return <Field label="Personal email" icon="mail-outline" placeholder="you@gmail.com"
    autoComplete="email" keyboardType="email-address" editable={!locked} maxLength={254}
    value={value} onChangeText={v=>change(v.trim().toLowerCase())}/>;
}

const digits = (v:string) => v.replace(/\D/g,"").replace(/^91(?=\d{10}$)/,"").slice(0,10);

export default function ProfileFields({profile:p, update, step, editing, same, toggleSame, run}:Props) {
  const COLORS = useColors();
  const s = useFormStyles();
  async function photo() {
    const result = await Picker.launchImageLibraryAsync({mediaTypes:["images"], allowsEditing:true, aspect:[1,1]});
    if (result.canceled) return;
    const asset = result.assets[0];
    const image = ImageManipulator.manipulate(asset.uri);
    const side = Math.min(asset.width, asset.height);
    if (side) image.crop({originX: Math.floor((asset.width-side)/2),originY: Math.floor((asset.height-side)/2),width:side,height:side});
    const rendered = await image.resize({width:384,height:384}).renderAsync();
    const saved = await rendered.saveAsync({compress:0.78,format:SaveFormat.JPEG,base64:true});
    if (!saved.base64 || saved.base64.length > 500000) throw new Error("Please choose a smaller photo.");
    update({photo:saved.base64});
  }

  if (step === 0) return <>
    <View style={s.row}>
      <Pressable accessibilityRole="button" accessibilityLabel="Choose profile photo" onPress={()=>run(photo)} style={s.avatar}>
        {p.photo ? <Image source={{uri:"data:image/jpeg;base64,"+p.photo}} style={s.avatar}/> :
          <Ionicons name="camera-outline" size={28} color={COLORS.cyan}/>}
      </Pressable>
      <View style={{flex:1,alignItems:"flex-start"}}>
        <LinkButton title={p.photo ? "Change photo" : "Add profile photo"} onPress={()=>run(photo)}/>
        {!p.photo && <Text style={s.copy}>Optional</Text>}
      </View>
      {!!p.photo && <LinkButton title="Remove" onPress={()=>update({photo:""})}/>}
    </View>
    <EmailField value={p.email} locked={editing} change={email => update({email,
      name:p.name === suggestedName(p.email) || !p.name ? suggestedName(email) : p.name})}/>
    <Field label="Full name" icon="person-outline" autoCapitalize="words" autoComplete="name"
      value={p.name} maxLength={80} placeholder="Your full name" onChangeText={name=>update({name})}/>
    <Field label="Personal phone (+91)" icon="call-outline" keyboardType="phone-pad" autoComplete="tel"
      value={p.phone} placeholder="10-digit mobile number" onChangeText={v=>update({phone:digits(v)})}/>
  </>;

  if (step === 1) return <>
    {p.contacts.map((contact,i) => {
      const change = (phone:string, email:string) => update({contacts:p.contacts.map((c,j)=>j===i ? {...c,phone,email}:c)});
      return <View style={s.box} key={i}>
        <View style={[s.row,{justifyContent:"space-between"}]}>
          <Text style={s.hint}>{i===0 ? "PRIMARY CONTACT" : "CONTACT " + (i+1)}</Text>
          {i>0 && <LinkButton title="Remove" onPress={()=>update({contacts:p.contacts.filter((_,j)=>j!==i)})}/>}
        </View>
        <Field label="Contact name (optional)" icon="person-outline" autoCapitalize="words" maxLength={80}
          value={contact.name ?? ""} placeholder="Family member or friend"
          onChangeText={name=>update({contacts:p.contacts.map((c,j)=>j===i ? {...c,name}:c)})}/>
        <Field label="Emergency phone (+91)" icon="call-outline" keyboardType="phone-pad" value={contact.phone}
          placeholder="10-digit mobile number" onChangeText={v=>change(digits(v),contact.email)}/>
        <Field label="Emergency email" icon="mail-outline" keyboardType="email-address" maxLength={254}
          value={contact.email} placeholder="contact@example.com" onChangeText={v=>change(contact.phone,v.trim().toLowerCase())}/>
      </View>;
    })}
    {p.contacts.length < 5 && <LinkButton title={"+ Add emergency contact (" + p.contacts.length + "/5)"}
      onPress={()=>update({contacts:[...p.contacts,{phone:"",email:""}]})}/>}
  </>;

  if (step === 2) return <>
    <Text style={s.label}>Vehicle type</Text>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
      {["Car","Motorcycle","Scooter","Truck","Bus","Other"].map(type=>{
        const selected = p.vehicleType===type;
        return <Pressable key={type} accessibilityRole="radio" accessibilityState={{checked:selected}}
          style={[s.chip,selected && {backgroundColor:COLORS.tint,borderColor:COLORS.cyan}]}
          onPress={()=>update({vehicleType:type})}><Text style={selected?s.link:s.label}>{type}</Text></Pressable>;
      })}
    </View>
    <Field label="Vehicle name" icon="car-sport-outline" placeholder="Honda City" autoCapitalize="words"
      value={p.vehicleName} maxLength={80} onChangeText={vehicleName=>update({vehicleName})}/>
    <Field label="Registration number" icon="card-outline" placeholder="MP 20 AB 1234" autoCapitalize="characters"
      value={p.vehicleNumber} maxLength={24} onChangeText={v=>update({vehicleNumber:v.toUpperCase()})}/>
    <Field label="Vehicle color" icon="color-palette-outline" placeholder="Pearl white" autoCapitalize="words"
      value={p.vehicleColor} maxLength={40} onChangeText={vehicleColor=>update({vehicleColor})}/>
  </>;

  return <>
    <Field label="Permanent address" icon="home-outline" multiline maxLength={400} autoCapitalize="sentences"
      placeholder="Street, city, state and PIN code" value={p.permanentAddress} onChangeText={permanentAddress=>update({permanentAddress})}/>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:same}} onPress={toggleSame} style={[s.row,{minHeight:44}]}>
      <Ionicons name={same?"checkbox":"square-outline"} size={23} color={COLORS.cyan}/>
      <Text style={[s.label,{flex:1}]}>Temporary address is the same</Text>
    </Pressable>
    {!same && <Field label="Temporary address" icon="location-outline" multiline maxLength={400} autoCapitalize="sentences"
      placeholder="Where you currently live" value={p.temporaryAddress} onChangeText={temporaryAddress=>update({temporaryAddress})}/>}
  </>;
}

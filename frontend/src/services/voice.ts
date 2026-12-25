export function speechOptions(language:string,speed:string) {
  return {
    language: language==="Hindi"?"hi-IN":language==="Bengali"?"bn-IN":"en-IN",
    rate: speed==="Slow"?0.75:speed==="Fast"?1.25:1,
  };
}

const names:Record<string,[string,string]>={
  Pothole:["गड्ढा","গর্ত"], Accident:["दुर्घटना","দুর্ঘটনা"],
  Roadblock:["सड़क पर रुकावट","রাস্তা বন্ধ"], Debris:["मलबा","ধ্বংসাবশেষ"],
  "Traffic Jam":["ट्रैफिक जाम","যানজট"], "Vehicle Breakdown":["खराब वाहन","বিকল গাড়ি"],
  "Fire / Smoke":["आग या धुआँ","আগুন বা ধোঁয়া"],
};

export function hazardPhrase(language:string,title:string,meters:number,ahead=true) {
  const name=names[title];
  if(language==="Hindi") return `सावधान! ${meters} मीटर ${ahead?"आगे":"दूर"} ${name?.[0]??"खतरा"} होने की सूचना मिली है।`;
  if(language==="Bengali") return `সাবধান! ${meters} মিটার ${ahead?"সামনে":"দূরে"} ${name?.[1]??"বিপদ"} থাকার খবর পাওয়া গেছে।`;
  return `Caution! ${title} reported ${meters} metres ${ahead?"ahead":"away"}.`;
}

// Domain 5 (Children) SOP-field probe: confirms the new always-on structural reads populate
// across movable/fixed/dual ascendants, and that NO client-facing string ever carries a
// denial / infertility / clinical-diagnosis word. Engine untouched (temp shim copy).
import fs from "node:fs";
const ROOT="/home/claude/astro-indicators";
let src=fs.readFileSync(ROOT+"/functions/api/analyze.js","utf8");
src+="\nexport { buildDomainFacts, V_SIGNS };\n";
const shim=ROOT+"/functions/api/_childsop_shim.mjs"; fs.writeFileSync(shim,src);
const E=await import(shim+"?t="+Date.now());
const { buildDomainFacts }=E; const S=E.V_SIGNS; const lon=(sg,d)=>S.indexOf(sg)*30+d;
const VIM=[["Ketu",7],["Venus",20],["Sun",6],["Moon",10],["Mars",7],["Rahu",18],["Jupiter",16],["Saturn",19],["Mercury",17]];
function navSign(L){ const s=Math.floor(L/30), d=L%30, n=Math.floor(d/(10/3)); return ([0,9,6,3][s%4]+n)%12; }
function d9HousesFrom(deg){ const li=navSign(deg.__asc); const h={}; for(const p of Object.keys(deg)){ if(p==="__asc")continue; const x=((navSign(deg[p])-li+12)%12)+1; (h[x]=h[x]||[]).push(p);} return {houses:h,lagnaSign:S[li]}; }
function genDashas(moonLon,birthY){ const li=Math.floor(moonLon/(360/27))%9; const order=[]; for(let i=0;i<9;i++)order.push(VIM[(li+i)%9]);
  const out=[]; let cur=new Date(birthY+"-01-01").getTime(); const yr=365.25*864e5;
  for(const[lord,years]of order){ const s=cur,e=cur+years*yr; const AD=[]; let a=s;
    for(let j=0;j<9;j++){ const[al,ay]=VIM[(VIM.findIndex(v=>v[0]===lord)+j)%9]; const dur=years*ay/120*yr; AD.push({lord:al,startDate:new Date(a).toISOString().slice(0,10),endDate:new Date(a+dur).toISOString().slice(0,10)}); a+=dur; }
    out.push({lord,startDate:new Date(s).toISOString().slice(0,10),endDate:new Date(e).toISOString().slice(0,10),antarDasas:AD}); cur=e; }
  return out; }
function facts(lagna,deg,retro,birthY,gender){ const d={...deg,__asc:lon(lagna,10)}; const d9=d9HousesFrom(d); const dashas=genDashas(d.Moon,birthY);
  const seven=["Sun","Moon","Mars","Mercury","Jupiter","Venus","Saturn"]; const srt=seven.map(p=>[p,deg[p]%30]).sort((a,b)=>b[1]-a[1]);
  const ck={karakas:[{role:"Atmakaraka",planet:srt[0][0]},{role:"Amatyakaraka",planet:srt[1][0]},{role:"Darakaraka",planet:srt[6][0]}]};
  return buildDomainFacts("children",deg,lagna,d9.houses,d9.lagnaSign,ck,dashas,birthY+"-01-01",lon(lagna,10),retro,gender,""); }

const strings=(o,a=[])=>{ if(o==null)return a; if(typeof o==="string"){a.push(o);return a;} if(Array.isArray(o)){for(const x of o)strings(x,a);return a;} if(typeof o==="object"){for(const k of Object.keys(o))strings(o[k],a);return a;} return a; };
const FORBIDDEN=/\b(infertil|childless|sterile|cannot have children|will not have children|denial of children|no children|barren(?! sign)|disorder|diagnos|autis|retard|disab|special needs|neurodiverg)\b/i;

// movable (Aries), fixed (Leo), dual (Pisces) + a couple of delay-leaning charts
const charts=[
  ["Aries",{Sun:lon("Leo",12),Moon:lon("Sagittarius",8),Mars:lon("Aries",20),Mercury:lon("Leo",3),Jupiter:lon("Leo",24),Venus:lon("Cancer",6),Saturn:lon("Leo",5),Rahu:lon("Gemini",10),Ketu:lon("Sagittarius",10)},{},"1980","female"],
  ["Leo",{Sun:lon("Aries",10),Moon:lon("Capricorn",24),Mars:lon("Pisces",17),Mercury:lon("Pisces",9),Jupiter:lon("Sagittarius",15),Venus:lon("Pisces",3),Saturn:lon("Sagittarius",15),Rahu:lon("Leo",20),Ketu:lon("Aquarius",20)},{Saturn:true},"1979","male"],
  ["Pisces",{Sun:lon("Scorpio",4),Moon:lon("Pisces",5),Mars:lon("Cancer",15),Mercury:lon("Scorpio",22),Jupiter:lon("Gemini",12),Venus:lon("Libra",19),Saturn:lon("Cancer",7),Rahu:lon("Virgo",19),Ketu:lon("Pisces",19)},{Jupiter:true},"1977","female"],
  // delay-leaning: Saturn on the 5th (barren context) with Jupiter available
  ["Gemini",{Sun:lon("Libra",8),Moon:lon("Aries",10),Mars:lon("Virgo",4),Mercury:lon("Libra",23),Jupiter:lon("Pisces",12),Venus:lon("Virgo",1),Saturn:lon("Libra",20),Rahu:lon("Aquarius",5),Ketu:lon("Leo",5)},{Saturn:true},"1983","female"],
];
let forbidden=0, populated={d9Maturation:0,ninthBhagyam:0,delayVsDenial:0,starLordGate:0,d7Analysis:0,childDrivers:0}, n=0;
for(const [lag,deg,retro,by,g] of charts){
  const f=facts(lag,{...deg},retro,by,g); n++;
  const cd=f.flags&&f.flags.childrenDepth;
  if(!cd){ console.log(lag+": childrenDepth ABSENT"); continue; }
  for(const k of Object.keys(populated)){ if(cd[k]!=null && (!Array.isArray(cd[k])||cd[k].length)) populated[k]++; }
  // scan ALL client-facing strings (everything except flags.childTemperamentOwner, the owner-gated raw layer)
  const client={...f}; // full facts object is what feeds the client+owner prompts; owner-only is a separate flag
  const ownerRaw=f.flags&&f.flags.childTemperamentOwner;
  const scanObj=JSON.parse(JSON.stringify(f));
  if(scanObj.flags) delete scanObj.flags.childTemperamentOwner; // exclude owner-only raw layer from client scan
  for(const s of strings(scanObj)){ if(FORBIDDEN.test(s)){ forbidden++; console.log("  FORBIDDEN ["+lag+"]: "+s.slice(0,110)); } }
  console.log(`${lag.padEnd(9)} delayVsDenial=${cd.delayVsDenial?('delayed/'+(cd.delayVsDenial.supported?'supported':'watch')):'none'}  d9=${cd.d9Maturation&&cd.d9Maturation.dir}  9thBhagyam=${cd.ninthBhagyam&&cd.ninthBhagyam.supportive}  starGate=${cd.starLordGate&&cd.starLordGate.stable}  drivers=[${(cd.childDrivers||[]).join(',')}]  d7Lagna=${cd.d7Analysis&&cd.d7Analysis.d7Lagna}`);
}
console.log("\nPOPULATION over "+n+" charts:", JSON.stringify(populated));
console.log("FORBIDDEN (denial/clinical) in client-facing strings:", forbidden, forbidden===0?"✓ CLEAN":"✗ FAIL");
fs.unlinkSync(shim);

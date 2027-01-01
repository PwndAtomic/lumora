/* Optional authored content. Never transfer review/account data with the content. */
(function(){
 const section=v=>typeof v==='string'&&v.trim().length<=160?v.trim():'';
 const quiz=v=>{
  if(!v||typeof v!=='object'||typeof v.question!=='string'||!v.question.trim()||v.question.length>3000||!Array.isArray(v.options)||v.options.length!==4||!Number.isInteger(v.correct)||v.correct<0||v.correct>3)return null;
  if(v.options.some(x=>typeof x!=='string'||!x.trim()||x.length>1500))return null;
  const options=v.options.map(x=>x.trim());if(new Set(options.map(x=>x.normalize('NFKC').toLowerCase().replace(/\s+/g,' '))).size!==4)return null;
  if(v.explanation!==undefined&&(typeof v.explanation!=='string'||v.explanation.length>5000))return null;
  return {question:v.question.trim(),options,correct:v.correct,explanation:(v.explanation||'').trim()};
 };
 const cardMeta=c=>{const s=section(c?.section),q=quiz(c?.quiz);return {...(s?{section:s}:{}),...(q?{quiz:q}:{})}};
 const selection=v=>Array.isArray(v)?[...new Set(v.slice(0,1000).map(section).filter(Boolean))]:[];
 const sections=s=>[...new Set(s.cards.map(c=>section(c.section)).filter(Boolean))].sort((a,b)=>a.localeCompare(b,undefined,{numeric:true}));
 const selected=s=>selection(s.sectionSelection).filter(v=>sections(s).includes(v));
 const pool=s=>{const picked=new Set(selected(s));return picked.size?s.cards.filter(c=>picked.has(section(c.section))):s.cards};
 const hash=values=>{let h=2166136261;for(const c of JSON.stringify([...values].sort())){h=Math.imul(h^c.charCodeAt(0),16777619)}return (h>>>0).toString(16).padStart(8,'0')};
 window.LumoraExam={section,quiz,cardMeta,selection,sections,selected,pool,hash};
})();

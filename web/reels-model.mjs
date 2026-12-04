export const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,140}$/.test(v);
export function validateReels(data){if(data?.schema!=='mediaechoes.reels.v1'||!Number.isFinite(Date.parse(data.checkedAt))||!Array.isArray(data.records))throw Error('Invalid film collection.');const ids=new Set();for(const r of data.records){if(!validId(r.id)||ids.has(r.id)||typeof r.title!=='string'||!Array.isArray(r.groups)||!/^https:\/\/creativecommons\.org\/(publicdomain\/|licenses\/publicdomain)/.test(r.rightsUrl))throw Error('Invalid film record.');ids.add(r.id);}return data;}
export function filterReels(records,group,query=''){const q=query.trim().toLowerCase();return records.filter(r=>(!group||r.groups.includes(group))&&[r.id,r.title,r.year,String(r.creator),r.summary].join(' ').toLowerCase().includes(q));}
export function chooseNext(records,current,rng=Math.random){const choices=records.filter(r=>r.id!==current);return choices.length?choices[Math.min(choices.length-1,Math.floor(Math.max(0,rng())*choices.length))]:records[0]||null;}
export function parsePlaylist(raw){const data=typeof raw==='string'?JSON.parse(raw):raw;if(data?.schema!=='mediaechoes.playlist.v1'||!Array.isArray(data.ids)||data.ids.length>200||data.ids.some(id=>!validId(id)))throw Error('Invalid film playlist.');return [...new Set(data.ids)];}

export function decade(record) {
  return /^\d{4}$/.test(record.year) ? record.year.slice(0,3)+'0s' : 'Undated';
}
export function orderFilms(records,order) {
  if(order==='title') return [...records].sort((a,b)=>a.title.localeCompare(b.title));
  if(['old','new'].includes(order)) return [...records].sort((a,b)=>
    Number(!a.year)-Number(!b.year) || (a.year-b.year)*(order==='old'?1:-1));
  const groups=new Map();
  for(const r of records){
    if(!groups.has(r.groups[0])) groups.set(r.groups[0],[]);
    groups.get(r.groups[0]).push(r);
  }
  const result=[];
  while(result.length<records.length) for(const group of groups.values()) if(group.length) result.push(group.shift());
  return result;
}

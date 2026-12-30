import {decade,orderFilms,validateReels,filterReels,chooseNext,parsePlaylist} from './reels-model.mjs';
const $=id=>document.getElementById(id),key='coolcode:mediaechoes:reels-playlist';let data,config,playlist=[],current='';const el=(tag,text)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;return e;};const button=(text,fn)=>{const b=el('button',text);b.type='button';b.className='secondary';b.onclick=fn;return b;};const link=(text,url)=>{const a=el('a',text);a.href=url;a.target='_blank';a.rel='noopener noreferrer';return a;};
let limit=6,images=false,opened=null;
function selected(){
  if(opened)return [opened];
  const records=filterReels(data.records,$('reels-group').value,$('reels-query').value)
    .filter(r=>(!$('reels-saved').checked||playlist.includes(r.id))&&
      (!$('reels-era').value||decade(r)===$('reels-era').value));
  return orderFilms(records,$('reels-order').value);
}
function save(){try{localStorage.setItem(key,JSON.stringify({schema:'mediaechoes.playlist.v1',ids:playlist}));return true;}catch{$('reels-status').textContent='Browser storage unavailable. Your playlist remains in this tab; export it to keep a copy.';return false;}}
function play(r){if(!r)return;current=r.id;const iframe=el('iframe');iframe.title=r.title+' — Internet Archive player';iframe.src='https://archive.org/embed/'+encodeURIComponent(r.id);iframe.allow='fullscreen';iframe.referrerPolicy='no-referrer';iframe.loading='lazy';$('reels-player').replaceChildren(el('h3',r.title),iframe,link('Open original film and rights record',r.source),button('Close player',()=>{$('reels-player').replaceChildren();current='';}));$('reels-player').scrollIntoView({behavior:'smooth',block:'nearest'});}
function render(){
  const shown=selected();
  $('reels-list').replaceChildren();
  $('reels-count').textContent=shown.length+(shown.length===1?' film':' films')+' · '+playlist.length+' saved';
  const active=['reels-group','reels-era','reels-order'].map($).filter(e=>e.selectedIndex>0).map(e=>e.selectedOptions[0].textContent);
  if($('reels-saved').checked)active.push('My playlist');
  $('applied').textContent=active.length?' · '+active.join(' · '):'';
  $('reels-more').hidden=shown.length<=limit;
  $('reels-more').textContent='Show more films ('+Math.max(0,shown.length-limit)+' remaining)';
  for(const r of shown.slice(0,limit)){
    const article=el('article');
    article.className='reel-card';
    article.id='film-'+r.id;
    if(images){
      const img=el('img');img.alt='';img.loading='lazy';img.referrerPolicy='no-referrer';
      img.src='https://archive.org/services/img/'+encodeURIComponent(r.id);
      img.onerror=()=>img.remove();article.append(img);
    }
    const group=r.groups.map(id=>config.collections.find(g=>g.id===id)?.label||id).join(' · ');
    article.append(el('p',(r.year||'Undated')+' · '+group),el('h3',r.title),
      el('p',String(r.creator&&r.creator!=='N/A'?r.creator:'Creator not stated')));
    const more=el('details');
    more.append(el('summary','Description & rights'));
    if(r.summary)more.append(el('p',r.summary));
    const url=new URL(location.href);url.search='';url.searchParams.set('film',r.id);url.hash=article.id;
    const actions=el('div');actions.className='actions';
    actions.append(button('Play film',()=>play(r)),button(playlist.includes(r.id)?'Remove from playlist':'Save to playlist',()=>{
      playlist=playlist.includes(r.id)?playlist.filter(id=>id!==r.id):[...playlist,r.id];
      save();render();
    }),link('Archive record',r.source),link('Film link',url.href));
    more.append(link('Rights designation',r.rightsUrl));
    article.append(actions,more);
    article.tabIndex=-1;
    $('reels-list').append(article);
  }
  $('reels-shuffle').hidden=Boolean(opened);
  if(!shown.length)$('reels-list').append(el('p','No films match. Try another decade or clear the filters.'));
  $('reels-shuffle').disabled=!shown.length;
}
function browse(){
  for(const era of [...new Set(data.records.map(decade))].sort()) $('reels-era').append(new Option(era,era));
  function detachRecord(){
    const url=new URL(location.href);
    if(opened){opened=null;$('reels-heading').textContent='Find a Prelinger film';}
    if(!url.searchParams.has('film')&&!url.hash.startsWith('#film-'))return;
    url.searchParams.delete('film');
    if(url.hash.startsWith('#film-'))url.hash='';
    history.replaceState(null,'',url);
  }
  const reset=()=>{detachRecord();limit=6;render();};
  $('film-search').onsubmit=e=>{
    e.preventDefault();
    const first=$('reels-list').querySelector('article');
    if(first){first.focus({preventScroll:true});first.scrollIntoView({block:'nearest'});}
  };
  $('reels-reset').onclick=()=>{
    for(const id of ['reels-group','reels-order','reels-era'])$(id).selectedIndex=0;
    $('reels-saved').checked=false;$('reels-query').value='';
    $('reels-options').open=false;reset();$('reels-query').focus();
  };
  for(const id of ['reels-group','reels-order','reels-era','reels-saved'])$(id).onchange=reset;
  $('reels-query').oninput=reset;
  $('reels-more').onclick=()=>{limit+=6;render();};
  $('reels-images').onclick=()=>{
    images=!images;$('reels-images').setAttribute('aria-pressed',String(images));
    $('reels-images').textContent=images?'Hide film stills':'Load film stills';render();
  };
  for(const [label,group,era] of [['All films','',''],['San Francisco in the 1900s','cities','1900s'],['Ride the rails and roads','roads',''],['Early television','phones',''],['Inside the home','home','']]){
    if(group&&!data.records.some(r=>r.groups.includes(group)&&(!era||decade(r)===era)))continue;
    $('reels-trails').append(button(label,()=>{
      $('reels-group').value=group;$('reels-era').value=era;$('reels-query').value='';
      $('reels-saved').checked=false;reset();$('reels-options').open=false;
    }));
  }
  const id=new URLSearchParams(location.search).get('film')||location.hash.match(/^#film-(.+)/)?.[1];
  const match=data.records.find(r=>r.id===id);
  if(match){
    opened=match;
    $('reels-heading').textContent='Find another film';
    render();
  }
}
try{config=await fetch('./reels-config.json').then(r=>r.json());data=validateReels(await fetch('./data/reels.json').then(r=>r.json()));try{const raw=localStorage.getItem(key);if(raw)playlist=parsePlaylist(raw);}catch{$('reels-status').textContent='A saved playlist could not be read. The film collection is still available.';}for(const g of config.collections){const o=el('option',g.label);o.value=g.id;$('reels-group').append(o);}$('reels-status').textContent='Rights metadata captured '+data.checkedAt.slice(0,10)+'. Historical films may contain dated attitudes; the archive designation is not a worldwide rights guarantee.';browse();$('reels-shuffle').onclick=()=>play(chooseNext(selected(),current));$('reels-export').onclick=()=>{const url=URL.createObjectURL(new Blob([JSON.stringify({schema:'mediaechoes.playlist.v1',ids:playlist},null,2)],{type:'application/json'}));const a=el('a');a.href=url;a.download='mediaechoes-playlist.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};$('reels-import').onchange=async e=>{try{const f=e.target.files?.[0];if(!f)return;if(f.size>100000)throw Error('Playlist is too large.');const imported=parsePlaylist(await f.text());playlist=[...new Set([...playlist,...imported])].slice(0,200);save();render();}catch(err){$('reels-status').textContent=err.message;}e.target.value='';};render();}catch(err){$('reels-status').textContent='The curated film collection could not load. '+err.message;}

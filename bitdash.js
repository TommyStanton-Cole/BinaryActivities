// Bit Dash: run along the keyboard, jump into a key for 1, run under it for 0, match the number.
// Everything saved (stars, characters, top 10) stays in this browser.
const $=id=>document.getElementById(id);
const rnd=(a,b)=>a+Math.floor(Math.random()*(b-a+1)), pick=a=>a[rnd(0,a.length-1)];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
const pad=(v,n)=>v.toString(2).padStart(n,'0');
const ones=v=>pad(v,1).split('1').length-1;

/* ---------- saved progress (this browser only) ---------- */
const KEY='bitdash.v1';
let save={stars:0,best:{},prac:{},skins:['floppy'],trails:['dust'],skin:'floppy',trail:'dust',boards:{},day:'',streak:0,music:1,sfx:1,speed:1,shake:1};
try{save=Object.assign(save,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}};

/* ---------- levels ----------
   Everything is measured in beats, so tempo changes never alter the jumps.
   Press on a beat, peak half a beat later, land on the next beat.          */
// run: beats of running before the first key.
const LEVELS=[
 {id:'dash',name:'Quick Dash',about:'Starts at 4-bit, moves up to 8-bit, gets faster',hue:190,bpm:108,root:45,pats:['q0','q1','q1','q2','q3'],run:4,endless:true,ramp:.015,cap:1.3},
 {id:'first',name:'First Bits',about:'4-bit binary, 0 to 15',hue:45,bpm:108,root:43,kinds:['den4'],pats:['none','one','two','one2','slab','two']},
 {id:'byte',name:'Byte Rush',about:'8-bit binary, 0 to 255',hue:345,bpm:112,root:47,kinds:['den8'],pats:['one','two','slab','doubles','three']},
 {id:'hex',name:'Hex Drive',about:'Hexadecimal to binary',hue:20,bpm:114,root:41,kinds:['hex'],pats:['one2','slab','doubles','hop','top']},
 {id:'add',name:'Carry On',about:'Add two binary numbers',hue:155,bpm:104,root:46,kinds:['add'],pats:['one','two','slab','three','stairs']},
 {id:'shift',name:'Shift Storm',about:'Left and right binary shifts',hue:265,bpm:116,root:44,kinds:['shift'],pats:['two','top','hop','stairs','three']},
 {id:'endless',name:'Mix-up',about:'Everything mixed, and it never ends',hue:225,bpm:106,root:45,pats:['one','two','one2','slab','doubles','three','hop','top','stairs'],endless:true,ramp:.025,cap:1.35}
];
const RUN=8,GAP=1.5;   // GAP: beats from one key to the next
// s: spikes [beat, base height]; d: slabs [from, to, height]; j: beats to press on
const PATS={
 q0:{s:[],d:[],j:[]},
 q1:{s:[[2.5,0]],d:[],j:[2]},
 q2:{s:[[2.4,0],[2.6,0]],d:[],j:[2]},
 q3:{s:[],d:[[1.5,2.8,30]],j:[1]},
 none:{s:[],d:[],j:[]},
 one:{s:[[4.5,0]],d:[],j:[4]},
 one2:{s:[[4.4,0],[4.6,0]],d:[],j:[4]},
 two:{s:[[3.5,0],[5.5,0]],d:[],j:[3,5]},
 doubles:{s:[[2.4,0],[2.6,0],[5.4,0],[5.6,0]],d:[],j:[2,5]},
 three:{s:[[2.5,0],[4.5,0],[6.5,0]],d:[],j:[2,4,6]},
 slab:{s:[[6.5,0]],d:[[2.5,5,30]],j:[2,6]},
 hop:{s:[[4.5,0]],d:[[2.5,4.3,30],[4.7,6.2,30]],j:[2,4]},
 top:{s:[[3.9,30]],d:[[1.9,5.4,30]],j:[1.4,3.4]},
 stairs:{s:[],d:[[2.5,4.4,30],[4.5,5.8,60]],j:[2,4]}
};

function question(kind,i){
 const n=kind==='den4'?4:8; let q={kind,n,lsb:false,rows:[]};
 if(kind==='den4'||kind==='den8'){
  const max=n===4?15:255, lo=n===4?1:2, hi=n===4?(i<2?2:4):Math.min(6,3+i);
  do q.target=rnd(1,max); while(ones(q.target)<lo&&n===8||ones(q.target)>hi);
  q.prompt='Make '+q.target; q.gate=''+q.target;
 }else if(kind==='hex'){
  q.target=i<1?rnd(1,9)*16+rnd(1,9):rnd(17,255); q.gate=q.target.toString(16).toUpperCase().padStart(2,'0'); q.prompt='Make hex '+q.gate;
 }else if(kind==='add'){
  if(i<2)q.n=4; const max=q.n===4?15:255; let a,b;
  do{a=rnd(1,max);b=rnd(1,max)}while(a+b>max||(i>0&&!(a&b)));
  q.a=a;q.b=b;q.target=a+b;q.lsb=true;q.gate='+';q.prompt='Add them up';q.rows=[pad(a,q.n),pad(b,q.n)];
 }else{
  const k=i<2?1:rnd(1,3), left=Math.random()<.5; let v;
  do v=rnd(5,255); while(ones(v)<2||ones(v)>5||(left&&v<<k>255)||(!left&&v>>k===0));
  q.k=k;q.left=left;q.v=v;q.target=left?v<<k:v>>k;q.gate=left?'«'+k:k+'»';q.prompt='Shift '+(left?'left ':'right ')+k;q.rows=[pad(v,8)];
 }
 q.labels=[...Array(q.n)].map((_,c)=>kind==='hex'?2**(3-c%4):2**(q.n-1-c));
 return q;
}
function explain(q){
 if(q.kind==='hex'){const d=q.gate.split('').map(h=>{const v=parseInt(h,16);return h+(v>9?' is '+v+', so ':' is ')+pad(v,4)});return d.join('. ')+'.'}
 if(q.kind==='add')return pad(q.a,q.n)+' + '+pad(q.b,q.n)+' = '+pad(q.target,q.n)+' ('+q.a+' + '+q.b+' = '+q.target+'). Watch the carries.';
 if(q.kind==='shift')return pad(q.v,8)+' shifted '+(q.left?'left ':'right ')+q.k+' is '+pad(q.target,8)+'. '+(q.left?'That multiplies by '+2**q.k+'.':'That divides by '+2**q.k+', ignoring any remainder.');
 const on=q.labels.filter((v,c)=>q.target&(1<<(q.n-1-c)));return on.length>1?q.target+' = '+on.join(' + ')+'.':'Just the '+q.target+' key, and leave the rest off.';
}

/* ---------- run state ---------- */
const U=125,S=30,JH=85,G=8*JH,V=G/2,DB=1/240;   // units per beat, cube size, jump height, gravity and lift per beat
let L=LEVELS[0],R=null,mode='menu',practice=false;
function section(start,i,q){
 const dash=L.id==='dash',name=dash?(i<2?'q0':i<4?'q1':pick(L.pats)):L.endless?(i<1?'one':pick(L.pats)):L.pats[i%L.pats.length],p=PATS[name],run=L.run||RUN;
 if(!q){
  if(dash)q=question(i<3?'den4':'den8',i<3?i:i-3);
  else if(L.endless)q=question(i<2?'den4':i<4?'den8':pick(['den8','hex','add','shift']),i<6?1:i);
  else q=question(L.kinds[0],i);
 }
 const s={i,start,q,name,spikes:p.s.map(a=>({b:start+a[0],h:a[1]})),slabs:p.d.map(a=>({a:start+a[0],b:start+a[1],h:a[2]})),jumps:p.j.map(j=>start+j),coins:p.j.map(j=>({b:start+j+.5,y:100+(p.d.some(d=>d[0]<j&&d[1]>j)?30:0)})),blocks:[],gate:start+run+GAP*q.n};
 for(let k=0;k<q.n;k++){const c=q.lsb?q.n-1-k:k;s.blocks.push({b:start+run+.5+GAP*k,c,label:q.labels[c],st:null,want:q.target>>(q.n-1-c)&1})}
 return s;
}
function newRun(bot){
 R={beat:0,y:0,vy:0,air:false,rot:0,secs:[],cur:0,got:0,smash:0,dead:0,won:0,bot,buf:-9,jumpAt:-9,keys:new Map(),t:0};
 if(L.endless){R.secs.push(section(0,0));R.secs.push(section(R.secs[0].gate,1))}
 else{let b=0;L.pats.forEach((_,i)=>{const s=section(b,i);R.secs.push(s);b=s.gate});R.end=b}
 trail.length=0;Music.sync(0);showQ();
}
const bpm=()=>L.bpm*(L.endless?Math.min(L.cap,1+R.cur*L.ramp):1)*(R.bot?1:save.speed);
const pctNow=()=>L.endless?0:Math.floor(clamp(R.beat/R.end,0,1)*100);

function press(){
 if(mode!=='play'||R.dead||R.won)return;
 if(!R.air)hop();else R.buf=R.beat;
}
function hop(){R.vy=V;R.air=true;R.buf=-9;R.jumpAt=R.beat;Sfx.jump();if(!R.bot||mode==='menu')for(let i=0;i<5;i++)part(CX-12,GY-R.y,-60-Math.random()*80,-Math.random()*90,'#fff',4,.35)}

function step(){
 const r=R,s=r.secs[r.cur];
 r.beat+=DB;
 if(r.won){r.y+=r.won*.9;r.won+=.01;r.rot+=.02;return}
 if(r.bot){
  for(const j of s.jumps)if(r.beat>=j&&r.beat-DB<j)r.air?r.buf=r.beat:hop();
  for(const b of s.blocks)if(b.want&&r.beat>=b.b-.5&&r.beat-DB<b.b-.5)r.air?r.buf=r.beat:hop();
 }
 const x=r.beat*U; let floor=0;
 for(const d of s.slabs)if(x+12>d.a*U&&x-12<d.b*U){if(r.y>=d.h-9)floor=Math.max(floor,d.h);else if(x+15>d.a*U)return die('slab')}
 if(r.air||r.y>floor){
  r.air=true;r.y+=r.vy*DB;r.vy-=G*DB;
  if(r.y<=floor&&r.vy<0){r.y=floor;r.vy=0;r.air=false;if(r.beat-r.buf<.28)hop()}
 }
 if(!r.air&&r.y===0)r.keys.set(Math.floor(x/KEYW),r.beat);
 for(const k of s.spikes)if(Math.abs(x-k.b*U)<19&&r.y<k.h+20&&r.y>k.h-12)return die('spike');
 for(const c of s.coins)if(!c.got&&Math.abs(x-c.b*U)<28&&Math.abs(r.y+15-c.y)<34){c.got=true;r.got++;Sfx.coin();burst(sx(c.b),GY-c.y,'#ffcf1f',8)}
 for(const b of s.blocks)if(b.st===null){
  if(Math.abs(x-b.b*U)<35&&r.y+S>82){b.st=1;b.hit=r.t;Sfx.bit(ones(s.blocks.reduce((a,q)=>a*2+(q.st||0),0)));burst(sx(b.b),GY-104,'#35cf7c',16);pops.push({x:sx(b.b),y:GY-138,s:'1',l:.7});updQ()}
  else if(x-b.b*U>36){b.st=0;Sfx.zero();updQ()}
 }
 if(x+15>=s.gate*U){
  const ok=s.blocks.every(b=>b.st===b.want);
  if(!ok)return die('gate');
  r.smash++;r.got+=5;Sfx.smash();shake=.3;zoom=1;ring=1;
  const gx=sx(s.gate)+20;for(let i=0;i<46;i++)part(gx+Math.random()*30,GY-Math.random()*230,80+Math.random()*320,-160+Math.random()*320,pick([...BRICK,'#fff']),5+Math.random()*13,.9,Math.random()*9);
  pops.push({x:CX+40,y:GY-150,s:pick(['Smashed it!','Boom!','Yes!','Bit perfect!','Nailed it!']),l:1,big:1});
  if(L.endless)r.secs.push(section(r.secs[r.secs.length-1].gate,r.secs.length));
  if(!L.endless&&r.cur===r.secs.length-1){r.won=1;Sfx.win();setTimeout(()=>{if(R===r)finish()},r.bot?1500:1300);return}
  r.cur++;showQ();
 }
}
function die(why){
 R.dead=.001;R.why=why;Sfx.crash();shake=.5;zoom=.6;
 const sk=skin();
 for(let i=0;i<44;i++){const a=Math.random()*6.3,v=70+Math.random()*330;part(CX,GY-R.y-15,Math.cos(a)*v,Math.sin(a)*v-90,pick([sk.c,sk.d,'#fff']),4+Math.random()*9,.9,Math.random()*9)}
 const r=R;setTimeout(()=>{if(R!==r)return;if(r.bot)return newRun(true);if(mode==='play')crashed()},r.bot?900:650);
}

/* ---------- game flow ---------- */
let retryAt=0;
const boardOf=(id=L.id)=>save.boards[id]||(save.boards[id]=[]);
function reward(){save.stars+=R.got;R.got=0}
function crashed(){
 const p=pctNow(),r=R,s=r.secs[r.cur],tab=practice?save.prac:save.best;let rec=false;
 if(L.endless){if(!practice&&r.smash>(save.best[L.id]||0)){save.best[L.id]=r.smash;rec=r.smash>0}}
 else if(p>(tab[L.id]||0)){tab[L.id]=p;rec=!practice&&p>5}
 const earned=r.got;reward();store();
 if(r.why!=='gate'&&!rec&&!L.endless||practice&&r.why!=='gate')return again();   // instant restart
 mode='crash';retryAt=performance.now()+550;
 $('cPct').textContent=!R.smash&&L.endless?'Crash!':L.endless?r.smash+(r.smash===1?' wall':' walls'):p+'%';
 $('cReg').hidden=r.why!=='gate';$('cTip').textContent='';
 if(r.why==='gate'){
  const made=s.blocks.reduce((a,b)=>a+(b.st?1<<(s.q.n-1-b.c):0),0);
  $('cWhy').textContent=(s.q.kind==='den4'||s.q.kind==='den8')?'You made '+made+'. You needed '+s.q.target+'.':'Not quite. Red bits need flipping.';
  drawReg($('cReg'),s,true);$('cTip').textContent=explain(s.q);
 }else $('cWhy').textContent=r.why==='slab'?'You ran into a book.':'Ouch! You ran into a drawing pin.';
 if(rec&&r.why!=='gate')$('cWhy').textContent+=' New best!';
 if(rec&&r.why==='gate')$('cWhy').textContent+=' New best!';
 if(earned)$('cTip').textContent+=' +'+earned+(earned===1?' star':' stars')+' earned.';
 const top=L.endless&&!practice&&r.smash>0&&(boardOf().length<10||r.smash>boardOf()[9].n);
 $('cSave').hidden=!top;r.score=r.smash;$('bRetry').textContent=practice?'Try that one again':'Go again';show('crash');
}
function again(){
 if(practice&&R&&R.cur>0){           // practice: back to the start of this gate, same question
  const s=R.secs[R.cur],f=section(s.start,s.i,s.q);
  if(L.endless){const p=PATS[s.name];Object.assign(f,{name:s.name,spikes:s.spikes,slabs:s.slabs,jumps:s.jumps});f.coins=p.j.map(j=>({b:s.start+j+.5,y:100}))}
  f.coins.forEach(c=>c.got=true);R.secs[R.cur]=f;
  R=Object.assign({},R,{beat:s.start+.2,y:0,vy:0,air:false,rot:0,dead:0,buf:-9});trail.length=0;Music.sync(R.beat);showQ();
 }else newRun(false);
 mode='play';show('hud');
}
function play(l){L=l;hue=l.hue;Sfx.wake();daily();newRun(false);mode='play';show('hud')}
function finish(){
 if(R.bot)return newRun(true);
 const first=!practice&&(save.best[L.id]||0)<100,bonus=practice?0:first?60:20,got=R.got+bonus;
 (practice?save.prac:save.best)[L.id]=100;R.got+=bonus;reward();store();
 mode='win';$('wText').textContent=(practice?'You finished '+L.name+' in practice. Now try it in one go. ':'You beat '+L.name+' in one run. ')+'+'+got+' stars.';
 $('bNext').textContent=practice?'Try it for real':'Next level';show('win');
}
function daily(){
 const f=d=>d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(),n=new Date(),t=f(n);if(save.day===t)return;
 const y=new Date(n.getFullYear(),n.getMonth(),n.getDate()-1);save.streak=save.day===f(y)?save.streak+1:1;save.day=t;
 const b=10*Math.min(7,save.streak);save.stars+=b;store();pops.push({x:VW/2,y:GY-70,s:'Day '+save.streak+' streak: +'+b+' stars',l:2.4,big:1});
}
function menu(id){mode='menu';if(!R||!R.bot){L=pick(LEVELS.slice(0,3));newRun(true)}show(id)}
const SCREENS=['title','levels','shop','scores','how','settings','pause','crash','win'];
function show(id){
 SCREENS.forEach(s=>$(s).hidden=s!==id);$('hud').hidden=!(id==='hud'||id==='pause');$('progBar').hidden=!!L.endless;$('progGap').hidden=!L.endless;$('bMute').textContent=save.music||save.sfx?'Sound off':'Sound on';
 document.activeElement&&document.activeElement.blur();
 document.documentElement.style.setProperty('--h',mode==='menu'?190:L.hue);
 document.querySelectorAll('.purse').forEach(e=>e.textContent='★ '+save.stars);
 if(id==='levels')tiles();if(id==='shop')shop();if(id==='scores')board();if(id==='settings')segs();
}

/* ---------- HUD register ---------- */
function drawReg(el,s,mark){
 const q=s.q;el.style.gridTemplateColumns='repeat('+q.n+',auto)';
 const by=[];s.blocks.forEach(b=>by[b.c]=b);const nx=s.blocks.find(b=>b.st===null);
 const nib=c=>q.kind==='hex'&&c===4?' nib':'';
 el.innerHTML=q.labels.map((v,c)=>`<div class="v${nib(c)}">${v}</div>`).join('')
  +q.rows.map(r=>r.split('').map(d=>`<div class="o">${d}</div>`).join('')).join('')
  +by.map((b,c)=>`<div class="a${nib(c)} ${b.st===null?(b===nx?'next':''):mark&&b.st!==b.want?'bad':b.st?'one':'zero'}">${b.st===null?'':b.st}</div>`).join('');
}
// the keys added up so far, and what is left, so nobody has to subtract in their head
function tally(s){
 const q=s.q;if(q.kind==='add')return ['','Start from the right'];if(q.kind==='shift')return ['',''];
 let want=q.target,keys=s.blocks,tag='';
 if(q.kind==='hex'){   // one digit at a time, and only once its first key has gone by, so pupils still work out that A is 10
  const right=s.blocks[3].st!==null;keys=s.blocks.slice(right?4:0,right?8:4);want=right?want&15:want>>4;tag=q.gate[right?1:0]+': ';if(keys[0].st===null)return ['',tag+'?'];
 }
 const on=keys.filter(b=>b.st).map(b=>b.label),sum=on.reduce((a,b)=>a+b,0),left=want-sum;
 return [on.length>1?on.join(' + ')+' = '+sum:on.join(''),tag+(left>0?left+' to go!':left===0?"That's it!":-left+' too many')];
}
function updQ(){if(R.bot)return;const s=R.secs[R.cur];drawReg($('reg'),s);[$('sum').textContent,$('sofar').textContent]=tally(s)}
function showQ(){if(R.bot)return;$('prompt').textContent=R.secs[R.cur].q.prompt;updQ()}

/* ---------- menus ---------- */
function tiles(){
 $('tiles').innerHTML=LEVELS.map((l,i)=>{const b=(practice&&!l.endless?save.prac:save.best)[l.id]||0;
  return `<button class="tile" data-l="${i}" style="--c:${l.hue}"><b>${l.name}</b><span>${l.about}</span>${l.endless?`<span>Best: ${b} ${b===1?'wall':'walls'}</span>`:`<div class="bar"><i style="width:${b}%"></i></div><span>${b===100?'Complete':b+'%'}</span>`}</button>`}).join('');
 document.querySelectorAll('#modeSeg button').forEach(b=>b.setAttribute('aria-pressed',!!+b.dataset.m===practice));
 $('modeText').textContent=practice?'Crash and you restart after the last wall, with the same question.':'Finish in one run. The numbers change every try, so learn the binary, not the jumps.';
}
// c: body, d: second colour, s: shoes
const SKINS=[
 {id:'floppy',name:'Floppy',c:'#3a7bff',d:'#dfe6ee',s:'#ff5a3c',p:0},{id:'usb',name:'Stick',c:'#ff5a3c',d:'#dfe6ee',s:'#ffcf33',p:30},
 {id:'disc',name:'Disco',c:'#dde4f5',d:'#ff8fb8',s:'#8b4dff',p:60},{id:'battery',name:'Volt',c:'#35cf7c',d:'#1d2340',s:'#1d9a56',p:90},
 {id:'mouse',name:'Squeak',c:'#c3cad9',d:'#ff8fb8',s:'#ff8fb8',p:130},{id:'sd',name:'Esdee',c:'#8b5cf6',d:'#ffd21f',s:'#35cf7c',p:180},
 {id:'cam',name:'Webster',c:'#fffaf0',d:'#8b93ad',s:'#3aa0ff',p:240},{id:'bug',name:'Bug',c:'#e0264f',d:'#1d2340',s:'#ffcf33',p:300},
 {id:'chip',name:'Chip',c:'#157a4e',d:'#ffd21f',s:'#ffd21f',p:400},{id:'ram',name:'King RAM',c:'#17a589',d:'#ffd21f',s:'#8b4dff',p:600}];
const skin=()=>SKINS.find(k=>k.id===save.skin)||SKINS[0];
const TRAILS=[{id:'dust',name:'Dust',p:0},{id:'digits',name:'01010',p:50},{id:'fire',name:'Fire',p:120},{id:'rainbow',name:'Rainbow',p:220},{id:'bubbles',name:'Bubbles',p:350}];
function shop(){
 const it=(a,kind)=>a.map(k=>{const own=save[kind+'s'].includes(k.id),on=save[kind]===k.id;return `<button class="item" data-k="${kind}" data-id="${k.id}" aria-pressed="${on}"><canvas width="112" height="112"></canvas>${k.name}<small>${on?'Wearing':own?'Tap to wear':'★ '+k.p}</small></button>`}).join('');
 $('skins').innerHTML=it(SKINS,'skin');$('trails').innerHTML=it(TRAILS,'trail');
 document.querySelectorAll('.item').forEach(b=>{const c=b.querySelector('canvas').getContext('2d');
  if(b.dataset.k==='skin'){c.translate(56,60);c.scale(2.3,2.3);runner(c,SKINS.find(k=>k.id===b.dataset.id),.2)}
  else{c.scale(1.6,1.6);for(let i=0;i<12;i++)puff(c,b.dataset.id,6+i*5,34+Math.sin(i*.6)*8,i/12,i)}});
}
function board(){
 $('board').innerHTML=LEVELS.filter(l=>l.endless).map(l=>`<div><h3>${l.name}</h3>`+(boardOf(l.id).length?'<table><tbody>'+boardOf(l.id).map((b,i)=>`<tr><td>${i+1}</td><td class="big">${String(b.t).replace(/[^A-Z0-9]/g,'')}</td><td>${+b.n} ${+b.n===1?'wall':'walls'}</td><td>${b.s<1?'Chill':b.s>1?'Turbo':'Normal'}</td></tr>`).join('')+'</tbody></table>':'<p>No scores yet.</p>')+'</div>').join('');
}
function segs(){for(const [id,k] of [['sMusic','music'],['sSfx','sfx'],['sSpeed','speed'],['sShake','shake']])document.querySelectorAll('#'+id+' button').forEach(b=>{b.setAttribute('aria-pressed',+b.dataset.v===save[k]);b.onclick=()=>{save[k]=+b.dataset.v;store();segs()}})}

/* ---------- sound: a small synth, no audio files ---------- */
let ac=null,bus,mus,fx,duck,noise;
const hz=m=>440*2**((m-69)/12);
function tone(m,t,d,type,vol,out,cut,to){const o=ac.createOscillator(),g=ac.createGain();o.type=type;o.frequency.setValueAtTime(hz(m),t);if(to!=null)o.frequency.exponentialRampToValueAtTime(hz(to),t+d);
 g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);if(cut){const f=ac.createBiquadFilter();f.type='lowpass';f.Q.value=6;f.frequency.setValueAtTime(cut,t);f.frequency.exponentialRampToValueAtTime(cut*.25,t+d);o.connect(f);f.connect(g)}else o.connect(g);g.connect(out);o.start(t);o.stop(t+d+.02)}
function hiss(t,d,vol,hp,out){const s=ac.createBufferSource(),g=ac.createGain(),f=ac.createBiquadFilter();s.buffer=noise;f.type='highpass';f.frequency.value=hp;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);s.connect(f);f.connect(g);g.connect(out);s.start(t,Math.random()*.4,d+.02)}
const live=()=>ac&&ac.state==='running'&&!R.bot;
const Sfx={
 wake(){try{if(!ac){ac=new (window.AudioContext||window.webkitAudioContext)();bus=ac.createDynamicsCompressor();bus.connect(ac.destination);mus=ac.createGain();mus.gain.value=.5;mus.connect(bus);duck=ac.createGain();duck.connect(mus);fx=ac.createGain();fx.gain.value=.55;fx.connect(bus);
   noise=ac.createBuffer(1,ac.sampleRate,ac.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1}
  if(ac.state!=='running')ac.resume().catch(()=>{})}catch(e){ac=null}},
 on(){return live()&&save.sfx},
 jump(){if(this.on())tone(64,ac.currentTime,.12,'triangle',.22,fx,0,76)},
 coin(){if(this.on()){const t=ac.currentTime;tone(88,t,.08,'square',.1,fx);tone(95,t+.06,.2,'square',.1,fx)}},
 bit(n){if(this.on()){const t=ac.currentTime,m=L.root+24+[0,3,7,10,12,15,19,22,24][n];tone(m,t,.35,'square',.17,fx,5000);tone(m+12,t,.5,'sine',.2,fx);hiss(t,.08,.14,3000,fx)}},
 zero(){if(this.on())tone(L.root+12,ac.currentTime,.07,'sine',.2,fx)},
 smash(){if(this.on()){const t=ac.currentTime;hiss(t,.5,.5,500,fx);tone(48,t,.4,'sine',.7,fx,0,24);[0,7,12,15,19].forEach((k,i)=>tone(L.root+24+k,t+i*.035,.45,'sawtooth',.1,fx,6000))}},
 crash(){if(this.on()){const t=ac.currentTime;hiss(t,.6,.6,200,fx);tone(55,t,.55,'sawtooth',.4,fx,2500,20)}},
 win(){if(this.on()){const t=ac.currentTime;[0,3,7,12,15,19,24].forEach((k,i)=>tone(L.root+24+k,t+i*.09,.6,'square',.15,fx,6000))}}
};
const CH=[[0,3,7],[8,12,15],[3,7,10],[10,14,17]];
const LEAD=[[0,-1,-1,2,-1,-1,1,-1,2,-1,-1,1,-1,0,-1,-1],[2,-1,2,-1,-1,1,-1,-1,0,-1,1,-1,2,-1,-1,-1],[0,-1,1,-1,2,-1,-1,1,-1,-1,2,-1,-1,1,0,-1]];
const Music={next:0,sync(b){this.next=Math.ceil(b*4-.001)},
 tick(){
  if(!live()||mode!=='play'||R.dead||!save.music){if(R)this.sync(R.beat);return}
  const spb=60/bpm(),ahead=R.beat+.12/spb;
  while(this.next/4<ahead){
   const s=this.next++,t=Math.max(ac.currentTime,ac.currentTime+(s/4-R.beat)*spb),st=s%16,bar=Math.floor(s/16),c=CH[bar%4],li=LEVELS.indexOf(L);
   if(st%4===0){tone(50,t,.16,'sine',.95,mus,0,26);duck.gain.setValueAtTime(.35,t);duck.gain.linearRampToValueAtTime(1,t+spb*.7)}
   if(st===4||st===12)hiss(t,.14,.32,1400,mus);
   if(st%4===2)hiss(t,.05,.2,7000,mus);else if(bar>=2&&st%2)hiss(t,.025,.07,8000,mus);
   if(st%4)tone(L.root-12+c[0]-(c[0]>7?12:0),t,spb*.24,'sawtooth',.3,duck,700);
   if(st%2===0||li%2)tone(L.root+12+c[(s*(li%3+1))%3]+(st%8>4?12:0),t,.16,'square',.09,duck,2600);
   const l=LEAD[(li+(bar>>2))%3][st];if(bar>=2&&l>=0)tone(L.root+24+c[l],t,spb*.6,'sawtooth',.11,duck,3600);
  }}};

/* ---------- drawing ---------- */
const cv=$('game'),g=cv.getContext('2d');let VW=640,VH=360,GY=260,CX=140,K=1;
const trail=[],pops=[];let parts=[],shake=0,zoom=0,ring=0,hue=215,clock=0;
// how much bigger the page is than the phone it is on: 1, unless "Desktop site" is switched on
function oversize(w,h){
 if(!matchMedia('(pointer: coarse)').matches)return 1;
 const a=screen.width,b=screen.height,sw=w>h?Math.max(a,b):Math.min(a,b);
 return Math.max(1,w/sw,h/w>1.6&&w>600?w/420:1,w/h>1.9&&w>900?h/400:1);
}
function size(){const w=innerWidth||640,h=innerHeight||360,z=oversize(w,h),ui=$('ui').style,root=document.documentElement;
 ui.width=w/z+'px';ui.height=h/z+'px';ui.transform=z>1?'scale('+z+')':'';root.style.setProperty('--vw',w/z/100+'px');root.style.setProperty('--vh',h/z/100+'px');root.classList.toggle('low',w>h&&h/z<=520);
 const d=Math.min(2,devicePixelRatio||1);const k=Math.min(h/360,w/430);VW=w/k;VH=h/k;K=k*d;cv.width=Math.round(w*d);cv.height=Math.round(h*d);GY=Math.round(Math.max(VH*.74,VH-200<VH*.74?VH*.74:VH*.66));CX=clamp(VW*.25,85,190)}
addEventListener('resize',size);
const sx=b=>CX+b*U-R.beat*U;
function part(x,y,vx,vy,c,s,l,r){if(parts.length<260)parts.push({x,y,vx,vy,c,s,l,m:l,r:r||0})}
function burst(x,y,c,n){for(let i=0;i<n;i++){const a=Math.random()*6.3,v=50+Math.random()*190;part(x,y,Math.cos(a)*v,Math.sin(a)*v-40,Math.random()<.3?'#fff':c,3+Math.random()*6,.6,Math.random()*6)}}
function rr(c,x,y,w,h,r){c.beginPath();c.roundRect?c.roundRect(x,y,w,h,r):c.rect(x,y,w,h)}
const font=s=>'800 '+s+'px Lexend,"Arial Black",sans-serif';
function text(s,x,y,z,col,line){g.font=font(z);g.textAlign='center';g.textBaseline='middle';if(line){g.lineWidth=z*.22;g.lineJoin='round';g.strokeStyle=line;g.strokeText(s,x,y)}g.fillStyle=col;g.fillText(s,x,y)}

/* ---------- characters: bits of computer kit with legs ----------
   Drawn round 0,0 with the feet at y = 15. */
function shape(c,k){
 const I='#1d2340',box=(x,y,w,h,r,f)=>{rr(c,x,y,w,h,r);c.fillStyle=f;c.fill();c.stroke()},dot=(x,y,r,f)=>{c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=f;c.fill()};
 if(k.id==='floppy'){c.beginPath();c.moveTo(-14,-15);c.lineTo(10,-15);c.lineTo(14,-11);c.lineTo(14,9);c.lineTo(-14,9);c.closePath();c.fillStyle=k.c;c.fill();c.stroke();c.fillStyle='#dfe6ee';c.fillRect(-8,-14,13,5);c.fillStyle=I;c.fillRect(0,-13,3,3);c.fillStyle='#fff';c.fillRect(-9,3,19,5)}
 else if(k.id==='usb'){box(-6,-19,14,9,1,'#dfe6ee');c.fillStyle=I;c.fillRect(-3,-16,3,3);c.fillRect(3,-16,3,3);box(-12,-12,25,21,6,k.c)}
 else if(k.id==='disc'){dot(0,-3,14,k.c);['#ff8fb8','#ffe27a','#8ff0c0','#8fd0ff'].forEach((f,i)=>{c.beginPath();c.moveTo(0,-3);c.arc(0,-3,13,1.9+i*.32,2.24+i*.32);c.fillStyle=f;c.fill()});c.beginPath();c.arc(0,-3,14,0,7);c.stroke()}
 else if(k.id==='sd'){c.beginPath();c.moveTo(-12,-17);c.lineTo(6,-17);c.lineTo(13,-10);c.lineTo(13,9);c.lineTo(-12,9);c.closePath();c.fillStyle=k.c;c.fill();c.stroke();c.fillStyle='#ffd21f';for(let i=0;i<4;i++)c.fillRect(-9+i*4,-15,2.5,5)}
 else if(k.id==='mouse'){c.beginPath();c.moveTo(-13,0);c.quadraticCurveTo(-24,2,-20,-9);c.stroke();c.beginPath();c.ellipse(0,-2,15,11,0,0,7);c.fillStyle=k.c;c.fill();c.stroke();box(-7,-14,4,6,2,k.d)}
 else if(k.id==='chip'){c.fillStyle=k.d;for(const p of[-10,-4,2]){c.fillRect(-18,p,36,3)}for(const p of[-8,-1,6])c.fillRect(p,-19,3,8);box(-13,-15,26,24,3,k.c)}
 else if(k.id==='cam'){box(-6,4,12,6,2,k.d);dot(0,-5,13,k.c);c.beginPath();c.arc(0,-5,13,0,7);c.stroke();dot(2,-5,9,I);dot(3,-5,6,'#4aa8ff');dot(5,-7,2.4,'#fff');dot(-9,-13,2,'#ff3b3b');return}
 else if(k.id==='battery'){box(-5,-19,10,5,1,'#dfe6ee');box(-11,-15,23,24,4,k.c);c.fillStyle=k.d;c.fillRect(-9.5,3,20,4.6)}
 else if(k.id==='bug'){c.beginPath();c.moveTo(5,-13);c.lineTo(9,-20);c.moveTo(-1,-13);c.lineTo(0,-21);c.stroke();c.beginPath();c.ellipse(0,-3,15,12,0,0,7);c.fillStyle=k.c;c.fill();c.stroke();dot(-8,-5,3,I);dot(-6,3,2.5,I);dot(2,5,2,I)}
 else{c.beginPath();c.moveTo(-10,-13);c.lineTo(-12,-23);c.lineTo(-5,-18);c.lineTo(0,-25);c.lineTo(5,-18);c.lineTo(12,-23);c.lineTo(10,-13);c.closePath();c.fillStyle='#ffd21f';c.fill();c.stroke();box(-15,-14,30,23,3,k.c);c.fillStyle=I;for(let i=0;i<4;i++)c.fillRect(-12+i*4,2,3,5);c.fillStyle='#ffd21f';for(let i=0;i<8;i++)c.fillRect(-13+i*3.4,7,2,2)}
 // the same two big eyes and grin on everyone
 for(const x of[1,9]){dot(x,-5,4.3,'#fff');c.lineWidth=1.5;c.beginPath();c.arc(x,-5,4.3,0,7);c.stroke();dot(x+1.4,-4.6,2,I)}
 c.lineWidth=2;c.beginPath();c.arc(5.5,-.5,3.4,.2,2.7);c.stroke();
}
// step: how far through a pair of strides (0 to 1), or null in the air
function runner(c,k,stride){
 c.lineCap='round';c.lineJoin='round';
 for(const side of[1,0]){
  const a=(stride===null?0:stride+side*.5)*Math.PI*2,fx=stride===null?(side?-9:7):Math.sin(a)*9,fy=stride===null?12:14-Math.max(0,Math.cos(a))*6;
  c.strokeStyle='#1d2340';c.lineWidth=3.5;c.beginPath();c.moveTo(side?-3:3,7);c.lineTo(fx,fy-1);c.stroke();
  c.fillStyle=k.s;c.lineWidth=1.8;rr(c,fx-3.5,fy-3,9,5,2.5);c.fill();c.stroke();
 }
 c.strokeStyle='#1d2340';c.lineWidth=2.4;shape(c,k);
}
const STAR=[...Array(10)].map((_,k)=>[Math.sin(k*Math.PI/5),-Math.cos(k*Math.PI/5),k%2?.46:1]);
function star(c,x,y,s){c.beginPath();for(const [a,b,q] of STAR)c.lineTo(x+a*q*s,y+b*q*s);c.closePath()}
function puff(c,id,x,y,a,i){
 c.globalAlpha=a*.85;
 if(id==='digits'){c.fillStyle='#1d2340';c.font=font(14);c.textAlign='center';c.textBaseline='middle';if(i%2)c.fillText(i%4===1?'1':'0',x,y)}
 else if(id==='fire'){c.fillStyle=a>.6?'#ffd23a':a>.3?'#ff9022':'#ff4422';c.beginPath();c.arc(x,y+Math.sin(i*2.1)*3,2+a*8,0,7);c.fill()}
 else if(id==='rainbow'){for(let k=0;k<5;k++){c.fillStyle='hsl('+k*62+' 90% 60%)';c.fillRect(x-5,y-10+k*4,11,4.2)}}
 else if(id==='bubbles'){if(i%2){c.strokeStyle='#3a7bff';c.lineWidth=2;c.beginPath();c.arc(x,y+Math.sin(i*1.7)*7,2+a*5,0,7);c.stroke()}}
 else{c.globalAlpha=a*.6;c.fillStyle='#fff';const s=3+a*6;c.beginPath();c.arc(x,y+11-a*3,s,0,7);c.fill()}
 c.globalAlpha=1;
}

/* ---------- the desk behind the keyboard ---------- */
const PROPS=[
 (x,y,m,l,t)=>{g.fillStyle=m;g.fillRect(x+58,y-24,24,24);rr(g,x+34,y-7,72,7,3);g.fill();rr(g,x,y-122,140,100,9);g.fill();g.fillStyle=l;rr(g,x+7,y-115,126,86,4);g.fill();   // monitor
  g.fillStyle=m;g.font='700 13px monospace';g.textAlign='left';g.textBaseline='middle';for(let r=0;r<5;r++){let s='';for(let k=0;k<13;k++)s+=(Math.floor(t*2)*7+k*k*3+r*5+k*r)%3?'1':'0';g.fillText(s,x+15,y-101+r*15)}},
 (x,y,m,l,t)=>{g.strokeStyle=m;g.lineWidth=8;g.beginPath();g.arc(x+82,y-32,15,-1.4,1.4);g.stroke();g.fillStyle=m;rr(g,x+25,y-60,56,60,9);g.fill();g.fillStyle=l;g.fillRect(x+25,y-40,56,9);   // mug
  g.strokeStyle=l;g.lineWidth=5;g.lineCap='round';for(let k=0;k<3;k++){g.beginPath();for(let q=0;q<7;q++)g.lineTo(x+38+k*15+Math.sin(t*2+q*.9+k)*4,y-68-q*6);g.stroke()}},
 (x,y,m,l,t)=>{const sw=Math.sin(t*1.3)*3;for(const [dx,h,f] of [[-26,76,m],[-13,104,l],[0,122,m],[14,100,l],[27,70,m]]){g.fillStyle=f;g.beginPath();g.moveTo(x+60,y-36);g.quadraticCurveTo(x+60+dx*1.7+sw,y-h*.7,x+60+dx*1.5+sw,y-h);g.quadraticCurveTo(x+60+dx*.3,y-h*.6,x+68,y-36);g.fill()}g.fillStyle=m;g.beginPath();g.moveTo(x+36,y-40);g.lineTo(x+88,y-40);g.lineTo(x+80,y);g.lineTo(x+44,y);g.fill()},   // plant
 (x,y,m,l)=>{[[0,19,96,m],[9,16,88,l],[-3,22,100,m]].reduce((h,[dx,t,w,f])=>{g.fillStyle=f;rr(g,x+12+dx,y-h-t,w,t-2,4);g.fill();return h+t},0)},   // books
 (x,y,m,l)=>{for(const [dx,h,f] of [[0,96,l],[14,112,m],[28,90,l]]){g.fillStyle=f;g.fillRect(x+36+dx,y-h,9,h-20);g.beginPath();g.moveTo(x+36+dx,y-h);g.lineTo(x+40.5+dx,y-h-13);g.lineTo(x+45+dx,y-h);g.fill()}g.fillStyle=m;rr(g,x+29,y-54,54,54,6);g.fill()},   // pencil pot
 (x,y,m,l)=>{g.strokeStyle=m;g.lineWidth=7;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(x+40,y-6);g.lineTo(x+26,y-70);g.lineTo(x+72,y-118);g.stroke();g.fillStyle=l;g.beginPath();g.moveTo(x+66,y-108);g.lineTo(x+42,y);g.lineTo(x+146,y);g.lineTo(x+104,y-96);g.globalAlpha=.4;g.fill();g.globalAlpha=1;g.fillStyle=m;g.beginPath();g.moveTo(x+62,y-126);g.lineTo(x+112,y-104);g.lineTo(x+62,y-94);g.fill();rr(g,x+16,y-9,50,9,4);g.fill()}   // lamp
];
const ROWS=['QWERTYUIOP','ASDFGHJKL;','ZXCVBNM,./','1234567890'],KEYW=54;
const BRICK=['#ff5a3c','#ffcf33','#3aa0ff','#35cf7c'];
function brick(x,y,w,h,f){g.fillStyle=f;rr(g,x,y,w,h,3);g.fill();g.fillStyle='rgba(255,255,255,.35)';g.fillRect(x+2,y+2,w-4,3);g.strokeStyle='#1d2340';g.lineWidth=2;rr(g,x,y,w,h,3);g.stroke()}
function draw(){
 const r=R,beatIn=r.beat%1,pulse=calm?0:Math.max(0,1-beatIn*2.4)*(r.dead?0:1),cam=r.beat*U,I='#1d2340',t=calm?0:clock;
 const want=L.hue+(L.endless?r.cur*24:r.cur*7);hue+=(want-hue)*.04;const H=hue;
 g.setTransform(K,0,0,K,0,0);
 const wall=g.createLinearGradient(0,0,0,GY);wall.addColorStop(0,`hsl(${H} 72% 84%)`);wall.addColorStop(1,`hsl(${H} 66% 76%)`);g.fillStyle=wall;g.fillRect(0,0,VW,VH);
 g.save();
 if(shake>0&&!calm&&save.shake)g.translate((Math.random()-.5)*shake*24,(Math.random()-.5)*shake*24);
 if(zoom>0&&!calm){const z=1+zoom*.05;g.translate(CX,GY);g.scale(z,z);g.translate(-CX,-GY)}
 // shelves of books on the far wall
 const far=`hsl(${H} 52% 69%)`;g.fillStyle=far;
 for(let row=0,sy=GY-150;sy>-60;sy-=130,row++){const o=cam*.1+row*170,n=Math.floor(o/340);
  for(let i=n-1;i<n+VW/340+1;i++){const x=i*340-o;rr(g,x,sy,250,9,3);g.fill();for(let b=0;b<9;b++){const h=38+((i*5+b*13+row*7)%5+5)%5*9;if((b+i*3+row)%6)g.fillRect(x+14+b*24,sy-h,19,h)}}}
 // things standing on the desk
 {const o=cam*.38,n=Math.floor(o/175);for(let i=n-1;i<n+VW/175+1;i++)PROPS[((i*5)%6+6)%6](i*175-o,GY+1,`hsl(${H} 46% 58%)`,`hsl(${H} 62% 71%)`,t+i)}
 // the keyboard
 g.fillStyle=`hsl(${H} 40% 27%)`;g.fillRect(-30,GY+2,VW+60,VH-GY+30);
 g.fillStyle=`hsl(${H} 95% 68%/${.25+pulse*.5})`;g.fillRect(-30,GY+4,VW+60,56);
 for(let y=GY,row=0;y<VH;y+=58,row++){
  const o=cam+row*19,n=Math.floor((o-CX)/KEYW);
  for(let i=n-1;i<n+VW/KEYW+2;i++){
   const x=i*KEYW-o+CX,age=row?9:r.beat-(r.keys.get(i)??-9),down=age<0?0:Math.max(0,1-age*1.6)*5,lit=!row&&age>=0&&age<1.1;
   g.fillStyle='#cbbfa9';rr(g,x+2,y+3,KEYW-4,51,8);g.fill();
   g.fillStyle=lit?`hsl(${H} 90% ${Math.min(96,74+age*22)}%)`:(i+row*3)%11?'#fffaf0':'#ffdb4d';rr(g,x+2,y+down,KEYW-4,46-down*.4,8);g.fill();
   text(ROWS[row%4][((i%10)+10)%10],x+KEYW/2,y+down+23,17,row?'#8b8371':'#5c5748');
  }
 }
 for(const s of r.secs){
  if(s.i<r.cur-1||s.i>r.cur+1)continue;
  for(const d of s.slabs){const a=sx(d.a),w=(d.b-d.a)*U;if(a>VW+20||a+w<-20)continue;
   for(let y=0;y<d.h;y+=30){g.fillStyle=y?'#3aa0ff':'#ff5a3c';rr(g,a,GY-y-30,w,30,4);g.fill();g.fillStyle='#fffaf0';g.fillRect(a+w-16,GY-y-26,16,22);g.fillStyle='rgba(255,255,255,.75)';g.fillRect(a+14,GY-y-30,5,30);g.fillRect(a+24,GY-y-30,3,30);g.strokeStyle=I;g.lineWidth=2.5;rr(g,a,GY-y-30,w,30,4);g.stroke()}}
  for(const k of s.spikes){const x=sx(k.b);if(x<-20||x>VW+20)continue;const y=GY-k.h;   // drawing pin, point up
   g.fillStyle='#eef2f8';g.strokeStyle=I;g.lineWidth=2;g.lineJoin='round';g.beginPath();g.moveTo(x-3,y-8);g.lineTo(x,y-31);g.lineTo(x+3,y-8);g.closePath();g.fill();g.stroke();
   g.fillStyle='#e0264f';rr(g,x-7,y-13,14,9,3);g.fill();g.stroke();rr(g,x-13,y-6,26,6,3);g.fill();g.stroke()}
  for(const c of s.coins){if(c.got)continue;const x=sx(c.b);if(x<-20||x>VW+20)continue;const w=Math.sin(t*4+c.b)*.25;g.save();g.translate(x,GY-c.y);g.rotate(w);star(g,0,0,12);g.fillStyle='#ffcf1f';g.strokeStyle=I;g.lineWidth=2;g.lineJoin='round';g.fill();g.stroke();g.restore()}
  for(const b of s.blocks){const x=sx(b.b);if(x<-40||x>VW+40)continue;   // floating keys
   const on=b.st===1,off=b.st===0,up=on&&!calm?Math.max(0,1-(r.t-b.hit)*4)*16:0,y=GY-107-up+(b.st===null?Math.sin(t*4+b.c)*1.5:0);
   if(on){g.fillStyle='rgba(53,207,124,.35)';rr(g,x-28,y-26,56,57,14);g.fill()}
   g.lineWidth=2.5;g.strokeStyle=I;g.fillStyle=on?'#1d9a56':off?'#141830':'#cbbfa9';rr(g,x-21,y-18,42,42,9);g.fill();g.stroke();
   g.fillStyle=on?'#35cf7c':off?I:'#fffaf0';rr(g,x-21,y-(off?16:21),42,37,9);g.fill();g.stroke();
   text(b.st===null?b.label:b.st,x,y-(off?-3:2),b.st===null?b.label>99?16:21:24,off?'#aab0cc':I)}
  if(s.i>=r.cur&&!(r.won&&s.i===r.cur)){const x=sx(s.gate);if(x<VW+20&&x>-80){   // wall of toy bricks with the number on a sticky note
   for(let y=GY,i=0;y>-30;y-=26,i++){if(i%2)brick(x,y-26,52,26,BRICK[(i*3+s.i)%4]);else{brick(x,y-26,26,26,BRICK[(i+s.i)%4]);brick(x+26,y-26,26,26,BRICK[(i+s.i+2)%4])}}
   g.save();g.translate(x+26,GY-88);g.rotate(-.05);g.fillStyle='rgba(29,35,64,.3)';g.fillRect(-31,-26,66,60);g.fillStyle='#ffe566';g.fillRect(-34,-30,66,60);g.fillStyle='#f2cf3a';g.fillRect(-34,-30,66,11);text(s.q.gate,-1,6,s.q.gate.length>2?28:33,I);g.restore()}}
 }
 for(let i=0;i<trail.length;i++){const p=trail[i];puff(g,save.trail,CX-(r.beat-p.b)*U-10,GY-p.y-13,(i+1)/trail.length,p.n)}
 if(!r.dead){
  const p=r.air?clamp((r.beat-r.jumpAt)/.8,0,1):1,flip=r.won?r.rot:p<1&&!calm?p*p*(3-2*p)*Math.PI*2:0,bob=r.air||calm?0:Math.abs(Math.sin(r.beat*Math.PI*2))*2.5;
  g.save();g.translate(CX,GY-r.y-15-bob);g.rotate(flip);g.scale(1.12,1.12);g.translate(0,-1.5);runner(g,skin(),r.air||r.won?null:r.beat%1);g.restore()}
 if(ring>0&&!calm){g.globalAlpha=ring*.8;g.lineWidth=ring*14;g.strokeStyle='#fff';g.beginPath();g.arc(CX+20,GY-50,(1-ring)*260+20,0,7);g.stroke();g.globalAlpha=1}
 for(const p of parts){g.save();g.globalAlpha=Math.min(1,p.l/p.m*1.6);g.translate(p.x,p.y);g.rotate(p.r*p.l*2);g.fillStyle=p.c;g.fillRect(-p.s/2,-p.s/2,p.s,p.s*.75);g.restore()}
 for(const p of pops){g.globalAlpha=Math.min(1,p.l*2.5);text(p.s,p.big?clamp(p.x,120,VW-120):p.x,p.y,p.big?28:24,p.big?'#fff':'#35cf7c',I);g.globalAlpha=1}
 g.restore();
}
let last=0,acc=0,tn=0;
function advance(dt){
 clock+=dt;R.t+=dt;shake=Math.max(0,shake-dt*1.4);zoom=Math.max(0,zoom-dt*3);ring=Math.max(0,ring-dt*2);
 for(const p of parts){p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=520*dt;p.l-=dt}parts=parts.filter(p=>p.l>0);
 for(const p of pops){p.y-=26*dt;p.l-=dt}for(let i=pops.length;i--;)if(pops[i].l<=0)pops.splice(i,1);
 if(R.dead)return;
 acc+=dt*bpm()/60;while(acc>=DB&&!R.dead){acc-=DB;step()}
 const lt=trail[trail.length-1];if(!lt||R.beat-lt.b>.055||R.beat<lt.b){trail.push({b:R.beat,y:R.y,n:tn++});if(trail.length>18)trail.shift()}
}
let sp='';
function loop(n){
 const dt=Math.min(.05,last?(n-last)/1000:0);last=n;
 if(mode!=='pause')advance(dt);
 Music.tick();draw();
 if(mode==='play'){const t=L.endless?'Walls '+R.smash+' · Best '+Math.max(R.smash,save.best[L.id]||0):pctNow()+'%';if(t!==sp){sp=t;$('pct').textContent=t;$('prog').style.width=pctNow()+'%'}}
 requestAnimationFrame(loop);
}

/* ---------- input ---------- */
function pause(on){if(on&&mode==='play'&&!R.dead&&!R.won){mode='pause';show('pause')}else if(!on&&mode==='pause'){mode='play';show('hud')}}
function retry(){if(performance.now()<retryAt)return;again()}
cv.addEventListener('pointerdown',e=>{e.preventDefault();Sfx.wake();press()});
$('crash').addEventListener('pointerdown',e=>{if(e.target.id==='crash'&&$('cSave').hidden){e.preventDefault();retry()}});
addEventListener('keydown',e=>{
 if(e.target.id==='tag'){if(e.key==='Enter')saveTag();return}
 const go=e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW';
 if(mode==='play'){if(go){e.preventDefault();if(!e.repeat){Sfx.wake();press()}}else if(e.code==='Escape'||e.code==='KeyP')pause(true);else if(e.code==='KeyR'&&!R.dead&&!R.won){newRun(false)}}
 else if(mode==='pause'&&(e.code==='Escape'||e.code==='KeyP'))pause(false);
 else if(mode==='crash'&&!e.repeat&&(go||e.code==='Enter')&&e.target===document.body&&$('cSave').hidden){e.preventDefault();retry()}
 else if(mode==='menu'&&e.code==='Escape')menu('title');
 else if(mode==='menu'&&!$('title').hidden&&go&&e.target===document.body){e.preventDefault();$('bPlay').click()}
});
document.addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b)return;Sfx.wake();
 if(b.dataset.go)menu(b.dataset.go);
 else if(b.dataset.l)play(LEVELS[+b.dataset.l]);
 else if(b.dataset.m){practice=!!+b.dataset.m;tiles()}
 else if(b.dataset.k){const k=b.dataset.k,a=k==='skin'?SKINS:TRAILS,it=a.find(x=>x.id===b.dataset.id);
  if(!save[k+'s'].includes(it.id)){if(save.stars<it.p){b.querySelector('small').textContent='Need '+(it.p-save.stars)+' more';return}save.stars-=it.p;save[k+'s'].push(it.id)}
  save[k]=it.id;store();show('shop')}
});
function saveTag(){const t=$('tag').value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,3);if(!t){$('tag').focus();return}const list=boardOf();list.push({t,n:R.score,s:save.speed});list.sort((a,b)=>b.n-a.n);list.length=Math.min(10,list.length);store();$('cSave').hidden=true}
$('bSave').onclick=saveTag;
$('bPlay').onclick=()=>{practice=false;play(LEVELS[0])};
$('bMute').onclick=()=>{save.music=save.sfx=save.music||save.sfx?0:1;store();show('pause')};
$('bPause').onclick=()=>pause(true);$('bResume').onclick=()=>pause(false);
$('bRestart').onclick=()=>play(L);$('bRetry').onclick=retry;$('bAgain').onclick=()=>play(L);
for(const id of['bQuit','bLevels','bWinLevels'])$(id).onclick=()=>{const quick=L.id==='dash';R=null;menu(quick?'title':'levels')};
$('bNext').onclick=()=>{if(practice){practice=false;play(L)}else play(LEVELS[Math.min(LEVELS.length-1,LEVELS.indexOf(L)+1)])};
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause(true)});
addEventListener('blur',()=>pause(true));

size();menu('title');requestAnimationFrame(loop);

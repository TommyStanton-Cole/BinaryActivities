// Animated background for every activity page.
// Easter egg: click "Mr Stanton-Cole" to cycle through the backgrounds.
(() => {
const c=document.createElement('canvas'), x=c.getContext('2d');
c.setAttribute('aria-hidden','true');
c.style.cssText='position:fixed;left:0;top:0;width:100%;height:100%;z-index:-1;pointer-events:none';
document.body.prepend(c);
const load=(key)=>{try{return localStorage.getItem(key)}catch(e){return null}};
const save=(key,value)=>{try{localStorage.setItem(key,value)}catch(e){}};
let W,H,S,time=0,last=performance.now(),style,paused;
const R=Math.random, pick=a=>a[Math.floor(R()*a.length)], bit=()=>R()<.5?'0':'1';
const sky=(cols,h)=>{const g=x.createLinearGradient(0,0,0,h);cols.forEach((q,i)=>g.addColorStop(i/(cols.length-1),q));return g};

const art={
 circuit:{
  setup(){const lines=[];for(let i=0;i<W*H/11000;i++){let p=[Math.round(R()*W/40)*40,Math.round(R()*H/40)*40],d=Math.floor(R()*4)*2;const pts=[p];
    for(let k=0;k<3;k++){const v=[[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]][d%8],n=40*(1+Math.floor(R()*3));p=[p[0]+v[0]*n,p[1]+v[1]*n];pts.push(p);d+=pick([1,7])}
    const len=pts.slice(1).reduce((t,q,j)=>t+Math.hypot(q[0]-pts[j][0],q[1]-pts[j][1]),0);
    lines.push({pts,len,col:pick(['#19e6c1','#32CD32','#3aa0ff']),speed:40+R()*80,at:R()*len*2,bits:[bit(),bit(),bit(),bit()]})}
   // the tracks never move, so draw them once
   const still=document.createElement('canvas');still.width=W;still.height=H;const t=still.getContext('2d');
   t.fillStyle='#081a33';t.fillRect(0,0,W,H);t.lineWidth=2;t.globalAlpha=.3;
   for(const l of lines){t.strokeStyle=t.fillStyle=l.col;t.beginPath();l.pts.forEach(q=>t.lineTo(...q));t.stroke();
    for(const q of[l.pts[0],l.pts[3]]){t.beginPath();t.arc(q[0],q[1],5,0,7);t.fill()}}
   return{lines,still}},
  draw(dt){x.drawImage(S.still,0,0);x.font='bold 16px monospace';x.textAlign='center';x.textBaseline='middle';
   for(const l of S.lines){const before=l.at;l.at=(l.at+l.speed*dt)%(l.len*2);if(l.at<before)l.bits=l.bits.map(bit);
    l.bits.forEach((b,k)=>{let left=l.at-k*18;if(left<0)return;          // a short train of bits runs along each track
     for(let j=1;j<l.pts.length;j++){const p=l.pts[j-1],q=l.pts[j],n=Math.hypot(q[0]-p[0],q[1]-p[1]);
      if(left<=n){x.globalAlpha=1-k*.2;x.fillStyle=k?l.col:'#eaffff';x.fillText(b,p[0]+(q[0]-p[0])*left/n,p[1]+(q[1]-p[1])*left/n);break}left-=n}})}
   x.globalAlpha=1;x.textBaseline='alphabetic'}},
 rain:{
  setup(){return Array.from({length:Math.ceil(W/26)*2},(_,i)=>({x:13+Math.floor(i/2)*26,y:R()*(H+600),speed:50+R()*130,bits:Array.from({length:8+Math.floor(R()*20)},bit)}))},
  draw(dt){x.fillStyle='#03120c';x.fillRect(0,0,W,H);x.font='bold 20px monospace';x.textAlign='center';
   for(const d of S){d.y+=d.speed*dt;if(d.y-d.bits.length*24>H){d.y=-R()*300}
    if(R()<dt*3)d.bits[Math.floor(R()*d.bits.length)]=bit();
    d.bits.forEach((b,k)=>{const y=d.y-k*24;if(y<-24||y>H+24)return;x.globalAlpha=(1-k/d.bits.length)*.9;x.fillStyle=k?'#32CD32':'#eaffea';x.fillText(b,d.x,y)})}
   x.globalAlpha=1}},
 sunset:{
  setup(){return Array.from({length:180},()=>({x:R()*W,y:R()*H*.35,p:R()*7}))},
  draw(){const hz=H*.6,r=Math.min(W,H)*.3;x.fillStyle=sky(['#14093a','#5a1a72','#e0457b','#ffb25c'],hz);x.fillRect(0,0,W,hz);
   x.fillStyle='white';for(const s of S){x.globalAlpha=.3+.5*Math.abs(Math.sin(time*.8+s.p));x.fillRect(s.x,s.y,2,2)}x.globalAlpha=1;
   const g=x.createLinearGradient(0,hz-r,0,hz);g.addColorStop(0,'#fff27a');g.addColorStop(1,'#ff4f81');x.fillStyle=g;x.beginPath();x.arc(W/2,hz,r,Math.PI,0);x.fill();
   x.fillStyle='#8a2a78';for(let i=0;i<7;i++){const k=(i+time*.3)%7;x.fillRect(0,hz-r*.55+k*r*.08,W,2+k*1.6)}
   x.fillStyle='#10062b';x.fillRect(0,hz,W,H-hz);x.strokeStyle='#22e5ff';x.lineWidth=2;
   for(let i=-24;i<=24;i++){x.beginPath();x.moveTo(W/2+i*22,hz);x.lineTo(W/2+i*230,H);x.stroke()}
   for(let i=0;i<13;i++){const y=hz+Math.pow(((i+time*.6)%13)/12,2)*(H-hz);x.beginPath();x.moveTo(0,y);x.lineTo(W,y);x.stroke()}}},
 pixels:{
  setup(){const cells=[];for(let i=0;i<W/56;i++)for(let j=0;j<H/56;j++){const edge=Math.abs(i*56+28-W/2)/(W/2);
    if(R()<edge*edge*.85)cells.push({x:i*56,y:j*56,col:pick(['#32CD32','#19c8d8','#3a8dff','#8a5cf6','#ffb020']),p:R()*7,v:.3+R()*.8,b:R()<.35?bit():''})}return cells},
  draw(dt){x.fillStyle='#eef7ff';x.fillRect(0,0,W,H);x.font='bold 24px monospace';x.textAlign='center';
   for(const q of S){x.globalAlpha=.15+.65*(.5+.5*Math.sin(time*q.v+q.p));x.fillStyle=q.col;x.beginPath();x.roundRect(q.x+4,q.y+4,48,48,9);x.fill();
    if(q.b){if(R()<dt*.3)q.b=bit();x.globalAlpha=.9;x.fillStyle='white';x.fillText(q.b,q.x+28,q.y+37)}}
   x.globalAlpha=1}}
};

const names=Object.keys(art);
style=names.includes(load('background'))?load('background'):'circuit';
const saved=load('backgroundPaused');
paused=saved===null?matchMedia('(prefers-reduced-motion: reduce)').matches:saved==='yes';

function reset(){W=c.width=innerWidth;H=c.height=innerHeight;S=art[style].setup();art[style].draw(0)}
function loop(now){const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;if(!paused){time+=dt;art[style].draw(dt)}requestAnimationFrame(loop)}

// small pause button in the bottom-left corner
const button=document.createElement('button');
button.type='button';
button.style.cssText='position:fixed;left:10px;bottom:10px;z-index:1000;width:34px;height:34px;padding:0;margin:0;font-size:14px;border:1px solid #888;border-radius:50%;background:white;color:#333;cursor:pointer';
const label=()=>{button.textContent=paused?'\u25B6':'\u275A\u275A';button.title=paused?'Play background':'Pause background';button.setAttribute('aria-label',button.title)};
button.onclick=()=>{paused=!paused;save('backgroundPaused',paused?'yes':'no');label()};
document.body.appendChild(button);

const secret=document.querySelector('.credit');
if(secret)secret.addEventListener('click',()=>{style=names[(names.indexOf(style)+1)%names.length];save('background',style);reset()});

// keep the footer links readable on the darker backgrounds
const footer=document.querySelector('footer');
if(footer)Object.assign(footer.style,{background:'rgba(255,255,255,0.92)',width:'fit-content',margin:'40px auto 0',padding:'6px 14px',borderRadius:'8px'});

addEventListener('resize',reset);
label();reset();requestAnimationFrame(loop);
})();

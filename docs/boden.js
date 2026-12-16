'use strict'
const $=q=>document.querySelector(q)
const c=$('canvas'),g=c.getContext('2d'),action=$('#action')
const zone=Number(new URLSearchParams(location.search).get('zone'))
const names=['Eisbecken','Hochland','Krater']
$('h1').textContent='Nereid · '+names[zone]
const {sin,cos,PI,hypot,min,max}=Math
let seed=153+zone
function random(){seed=seed*16807%2147483647;return seed/2147483647}
function resize(){c.width=innerWidth;c.height=innerHeight}
resize();addEventListener('resize',resize)
// Die Bodenebene wird vertikal verkürzt. Höhen werden separat gezeichnet.
const tilt=.62
const ground=document.createElement('canvas')
ground.width=2400;ground.height=1600
const bg=ground.getContext('2d'),pixels=bg.createImageData(2400,1600)
const color=[[93,139,163],[135,107,81],[133,74,63]][zone]
for(let y=0;y<1600;y++)for(let x=0;x<2400;x++){
 const a=x/81+sin(y/100), b=y/49+cos(a*.7)
 const h=sin(a+sin(b*2)*.3)+cos(b+sin(a*2))+sin(4*a+b)*.28
 const v=.86+h*.12+random()*.14+.035*sin(10*h+sin(x/9))
 const i=4*(y*2400+x)
 for(let k=0;k<3;k++)pixels.data[i+k]=color[k]*v+(k===2?18:0)
 pixels.data[i+3]=255
}
bg.putImageData(pixels,0,0)
function shape(ctx,col,...points){
 ctx.beginPath();for(const p of points)ctx.lineTo(...p)
 ctx.closePath();ctx.fillStyle=col;ctx.fill()
}
for(let i=0;i<5500;i++){
 const x=random()*2400,y=random()*1600,r=1+random()**7*25
 bg.save();bg.translate(x,y);bg.scale(r,r*(.5+random()))
 shape(bg,'#0b172b55',[-1,0],[1,-.4],[2.5,.65],[1,.8])
 shape(bg,'#364354',[-1,0],[-.5,-.65],[.38,-.9],[1,0],[.1,.35])
 shape(bg,'#84909a',[-1,0],[-.5,-.65],[.38,-.9],[0,-.2])
 shape(bg,'#576678',[-1,0],[0,-.2],[.1,.35])
 bg.restore()
}
const unit=(x,y)=>({x,y,angle:.5,step:0,target:null})
const core=unit(0,0),workers=[],keys=new Set()
const nodes=['Eisen','Silizium','Eis'].map((name,i)=>{
 const angle=i*2*PI/3-.54+zone*.6
 return {name,x:cos(angle)*260,y:sin(angle)*260,col:['#ffaf55','#88ffe9','#bfcaff'][i],found:false,built:false}
})
const distance=(a,b)=>hypot(a.x-b.x,a.y-b.y)
let transition=0,stage=0,paused=false,zoom=1,time=0,turn=1,cu=2
const clamp=n=>max(-390,min(390,n))
function move(u,dx,dy,speed,dt){
 const d=hypot(dx,dy)
 if(!d)return
 const step=min(speed*dt,d)
 u.angle=Math.atan2(dy,dx)
 u.x=clamp(u.x+step*dx/d);u.y=clamp(u.y+step*dy/d)
 u.step+=step*.12
}
function info(){
 const found=nodes.filter(n=>n.found).length,built=nodes.filter(n=>n.built).length
 $('#phase').textContent=['01 / Direkte Steuerung','02 / Echtzeitstrategie','03 / Rundenstrategie'][stage]
 $('#task').textContent=paused?'Simulation angehalten':stage===0?
 found===3?'Wähle den Standort für den Solarkern.':'Alle drei Rohstoffe ansteuern · WASD, Pfeile oder Ziel antippen':
 stage===1?built===3?'Versorgung steht. Verwaltung übernehmen.':'Vorkommen antippen, um freie Baudrohnen zu entsenden.':
 cu>=8?'Archiv online · Mission abgeschlossen':'Ziel 8 CU · Ausbau erzeugt 2 Wärme. Bei 4 kühlen.'
 $('#stats').textContent=stage===0?'Proben '+found+'/3':stage===1?'Stationen '+built+'/3 · Frei '+workers.filter(w=>!w.target).length:'Runde '+turn+' · '+cu+' CU · Wärme '+heat+'/4'
 action.hidden=paused||[found<3,built<3||zoom>overview()+.01,cu>=8||heat>2][stage]
 action.textContent=['Solarkern entfalten','Planung starten','Ausbau +2 CU'][stage]
 cool.hidden=paused||stage!==2||cu>=8||!heat
}
let heat=0
const cool=document.createElement('button')
cool.textContent='Kühlen −3';$('footer').append(cool)
cool.onclick=()=>{heat=max(0,heat-3);turn++;info()}
action.onclick=()=>{
 if(!stage){
  core.target=null;workers.push(unit(core.x-10,core.y),unit(core.x+10,core.y));stage++
 }else if(stage===1)stage++
 else {cu+=2;heat+=2;turn++}
 info()
}
function pause(value){
 paused=value;keys.clear();$('#pause').textContent=paused?'Weiter':'Pause';info()
}
$('#pause').onclick=()=>pause(!paused)
onblur=()=>pause(true)
onkeydown=e=>{if(e.key==='Escape'&&!e.repeat)pause(!paused);keys.add(e.key.toLowerCase())}
onkeyup=e=>keys.delete(e.key.toLowerCase())
function overview(){return min(.86,c.width/980,c.height/980)}
const focus=()=>({x:core.x*(1-transition),y:core.y*(1-transition)})
c.onpointerdown=e=>{
 if(paused)return
 const hit=nodes.find(p=>Math.abs(p.labelX-e.clientX)<49&&Math.abs(p.labelY-e.clientY)<16)
 const x=(e.clientX-c.width/2)/zoom+focus().x,y=(e.clientY-c.height/2)/zoom/tilt+focus().y
 if(!stage)core.target=hit||{x:clamp(x),y:clamp(y)}
 else if(stage===1){
  const w=workers.find(u=>!u.target)
  const n=nodes.find(p=>(hit?p===hit:hypot((x-p.x)*zoom,(y-p.y)*tilt*zoom)<45)&&!p.built&&!workers.some(u=>u.target===p))
  if(w&&n){w.target=n;info()}
 }
}
function tick(dt){
 time+=dt
 if(!stage){
 const key=(a,b)=>Number(keys.has(a)||keys.has(b))
 const x=key('d','arrowright')-key('a','arrowleft'),y=key('s','arrowdown')-key('w','arrowup')
 if(x||y){core.target=null;move(core,x*100,y*100,140,dt)}
 else if(core.target)move(core,core.target.x-core.x,core.target.y-core.y,140,dt)
 for(const n of nodes)if(!n.found&&distance(core,n)<45){n.found=true;info()}
 }else{
 transition=min(1,transition+dt);zoom=1+(overview()-1)*transition
 for(const w of workers)if(w.target){
 const n=w.target;move(w,n.x-w.x,n.y-w.y,100,dt)
 if(distance(w,n)<2){n.built=true;w.target=null;info()}
 }
 if(stage===1&&nodes.every(n=>n.built))info()
 }
}
function oval(x,y,r,col){
 g.beginPath();g.ellipse(x,y,r,r*tilt,0,0,2*PI);g.fillStyle=col;g.fill()
}
function line(x,y,a,b,col,width){
 g.beginPath();g.moveTo(x,y);g.lineTo(a,b);g.strokeStyle=col;g.lineWidth=width;g.stroke()
}
function drone(u,size){
 g.save();g.translate(u.x,u.y*tilt);g.scale(size,size)
 oval(8,5,39,'#06132266')
 const deployed=stage&&u===core
 for(let i=0;i<6;i++){
 const a=u.angle+PI/6+i*PI/3,x=cos(a),y=sin(a)*tilt
 const lift=deployed?0:max(0,sin(u.step+i*PI))*9
 const reach=deployed?70:52
 const stride=deployed?0:cos(u.step+i*PI)*9;const foot=[x*reach+stride*cos(u.angle),y*reach-lift+stride*sin(u.angle)*tilt]
 const knee=[x*36,y*36-31+lift*.3]
 for(const [col,width] of [['#102131',10],['#abbec3',5]]){
 line(x*14,y*14-16,...knee,col,width)
 line(...knee,...foot,col,width-2)
 }
 oval(...foot,6,'#142335');oval(...knee,6,'#314450');oval(...knee,3,'#83ffe9')
 }
 for(const [z,r,col] of [[12,26,'#101d2a'],[19,26,'#647786'],[24,24,'#edf6ec'],[26,15,'#263643'],[28,10,'#0d1926'],[30,6,'#60ffed']]){
 shape(g,col,...Array.from({length:6},(_,i)=>[cos(i*PI/3)*r,sin(i*PI/3)*r*tilt-z]))
 }
 if(deployed)for(const side of [-1,1]){
 g.fillStyle='#153754';g.fillRect(side*45-19,-39,38,28)
 for(let j=0;j<=4;j++)line(side*45-19+9.5*j,-39,side*45-19+9.5*j,-11,'#81b5cf',1)
 }
 g.restore()
}
function draw(){
 const w=c.width,h=c.height
 g.fillStyle='#0b1722';g.fillRect(0,0,w,h)
 g.save();g.translate(w/2,h/2);g.scale(zoom,zoom);g.translate(-focus().x,-focus().y*tilt)
 g.drawImage(ground,-1200,-800)
 g.strokeStyle='#c2ffff88';g.lineWidth=2;g.setLineDash([9,9])
 g.strokeRect(-390,-390*tilt,780,780*tilt)
 for(const n of nodes)if(n.built)line(core.x,core.y*tilt,n.x,n.y*tilt,'#64ffdc',3)
 for(const u of [core,...workers])if(u.target)line(u.x,u.y*tilt,u.target.x,u.target.y*tilt,'white',2)
 g.setLineDash([])
 for(const n of nodes){
 const x=n.x,y=n.y*tilt
 oval(x,y,36,'#08152288')
 g.strokeStyle=n.col;g.stroke()
 for(const d of [-12,0,14]){
 const tip=y-34+Math.abs(d)
 shape(g,n.col,[x+d-10,y],[x+d,tip],[x+d+9,y],[x+d,y+6])
 shape(g,'#11254377',[x+d,tip],[x+d+9,y],[x+d,y+6])
 }
 if(n.built){line(x,y,x,y-54,'#113043',7);oval(x,y-54,9,'#73ffe9')}
 }
 drone(core,1)
 for(const u of workers)drone(u,.46)
 g.restore()
 for(const n of nodes){
 let dx=(n.x-focus().x)*zoom,dy=(n.y-focus().y)*tilt*zoom
 const factor=stage?1:min(1,(w/2-57)/Math.abs(dx),(h/2-126)/(Math.abs(dy)||1))
 const label=(n.built||(!stage&&n.found)?'✓ ':workers.some(u=>u.target===n)?'… ':'')+n.name
 const x=w/2+dx*factor,y=h/2+dy*factor+(stage?22:34)
 n.labelX=x;n.labelY=y
 g.fillStyle='#071421ee';g.fillRect(x-48,y-13,96,26)
 g.fillStyle=n.col;g.font='bold 13px monospace';g.textAlign='center';g.fillText(label,x,y+5)
 }
}
let last=performance.now()
function frame(now){
 if(!paused){tick(min(.08,(now-last)/1000));draw()}
 last=now;requestAnimationFrame(frame)
}
info();requestAnimationFrame(frame)

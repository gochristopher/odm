"use strict";
// Both galleries are manual. Keep inactive frames out of the keyboard order.
for (const region of document.querySelectorAll("[data-rotator]")) {
  const frames = [...region.querySelectorAll("[data-frame]")];
  const counter = region.querySelector("[data-count]");
  region.style.setProperty("--total", frames.length);
  let index = 0;
  const change = (step) => {
    index = (index + step + frames.length) % frames.length;
    frames.forEach((frame, i) => {
      frame.inert = i !== index;
      frame.classList.toggle("active", i === index);
      if (i !== index) frame.setAttribute("aria-hidden", "true");
      else frame.removeAttribute("aria-hidden");
    });
    counter.textContent = String(index + 1).padStart(2, "0");
    region.style.setProperty("--index", index);
    region.dispatchEvent(new CustomEvent("slidechange", {detail:index}));
  };
  for (const btn of region.querySelectorAll("[data-step]"))
    btn.addEventListener("click", () => change(Number(btn.dataset.step)));
  region.addEventListener("keydown", (e) => {
    if (!e.target.closest("[data-step]")) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      change(e.key === "ArrowRight" ? 1 : -1);
    }
  });
  let start = null;
  region.addEventListener(
    "touchstart",
    (e) => {
      start = e.touches.length === 1 && !e.target.closest("button,a") ? e.touches[0] : null;
    },
    { passive: true },
  );
  region.addEventListener(
    "touchend",
    (e) => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX,
        dy = e.changedTouches[0].clientY - start.clientY;
      if (Math.abs(dx) > 55 && Math.abs(dx) > Math.abs(dy) * 1.8) change(dx < 0 ? 1 : -1);
      start = null;
    },
    { passive: true },
  );
}
const mast = document.querySelector(".mast");
const toggle = mast.querySelector(".hamburger");
const menu = document.getElementById("primary");
function showMenu(open) {
  mast.classList.toggle("expanded", open);
  toggle.setAttribute("aria-expanded", String(open));
  toggle.setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
  if (open) menu.querySelector("a").focus({ preventScroll: true });
}
toggle.addEventListener("click", () => showMenu(!mast.classList.contains("expanded")));
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && mast.classList.contains("expanded")) {
    showMenu(false);
    toggle.focus();
  }
});
document.addEventListener("click", (e) => {
  if (mast.classList.contains("expanded") && (!mast.contains(e.target) || e.target.closest("a")))
    showMenu(false);
});
mast.addEventListener("focusout", (e) => {
  if (e.relatedTarget && !mast.contains(e.relatedTarget)) showMenu(false);
});
matchMedia("(min-width: 901px)").addEventListener("change", () => showMenu(false));
const project = document.getElementById("project");
for (const item of document.querySelectorAll(".campaign")) {
  item.querySelector("button").addEventListener("click", () => {
    project.querySelector(".art").replaceChildren(item.querySelector(".press").cloneNode(true));
    project.querySelector("h3").textContent = item.querySelector(".caption").textContent.trim();
    for (const selector of [".format", ".description"])
      project.querySelector(selector).textContent = item.querySelector(selector).textContent;
    project.showModal();
    project.scrollTop = 0;
  });
}
project.querySelector(".close").addEventListener("click", () => project.close());
project.querySelector("a").addEventListener("click", () => project.close());
project.addEventListener("click", (e) => {
  if (e.target === project) project.close();
});


// Overdrive / tracking shots. All paths are registered to the original photo pixels.
(() => {
  const get = (s, p=document) => p.querySelector(s);
  const all = (s, p=document) => [...p.querySelectorAll(s)];
  const pref = matchMedia('(prefers-reduced-motion: reduce)');
  const clamp = v => Math.min(1, Math.max(0, v));
  const wave = t => .5-.5*Math.cos(t*Math.PI);
  const phase = n => n-Math.floor(n);
  const TAU = 2*Math.PI;
  const root = document.documentElement;
  let paused = pref.matches, previous=0, frame=0;
  const shots=[], runners=new Set();
  const controls=all('.motion-control');
  const drawer = (file) => {
    const image = new Image(); image.decoding='async'; image.src=file; return image;
  };
  const loaded = img => img.complete && img.naturalWidth > 0;
  const inView = (target, change, threshold=0, rootMargin='0px') => {
    if(!('IntersectionObserver' in window)) { change(true); return; }
    const io = new IntersectionObserver(entries=>{
      for(const e of entries) change(e.isIntersecting && e.intersectionRatio>=threshold);
    },{threshold,rootMargin});
    io.observe(target);
  };
  function start() {
    if(!frame && !document.hidden && !paused && runners.size) frame=requestAnimationFrame(loop);
  }
  function loop(now) {
    frame=0;
    if(paused || document.hidden || !runners.size){previous=0;return;}
    const ms=previous ? now-previous : 16.67;
    if(ms>=15) {
      previous=now;
      for(const run of runners) run(ms*.001);
    }
    start();
  }
  function runIf(fn, active) {
    if(active){ runners.add(fn); start(); } else runners.delete(fn);
    if(!runners.size) previous=0;
  }
  function covers(img,w,h,sourceW,sourceH){
    const [px,py]=getComputedStyle(img).objectPosition.split(' ').map(v=>parseFloat(v)*.01);
    const k=Math.max(w/sourceW,h/sourceH);
    return {x:(w-k*sourceW)*px,y:(h-k*sourceH)*py,k};
  }
  // Only run a scene while it is onscreen and its gallery frame is active.
  function shoot(selector, paint, hero=false) {
    const stage=get(selector), img=get('img',stage), c=get('canvas',stage);
    const g=c.getContext('2d'); if(!g) return;
    let time=0, visible=false, matrix=null, extras=null;
    // Cap buffer size, and drop resolution on sustained slow frames rather than slowing the car.
    let frameCost=0, density=1;
    const lead=stage.closest('.scene');
    const update=()=>{
      const w=stage.offsetWidth,h=stage.offsetHeight;
      if(!w || !h) return;
      const phone=hero && matchMedia('(max-width:700px)').matches;
      const [sw,sh]=hero ? (phone?[2624,3380]:[3500,2130]):[1920,1440];
      const {x,y,k}=covers(img,w,h,sw,sh);
      const dpr=density*Math.min(devicePixelRatio||1,hero?1.25:1.6, (hero?1650:1792)/w);
      c.width=Math.round(w*dpr); c.height=Math.round(h*dpr);
      matrix=[k*dpr,0,0,k*dpr,(x-(phone?1020*k:0))*dpr,(y+(phone?782*k:0))*dpr];
    };
    const draw = dt => {
      if(!matrix || !loaded(img)) return;
      if (density===1 && dt>0 && dt<.5) {
        frameCost=Math.max(0,frameCost+(dt>.043?1:-1));
        if(frameCost>=14){density=.76;update();}
      }
      time+=Math.min(dt,.094);
      g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,c.width,c.height);
      g.setTransform(...matrix); g.save();
      paint(g,time,img,extras); g.restore();
      if(!c.classList.contains('ready')) c.classList.add('ready');
    };
    const ready=()=>{
      const on=visible && (!lead || lead.classList.contains('active')) && loaded(img);
      if(on && hero && !extras && !paused) extras=[drawer(stage.dataset.wall),drawer(stage.dataset.road)];
      if(on && !matrix && !paused) update();
      if(on && paused && time>0 && matrix && !c.classList.contains('ready')) draw(0);
      runIf(draw,on && !paused);
    };
    function reset(){
      if(!matrix) return;
      update(); if(visible) draw(0);
    }
    if('ResizeObserver' in window) new ResizeObserver(reset).observe(stage);
    window.addEventListener('resize',reset,{passive:true});
    img.addEventListener('load',()=>{reset();ready()});
    if(hero) get('.hero').addEventListener('slidechange',ready);
    inView(stage,state=>{visible=state;ready()}); shots.push(ready);
  }
  const outside = new Path2D(`M-100 -1200 H4200 V3200 H-100Z
    M1504 1208 Q1516 1157 1575 1092 Q1611 1011 1697 988 Q1800 945 2021 899
    L2015 870 Q2027 829 2074 822 L2085 826 Q2204 713 2252 697
    Q2370 645 2605 638 Q2782 629 2917 664 Q2997 657 3103 663 L3125 669 3165 672 3187 660
    Q3200 667 3194 700 L3158 723 3119 715 3112 742 3098 758 3101 765
    Q3180 784 3198 804 L3214 835 3235 877 Q3248 947 3236 1052 L3850 1037 V1391
    Q3360 1515 2854 1565 Q2470 1583 2100 1601 Q1900 1595 1684 1531 L1538 1480
    Q1501 1450 1502 1413 L1518 1394 Q1494 1290 1504 1208Z`);
  // Motion-blurred, elliptical spokes sit inside each rim. The caliper, outer rim and body stay put.
  function buildRotor(){
    const tile=document.createElement('canvas');tile.width=tile.height=336;
    const a=tile.getContext('2d');a.translate(168,168);
    for(let i=0;i<5;i++){
      a.rotate(TAU/5);
      for(let n=-16;n<=16;n++){
        a.save();a.rotate(n*.019);a.fillStyle=`rgba(149,164,178,${.042*Math.exp(-n*n/95)})`;
        a.beginPath();a.moveTo(31,-7);a.lineTo(155,-24);a.lineTo(157,-3);a.lineTo(30,8);a.fill();
        a.rotate(.39);a.fillStyle=`rgba(0,3,6,${.049*Math.exp(-n*n/95)})`;
        a.fillRect(40,-15,116,38);a.restore();
      }
    }
    a.globalCompositeOperation='destination-in';
    const mask=a.createRadialGradient(0,0,0,0,0,168);
    for(const [stop,ink] of [[0,'#0000'],[.165,'#0000'],[.34,'#000'],[.74,'#000'],[.97,'#0000']]) mask.addColorStop(stop,ink);
    a.fillStyle=mask;a.fillRect(-168,-168,336,336);return tile;
  }
  let rotor;
  function wheel(g,t,x,y,rx,ry,angle){
    if(!rotor) rotor=buildRotor();
    g.save();g.translate(x,y);g.rotate(angle);g.scale(rx,ry);g.rotate(-t*9.2);
    g.drawImage(rotor,-1,-1,2,2);g.restore();
  }
  function band(g, image, slope, w, top,h,offset){
    if(!image || !loaded(image))return;
    g.save();g.transform(1,-slope,0,1,0,0);
    for(let x=offset%w-w;x<3700;x+=w)g.drawImage(image,x,top,w+1.1,h);
    g.restore();
  }
  // A soft horizontal brush, drawn in the perspective of the road.
  function dash(g,x,y,length,thickness,slope,rgb,opacity){
    g.save(); g.translate(x,y);g.transform(1,slope,0,1,0,0);
    const gradient=g.createLinearGradient(0,0,length,0);
    gradient.addColorStop(0,`rgba(${rgb},0)`);gradient.addColorStop(.19,`rgba(${rgb},${opacity})`);
    gradient.addColorStop(.72,`rgba(${rgb},${opacity})`);gradient.addColorStop(1,`rgba(${rgb},0)`);
    g.fillStyle=gradient;g.fillRect(0,-thickness*.5,length,thickness);g.restore();
  }
  // Only the top crescent of the steering wheel clears the dash in this photograph.
  // Move its actual leather texture in an ellipse, behind a fixed windshield and dash mask.
  const rim = new Path2D(`M2523 850 C2539 836 2554 829 2571 828
    C2594 826 2616 838 2630 859 L2625 869 Q2621 875 2614 881 L2602 877
    Q2611 869 2614 861 C2594 844 2565 839 2540 850 Z`);
  const steeringPatches = new WeakMap();
  function steering(g,t,img){
    const phone=img.naturalHeight>img.naturalWidth;
    let patch=steeringPatches.get(img);
    if(!patch || patch.source!==img.currentSrc || patch.phone!==phone){
      const layer=document.createElement('canvas');layer.width=326;layer.height=180;
      const p=layer.getContext('2d');p.imageSmoothingQuality='high';
      const wide=phone?2624:3500, high=phone?3380:2130;
      const sx=img.naturalWidth/wide, sy=img.naturalHeight/high;
      p.drawImage(img,(2500-(phone?1020:0))*sx,(792+(phone?782:0))*sy,163*sx,90*sy,0,0,326,180);
      patch={layer,phone,source:img.currentSrc};steeringPatches.set(img,patch);
    }
    const turn=.104*Math.sin(.97*t-.8)+.044*Math.sin(1.73*t+.22)+.016*Math.sin(2.61*t);
    g.save();g.clip(rim);g.translate(2575,898);g.scale(1,.955);g.rotate(turn);g.scale(1,1/.955);
    g.globalAlpha=.78;g.drawImage(patch.layer,-75,-106,163,90);
    // A lightly worn twelve-o'clock registration stripe and two thin seams catch the cabin light.
    const stripe=g.createLinearGradient(0,-70,0,-54);
    stripe.addColorStop(0,'#596349');stripe.addColorStop(.23,'#95a77b');
    stripe.addColorStop(.54,'#737e63');stripe.addColorStop(.90,'#3a413a');stripe.addColorStop(1,'#182222');
    g.fillStyle=stripe;g.globalAlpha=.82;g.beginPath();g.moveTo(-3.65,-70.5);g.lineTo(3.35,-70.5);
    g.lineTo(2.95,-54.7);g.lineTo(-3.1,-54.7);g.closePath();g.fill();
    g.strokeStyle='#101818';g.lineWidth=1.3;g.beginPath();g.moveTo(-4.5,-70);g.lineTo(-3.7,-54);g.moveTo(4.3,-70);g.lineTo(3.6,-54);g.stroke();
    g.restore();
  }

  function motorway(g,t,img,strip){
    g.save();g.clip(outside,'evenodd');
    band(g,strip?.[0],.119,2400,-360,1560,t*1370);
    band(g,strip?.[1],.25,3072,1120,1640,t*2880);
    // Expansion stripes, reflected guardrail light and dashed edge paint.
    for(let x=t*2010%1960-1960;x<3700;x+=1960){
      dash(g,x,1034-x*.122,680,11,-.122,'200,210,210',.19);
      dash(g,x-12,1049-x*.122,704,3,-.122,'230,234,235',.33);
      dash(g,x+405,1130-(x+405)*.15,1050,28,-.15,'188,193,202',.08);
    }
    for(let i=0;i<14;i++){
      const y0=1515+(i*413)%1050, slope=.24+(y0-1365)*.00019;
      const x=phase((t*(2110+i*78)+i*1749)/4760)*4760-1050;
      dash(g,x,y0-x*slope,480+i%5*103,2+i%4*1.8,-slope,i%3?'225,230,233':'3,6,9',i%3?.15:.16);
    }
    for(let x=t*3040%2480-2480;x<3700;x+=2480){
      dash(g,x,1984-.34*x,954,36,-.34,'230,233,227',.63);
      dash(g,x+30,1974-.34*x,880,8,-.34,'245,247,244',.24);
    }
    g.restore();
    steering(g,t,img);
    wheel(g,t,2549,1260,90,164,.055);wheel(g,t,3175,1023,50,121,-.035);
  }
  // In the second photograph the horizon meets the lane at (1034,664).
  // Keep the mirror, A-pillar, driver and the overtaking vehicle outside the roadway.
  const roadWindow=new Path2D(`M-10 -10 H1620 Q1322 405 1124 652 Q1052 749 1024 870 L1008 877
    Q1024 788 847 850 Q832 888 863 921 L967 926 L924 1450 H130 L400 1159 Q745 974 752 855
    Q741 736 560 703 Q447 659 -10 733 Z`);
  const windshield=new Path2D('M1172 739 Q1229 646 1347 665 L1497 673 1517 701 1519 735 1581 747 1595 711 1688 724 1679 792 Q1400 788 1240 824Z');
  function segment(g,x,y,dx,dy,from,to,r1,r2,color,alpha){
    const d=Math.hypot(dx,dy),nx=-dy/d,ny=dx/d;
    const px=x+from*dx,py=y+from*dy,qx=x+to*dx,qy=y+to*dy;
    const grad=g.createLinearGradient(px,py,qx,qy);
    grad.addColorStop(0,`rgba(${color},0)`);grad.addColorStop(.13,`rgba(${color},${alpha*.8})`);
    grad.addColorStop(.74,`rgba(${color},${alpha})`);grad.addColorStop(1,`rgba(${color},0)`);
    g.beginPath();g.moveTo(px+nx*r1,py+ny*r1);g.lineTo(qx+nx*r2,qy+ny*r2);
    g.lineTo(qx-nx*r2,qy-ny*r2);g.lineTo(px-nx*r1,py-ny*r1);g.closePath();g.fillStyle=grad;g.fill();
  }
  const cold='225,243,255',white='248,252,255',shadow='7,14,20';
  function approaching(g,x,y,dx,dy,count,speed,width,color,brightness){
    for(let i=0;i<count;i++){
      // Constant speed in world space projects to increasing speed on screen.
      const u=phase((speed+i)/count), k=(Math.exp(3.1*u)-1)/21.2;
      const b=.018+1.22*k, a=.005+.90*k;
      const intensity=brightness*clamp(u*5)*clamp((1-u)*10);
      segment(g,x,y,dx,dy,a,b,width*a+.4,width*b+.4,color,intensity);
    }
  }
  function gauge(g,x,y,angle,length,r){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(r,r);
    g.shadowColor='#ff5d38';g.shadowBlur=5;g.lineCap='round';
    g.beginPath();g.moveTo(0,3);g.lineTo(0,-length);g.strokeStyle='#ff754e';g.lineWidth=3.7;g.stroke();
    g.shadowBlur=0;g.strokeStyle='#ffeae2';g.lineWidth=1.45;g.stroke();
    g.fillStyle='#c4beba';g.beginPath();g.arc(0,0,3.2,0,TAU);g.fill();
    g.fillStyle='#281f1d';g.beginPath();g.arc(0,0,1.8,0,TAU);g.fill();g.restore();
  }
  function tunnel(g,t,img){
    // Slow surges between shifts modulate both optic flow and the instrument cluster.
    const cycle=phase(t/6.6), gear=phase(t/3.3);
    const rev=gear<.79 ? wave(gear/.79):1-wave((gear-.79)/.21);
    const dist=t-.137*Math.sin(t*TAU/3.3);
    g.save();g.clip(roadWindow);
    // Two layers of the actual pavement moving out from the same focal point.
    for(let i=0;i<2;i++){
      const q=phase(dist*.86+i*.5),sum=1+.36*q*q;
      g.save();g.translate(1034,664);g.scale(sum,sum);g.translate(-1034,-664);
      g.globalAlpha=.32*wave(q*2);
      g.drawImage(img,774,666,320,157,774,666,320,157);g.restore();
    }
    // Ceiling lamps race toward opposite corners. Alternating strips of shade separate them.
    for(const [dx,dy,wide] of [[-1300,-433,27],[547,-713,20]]){
      approaching(g,1034,660,dx,dy,7,dist*2.95,wide*1.34,shadow,.46);
      approaching(g,1034,660,dx,dy,7,dist*2.95+.49,wide*1.82,cold,.24);
      approaching(g,1034,660,dx,dy,7,dist*2.95+.49,wide*.51,white,.97);
    }
    approaching(g,1034,664,-1050,127,6,dist*2.62,20,cold,.65);
    approaching(g,1034,664,-1050,186,6,dist*2.62,12,shadow,.56);
    approaching(g,1034,664,-584,710,5,dist*2.35,28,shadow,.33);
    approaching(g,1034,664,-584,710,5,dist*2.35+.51,23,white,.87);
    approaching(g,1034,664,-314,804,4,dist*2.1,54,cold,.13);
    approaching(g,1034,664,-1071,540,4,dist*2.1+.3,38,shadow,.21);
    for(let i=0;i<11;i++){
      const q=phase(dist*.65+i*.371),k=.018+1.1*q*q*q;
      const dx=-1120+i*97;
      segment(g,1034,664,dx,680,k,k*1.55,1.9*k,5*k, i%2?white:shadow,.24*clamp(q*7));
    }
    g.restore();g.save();g.clip(windshield);
    approaching(g,1034,662,873,159,5,dist*2.6,45,shadow,.59);
    approaching(g,1034,662,873,171,5,dist*2.6+.4,22,cold,.67);
    approaching(g,1034,662,710,363,5,dist*2.1,18,white,.57);
    g.restore();
    // Erase only the resting needle in the source photo, not the dial's printed ticks.
    g.save();g.lineCap='round';g.beginPath();g.moveTo(1284.8,884.7);g.lineTo(1293.8,908.7);
    g.lineWidth=6.5;g.strokeStyle='#0a0f11';g.stroke();g.restore();
    gauge(g,1294,908,-.59+rev*1.63+wave(cycle*2)*.21+.012*Math.sin(31*t),26,1);
    gauge(g,1351,938,-.47+wave(cycle*2)*1.51+rev*.16,23,.71);
  }
  shoot('.tracking-shot',motorway,true);
  shoot('.tunnel-shot',tunnel);

  // A marquee can be previewed by pointing and held by tapping or using Enter.
  const makes=all('.make');
  function pin(choice){ for(const mark of makes) mark.setAttribute('aria-pressed',String(choice===mark)); }
  for(const mark of makes){
    mark.addEventListener('pointerenter',e=>{
      if(e.pointerType!=='touch'){
        if(mark.getAttribute('aria-pressed')!=='true')pin(null);
        mark.classList.add('pointed');
      }
    });
    mark.addEventListener('pointerleave',()=>mark.classList.remove('pointed'));
    mark.addEventListener('click',()=>pin(mark.getAttribute('aria-pressed')==='true'?null:mark));
    mark.addEventListener('blur',()=>pin(null));
  }
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('.make'))pin(null)},{passive:true});
  document.addEventListener('keydown',e=>{ if(e.key==='Escape')pin(null) });

  // The selected car is a small rectangle of a transparent tint made from the same photo.
  // Keep the original glass, shadows and highlights. Coordinates are in image space.
  const slots=[[0,0,75,128],[75,0,81,132],[156,0,80,137],[236,0,77,136],[313,0,78,131],[391,0,80,131],[471,0,80,142],[551,0,78,138],[629,0,78,144],[707,0,77,134],[784,0,79,133],[863,0,80,138],[943,0,81,133],[1024,0,80,135],[1104,0,76,136],[0,128,79,135],[79,132,80,133],[159,137,79,135],[238,136,77,133],[315,131,78,132],[393,131,78,133],[471,142,77,132],[548,138,79,137],[627,144,78,133],[705,134,78,136],[783,133,79,135],[862,138,80,135],[942,133,79,133],[1021,135,78,134],[1099,136,81,135],[0,263,79,132],[79,265,79,130],[158,272,80,129],[238,269,78,131],[316,263,78,129],[394,264,78,130],[472,274,77,127],[549,275,77,129],[626,277,77,130],[703,270,79,129],[782,268,78,132],[860,273,79,131],[939,266,80,128],[1019,269,81,130],[1100,271,80,131],[0,395,81,129],[81,395,82,129],[163,401,79,126],[242,400,78,131],[320,392,77,128],[397,394,76,129],[473,401,76,127],[549,404,76,128],[625,407,79,127],[704,399,78,129],[782,400,78,128],[860,404,79,128],[939,394,80,129],[1019,399,80,130],[1099,402,81,129],[0,524,83,129],[83,524,79,128],[162,527,80,124],[242,531,77,128],[319,520,76,128],[395,523,77,128],[472,528,77,128],[549,532,76,126],[625,534,77,127],[702,528,79,130],[781,528,80,127],[861,532,77,128],[938,523,77,128],[1015,529,81,127],[1096,531,84,129],[0,653,83,130],[83,652,78,125],[161,651,79,125],[240,659,78,127],[318,648,76,127],[394,651,77,125],[471,656,79,125],[550,658,79,125],[629,661,78,125],[707,658,75,126],[782,655,79,127],[861,660,78,128],[939,651,77,128],[1016,656,81,127],[1097,660,83,127],[0,783,80,130],[80,777,78,126],[158,776,79,127],[237,786,79,128],[316,775,78,129],[394,776,77,126],[471,781,79,126],[550,783,79,126],[629,786,77,128],[706,784,79,126],[785,782,76,127],[861,788,76,127],[937,779,79,130],[1016,783,81,128],[1097,787,83,128],[0,913,80,128],[80,903,81,130],[161,903,80,127],[241,914,78,127],[319,904,75,130],[394,902,76,127],[470,907,79,128],[549,909,77,128],[626,914,76,128],[702,910,76,128],[778,909,80,130],[858,915,81,129],[939,909,78,129],[1017,911,80,129],[1097,915,83,129],[0,1041,82,129],[82,1033,80,131],[162,1030,79,130],[241,1041,77,127],[318,1034,77,130],[395,1029,78,128],[473,1035,76,127],[549,1037,75,130],[624,1042,79,128],[703,1038,79,128],[782,1039,76,130],[858,1044,80,130],[938,1038,80,128],[1018,1040,80,131],[1098,1044,82,129],[0,1170,81,130],[81,1164,80,129],[161,1160,80,131],[241,1168,78,128],[319,1164,78,130],[397,1157,76,129],[473,1162,77,130],[550,1167,76,128],[626,1170,79,129],[705,1166,79,129],[784,1169,76,129],[860,1174,78,130],[938,1166,80,130],[1018,1171,80,131],[1098,1173,82,132],[0,1300,81,131],[81,1293,80,131],[161,1291,79,129],[240,1296,77,129],[317,1294,77,132],[394,1286,77,129],[471,1292,80,130],[551,1295,80,129],[631,1299,76,130],[707,1295,77,131],[784,1298,78,129],[862,1304,80,127],[942,1296,78,130],[1020,1302,78,130],[1098,1305,82,130],[0,1431,79,114],[79,1424,79,121],[158,1420,80,125],[238,1425,78,120],[316,1426,77,119],[393,1415,78,130],[471,1422,78,123],[549,1424,77,121],[626,1429,78,116],[704,1426,80,119],[784,1427,78,118],[862,1431,76,114],[938,1426,79,119],[1017,1432,81,113],[1098,1435,82,110]];
  const lot=get('.lot-stage'), base=get('img',lot), sheet=get('.paint',lot), pen=sheet.getContext('2d');
  const cols=15, W=1180, H=1545;
  sheet.width=W; sheet.height=H;
  let ink, selected=-1, last=-1, old=-1, alpha=0, tick=0;
  function coat(id,opacity){
    if(id<0 || !opacity || !ink || !loaded(ink))return;
    const [x,y,w,h]=slots[id]; pen.globalAlpha=opacity;pen.drawImage(ink,x,y,w,h,x,y,w,h);
  }
  function repaint(){
    tick=0;pen.clearRect(0,0,W,H);
    const a=paused?1:clamp((performance.now()-alpha)/170);
    coat(old,(1-a)**2);coat(selected,1-(1-a)**3);
    if(a<1)tick=requestAnimationFrame(repaint);
  }
  function loadPaint(){
    if(ink)return;
    ink=drawer(lot.dataset.ink);ink.addEventListener('load',()=>{if(!tick)repaint()});
  }
  const sign=get('.sold-sign',lot);
  function placeSign(id) {
    if(id<0){sign.classList.remove('shown');return;}
    const b=lot.getBoundingClientRect(), {x,y,k}=covers(base,b.width,b.height,W,H);
    const [sx,sy,w,h]=slots[id];
    const mx=x+(sx+w*.5)*k, roof=y+sy*k, end=y+(sy+h)*k;
    const width=sign.offsetWidth,height=sign.offsetHeight, pad=7;
    const bound=(val,lo,hi)=>Math.max(lo,Math.min(val,hi));
    const left=bound(mx-width/2,pad,b.width-width-pad);
    const below=roof-height-11<pad && b.height-end>roof;
    const top=bound(below?end+11:roof-height-11,pad,b.height-height-pad);
    sign.style.setProperty('--pin',bound(mx-left,12,width-12)+'px');
    sign.style.left=left+'px';sign.style.top=top+'px';
    sign.classList.toggle('down',below);sign.classList.add('shown');
  }
  if('ResizeObserver' in window){ const trackSign=new ResizeObserver(()=>placeSign(selected));trackSign.observe(lot);trackSign.observe(sign); }

  function pick(id){
    if(selected===id)return;
    if(id>=0){loadPaint();last=id;}
    old=selected;selected=id;alpha=performance.now();placeSign(id);
    if(!tick)repaint();
  }
  function lotView(){
    const b=lot.getBoundingClientRect(), {x,y,k}=covers(base,b.width,b.height,W,H);
    return {left:b.left+x,top:b.top+y,k,inside:id=>{
      if(!slots[id])return false;
      const [u,v,w,h]=slots[id],mx=x+(u+w/2)*k,my=y+(v+h/2)*k;
      return mx>0&&mx<b.width&&my>0&&my<b.height;
    }};
  }
  function point(e){
    const {left,top,k}=lotView(),u=(e.clientX-left)/k,v=(e.clientY-top)/k;
    let best=Infinity, target=-1;
    for(let id=0;id<slots.length;id++){
      const [x,y,w,h]=slots[id];
      const d=((u-x-w/2)/w)**2+((v-y-h/2)/h)**2;
      if(d<best){best=d;target=id;}
    }
    pick(target);
  }
  inView(lot,show=>{if(show)loadPaint();else pick(-1)},0,'380px');
  for(const event of ['pointerenter','pointermove'])lot.addEventListener(event,e=>{if(e.pointerType!=='touch')point(e)},{passive:true});
  lot.addEventListener('pointerleave',e=>{if(e.pointerType!=='touch')pick(-1)});
  lot.addEventListener('focus',()=>{if(lot.matches(':focus-visible'))pick(lotView().inside(last)?last:82)});
  lot.addEventListener('blur',()=>pick(-1));
  document.addEventListener('pointerdown',e=>{if(!lot.contains(e.target))pick(-1)},{passive:true});
  lot.addEventListener('click',e=>{
    if(e.detail)point(e);
    else {const {inside}=lotView();let next=selected<0?82:selected;
      for(let i=0;i<slots.length;i++){next=(next+1)%slots.length;if(inside(next))break;}
      pick(next);
    }
  });
  lot.addEventListener('keydown',e=>{
    if(e.key==='Escape'){pick(-1);return;}
    const step={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1}[e.key];
    if(!step)return;
    e.preventDefault();const id=selected<0?82:selected,next=id+step;
    if(Math.abs(step)===1 && Math.floor(id/cols)!==Math.floor(next/cols))return;
    if(lotView().inside(next))pick(next);
  });
  // One unchanging accessible value; the rolling display is decorative. The higher
  // drums carry only on the last part of a revolution of the lower drum.
  const readouts=all('.metric b').map(el=>{
    const label=el.textContent.trim(),digits=label.match(/\d+/)[0],value=Number(digits);
    const [left,right]=label.split(digits);
    const socket=document.createElement('span');socket.className='odometer';socket.setAttribute('aria-hidden','true');
    const fixed=document.createElement('span');fixed.className='reader-only';fixed.textContent=label;
    socket.append(left);
    const reels=[...digits].map((_,i)=>{
      const drum=document.createElement('span'),reel=document.createElement('span');
      drum.className='drum';reel.className='drum-reel';
      for(const n of '01234567890'){const item=document.createElement('span');item.textContent=n;reel.append(item);}
      drum.append(reel);socket.append(drum);return [reel,10**(digits.length-i-1)];
    });
    socket.append(right);el.replaceChildren(fixed,socket);
    const display=n=>{
      for(const [reel,place] of reels){
        const digit=Math.floor(n/place)%10;
        const carry=place===1?n%1:clamp((n%place)-place+1);
        reel.style.transform=`translateY(${-100*(digit+carry)}%)`;
      }
    };
    let elapsed=0,active=false;
    function advance(dt){
      elapsed+=dt;const progress=clamp(elapsed/3.1);
      // Accelerate into the run, then let the last few numbers click into view.
      const fraction=1-Math.pow(1-progress,3.3)*(1+3.3*progress);
      display(value*fraction);
      if(progress===1)finish();
    }
    function finish(){runIf(advance,false);display(value);socket.classList.remove('rolling');}
    function change(show){
      const visible=show && el.closest('.story').classList.contains('active');
      if(!visible || paused)finish();
      else if(!active){elapsed=0;display(0);socket.classList.add('rolling');runIf(advance,true);}
      active=visible;
    }
    finish();return change;
  });
  let resultsVisible=false;
  const checkResults=()=>readouts.forEach(r=>r(resultsVisible));
  inView(get('.stories'),on=>{resultsVisible=on;checkResults()},.29);
  get('.results').addEventListener('slidechange',checkResults);
  function setPaused(off){
    paused=off;if(!off)filmStopped=false;root.classList.toggle('motion-off',off);previous=0;
    for(const button of controls){
      button.hidden=false;button.title=off?'Play motion':'Pause motion';button.setAttribute('aria-label',button.title);
    }
    if(off){cancelAnimationFrame(frame);frame=0;}
    shots.forEach(refresh=>refresh());checkResults();start();
  }
  for(const button of controls)button.addEventListener('click',()=>setPaused(!paused));
  pref.addEventListener('change',e=>setPaused(e.matches));
  document.addEventListener('visibilitychange',()=>{
    previous=0;if(document.hidden){cancelAnimationFrame(frame);frame=0;}else start();
  });
  // The showroom cut is a silent, local film, not the original phone recording.
  const film=get('.event-cut'), service=get('.service-photo'), filmButton=get('.film-control');
  let filmVisible=false, filmStopped=false, filmBlocked=false;
  function describeFilm(){
    const off=paused || filmStopped || filmBlocked;
    filmButton.classList.toggle('playable',off);
    filmButton.title=off?'Play dealership footage':'Pause dealership footage';
    filmButton.setAttribute('aria-label',filmButton.title);
    filmButton.hidden=false;
  }
  const playable=()=>filmVisible && !filmStopped && !paused && !document.hidden && !project.open;
  function refreshFilm(){
    describeFilm();
    if(!playable()){ film.pause();return; }
    if(!film.hasAttribute('src'))film.src=film.dataset.clip;
    film.muted=true;
    const play=film.play();
    if(play)play.catch(e=>{if(e.name!=='AbortError' && playable()){filmBlocked=true;describeFilm();}});
  }
  film.addEventListener('playing',()=>{
    if(!playable()){film.pause();return;}
    filmBlocked=false;service.classList.add('screening');describeFilm();
  });
  film.addEventListener('error',()=>{filmButton.hidden=true;service.classList.remove('screening');});
  filmButton.addEventListener('click',()=>{
    if(paused){filmStopped=false;filmBlocked=false;setPaused(false);return;}
    filmStopped=!(filmStopped || filmBlocked);filmBlocked=false;refreshFilm();
  });
  inView(service,on=>{filmVisible=on;refreshFilm()},.12);
  document.addEventListener('visibilitychange',refreshFilm);
  new MutationObserver(refreshFilm).observe(project,{attributes:true,attributeFilter:['open']});
  shots.push(refreshFilm);

  setPaused(paused);
})();

// Keep a shared policy link at the start of its reading view, including on Back/Forward.
function focusNotice() {
  const view = document.querySelector('.policy:target');
  if (!view) return;
  view.focus({preventScroll:true});
  window.scrollTo({top:0, behavior:'instant'});
}
window.addEventListener('hashchange', focusNotice);
focusNotice();

// One entry cue. Never use an unrelated gesture to unlock a blocked autoplay.
(() => {
  const cue = document.getElementById('engine-cue');
  const button = document.querySelector('.engine-button');
  const hero = document.querySelector('.hero');
  const reduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (!cue || !button || !hero || !cue.canPlayType('audio/mpeg')) return;
  const label = button.querySelector('.engine-label');
  const note = document.getElementById('engine-status');
  let serial = 0, active = false, pending = false;
  const show = on => {
    active = on;
    button.classList.toggle('playing',on);
    button.title = on ? 'Stop engine sound' : 'Play engine sound';
    button.setAttribute('aria-label', button.title);
    label.textContent = on ? 'Stop sound' : 'Engine sound';
  };
  const stop = () => {
    serial++;
    pending = false;
    cue.pause();
    if (cue.readyState > 0) cue.currentTime = 0;
    show(false);
  };
  const play = async automatic => {
    const id = ++serial;
    note.textContent = '';
    pending = automatic;
    if (cue.readyState > 0) cue.currentTime = 0;
    if (!automatic) show(true);
    try {
      await cue.play();
      if (id === serial) {pending = false;show(true);}
    } catch (err) {
      if (id !== serial) return;
      pending = false;show(false);
      if (!automatic && err.name !== 'AbortError') note.textContent = 'Sound could not play. Check your browser’s audio settings and try again.';
    }
  };
  button.hidden = false;
  button.addEventListener('click', () => {
    if (active) stop(); else play(false);
  });
  cue.addEventListener('ended',stop);
  cue.addEventListener('pause',() => {if (cue.paused && active) show(false);});
  cue.addEventListener('error',() => {show(false);pending = false;});
  const cancel = () => {if (pending || active || !cue.paused) stop();};
  document.addEventListener('visibilitychange',() => {if (document.hidden) cancel();});
  window.addEventListener('pagehide',cancel);
  window.addEventListener('hashchange',cancel);
  document.addEventListener('keydown',e => {if(e.key === 'Escape') cancel();});
  reduce.addEventListener('change',e => {if(e.matches) cancel();});
  hero.addEventListener('slidechange',cancel);
  document.querySelectorAll('.motion-control').forEach(b => b.addEventListener('click',cancel));
  if ('IntersectionObserver' in window) new IntersectionObserver(entries=>{
    if(!entries[0].isIntersecting) cancel();
  }).observe(hero);
  // Preloaded in markup. Only ask once, on a visible landing at the top of the home page.
  const enter = () => {
    if(!location.hash && !document.hidden && !reduce.matches && !window.scrollY && !active && !serial &&
       hero.querySelector('.lead.active') && !document.documentElement.classList.contains('motion-off')) {
      play(true);
      // A slow connection must not produce an unexpected sound later in the visit.
      setTimeout(() => {if(pending) stop();},2200);
    }
  };
  if(document.hidden) document.addEventListener('visibilitychange',enter,{once:true});
  else enter();
})();

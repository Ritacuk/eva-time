/* ═══ 獣化：内部 / 外部 / 主電源 花屏效果 ═══
   对外挂 window.EVA_GLITCH，由 render() 通知启停 */
(function(){
  const boxes = ['modeInternal','powerBox','modeExternal'].map(id=>document.getElementById(id)).filter(Boolean);
  if(!boxes.length) return;
  const rand=rndUtil.between, randInt=rndUtil.int, pick=rndUtil.pick, clamp=rndUtil.clamp;
  let glitchOn = false;
  const glitches = boxes.map(box=>{
    const gl=document.createElement('div'); gl.className='gl'; gl.setAttribute('aria-hidden','true');
    box.appendChild(gl);
    const lv=document.createElement('div'); lv.className='glv'; lv.setAttribute('aria-hidden','true');
    box.insertBefore(lv,gl);
    return {box,gl,lv,timer:0,busy:0,lvTimer:0,isPower:box.id==='powerBox'};
  });
  const weak = s => s.box.classList.contains('inactive');

  // 创建一个一次性元素并播放动画，结束后移除；播放期间把按钮抬到最上层
  function spawn(s, css, frames, opt){
    const e=document.createElement('i');
    e.style.cssText=css;
    s.gl.appendChild(e);
    s.busy++; s.box.style.zIndex=30;
    const a=e.animate(frames,opt);
    a.onfinish=a.oncancel=()=>{
      e.remove();
      if(--s.busy<=0){ s.busy=0; s.box.style.zIndex=''; }
    };
  }
  const steps=n=>'steps('+n+',end)';

  // ① 整板偏粉/洋红闪一下
  function tint(s,k){
    const c='rgba(255,'+randInt(60,100)+','+randInt(140,190)+','+(rand(.22,.36)*k).toFixed(2)+')';
    spawn(s,'inset:0;background:'+c,
      [{opacity:0},{opacity:1},{opacity:.25},{opacity:.9},{opacity:0}],
      {duration:rand(140,280),easing:steps(5)});
  }

  // ② 分块明暗不一
  function blocks(s,k){
    const W=s.box.clientWidth,H=s.box.clientHeight;
    const n=randInt(2,4);
    for(let i=0;i<n;i++){
      const dark=Math.random()<.55;
      const w=dark?Math.round(rand(.06,.15)*W):Math.round(rand(.25,.65)*W);
      const h=dark?Math.max(4,Math.round(rand(.10,.28)*H)):Math.round(rand(.35,1)*H);
      const x=Math.round(rand(0,W-w)), y=Math.round(rand(0,H-h));
      const c=dark?'rgba(20,0,6,'+(rand(.35,.55)*k).toFixed(2)+')':'rgba(255,50,70,'+(rand(.16,.28)*k).toFixed(2)+')';
      spawn(s,'left:'+x+'px;top:'+y+'px;width:'+w+'px;height:'+h+'px;background:'+c,
        [{opacity:0},{opacity:1},{opacity:.4},{opacity:1},{opacity:0}],
        {duration:rand(110,260),delay:rand(0,90),easing:steps(5)});
    }
  }

  // ③ 字上盖一小撮马赛克方块
  function mosaic(s,k){
    const W=s.box.clientWidth,H=s.box.clientHeight;
    const m=Math.max(3,Math.round(H*rand(.06,.12)));
    const cx=Math.round(rand(.05,.75)*W/m)*m, cy=Math.round(rand(.05,.7)*H/m)*m;
    const n=randInt(4,12), seen=new Set();
    for(let i=0;i<n;i++){
      const gx=clamp(cx+randInt(-3,3)*m,0,W-m), gy=clamp(cy+randInt(-2,2)*m,0,H-m);
      const key=gx+','+gy; if(seen.has(key)) continue; seen.add(key);
      const c=pick(['#ff2a40','#ff2a40','#d01428','#ff7a88','#ff2a40','#5a0816']);
      spawn(s,'left:'+gx+'px;top:'+gy+'px;width:'+m+'px;height:'+m+'px;background:'+c,
        [{opacity:0},{opacity:.9*k+.1},{opacity:0,offset:.55},{opacity:.8*k},{opacity:0}],
        {duration:rand(90,220),delay:rand(0,70),easing:steps(4)});
    }
  }

  // ④ 红条：1~3 条，长短不一（单个方块 → 长条），上下挨得近、左右错开；
  function bars(s,k){
    const W=s.box.clientWidth,H=s.box.clientHeight;
    const n=weak(s)?randInt(1,2):randInt(1,3);
    const overflow=Math.random()<.22;
    let y=rand(.05,.8)*H;
    for(let i=0;i<n;i++){
      const h=Math.max(3,Math.round(H*rand(.11,.27)));
      const kind=pick(['sq','short','short','long','long']);
      const w=kind==='sq'?h:kind==='short'?Math.round(rand(.14,.36)*W):Math.round(rand(.5,.95)*W);
      let x=rand(0,Math.max(0,W-w));
      let yy=y;
      if(overflow && i===0){
        if(Math.random()<.65) x = pick([-1,1])>0 ? W-w*rand(.5,.9) : -w*rand(.1,.5);   // 左右溢出
        else yy = pick([-1,1])>0 ? H-h*rand(.2,.6) : -h*rand(.4,.9);                    // 上下溢出
      } else {
        yy=clamp(yy,0,H-h);
      }
      const dx=pick([-1,1])*rand(.04,.2)*W;
      const a=(.78*k+.15).toFixed(2);
      spawn(s,'left:'+x.toFixed(1)+'px;top:'+yy.toFixed(1)+'px;width:'+w+'px;height:'+h+'px;background:#ff1f36',
        [{opacity:0,transform:'translateX(0)'},
         {opacity:a,transform:'translateX(0)',offset:.18},
         {opacity:a*.55,transform:'translateX('+dx*.5+'px)',offset:.5},
         {opacity:a,transform:'translateX('+dx+'px)',offset:.78},
         {opacity:0,transform:'translateX('+dx+'px)'}],
        {duration:rand(100,300),delay:rand(0,90),easing:steps(5)});
      y += pick([-1,1])*h*rand(1.1,2.4);
      y = clamp(y,0,H-h);
    }
  }

  function burst(s){
    const k=weak(s)?.55:1;
    const fx=[];
    if(Math.random()<.75) fx.push(bars);
    if(Math.random()<.40) fx.push(mosaic);
    if(Math.random()<.35) fx.push(blocks);
    if(Math.random()<.25) fx.push(tint);
    if(!fx.length) fx.push(bars);
    fx.forEach(f=>f(s,k));
    if(Math.random()<.3) setTimeout(()=>{ if(isBeast()) bars(s,k); },randInt(70,180));  // 连抽
  }

  /* ═══ 亮度硬切═══ */
  const FRAME = 40;          // 一帧毫秒数
  const LV_PROFILE = {
    bright:{base:180,levels:[[0,.70],[36,.21],[-36,.07],[-72,.02]],
            hold:d=>d===0?randInt(3,9):randInt(1,2)},
    power: {base:180,levels:[[0,.62],[-36,.33],[-72,.05]],
            hold:d=>d===0?randInt(2,8):(d===-36?randInt(3,6):1)},
    dim:   {base:108,levels:[[-36,.30],[0,.27],[36,.37],[72,.06]],
            hold:()=>randInt(1,5)}
  };
  function lvProfile(s){ return s.isPower?LV_PROFILE.power:(weak(s)?LV_PROFILE.dim:LV_PROFILE.bright); }
  function wpick(levels){ let r=Math.random(); for(const [v,w] of levels){ if((r-=w)<0) return v; } return levels[0][0]; }
  function lvApply(s,d,base){
    const el=s.lv;
    if(!d){ el.style.background='transparent'; el.style.mixBlendMode='normal'; return; }
    if(d>0){
      el.style.mixBlendMode='plus-lighter';
      el.style.background = s.box.classList.contains('mode')
        ? 'rgb(7,6,3)'
        : 'rgb('+Math.round(d)+','+Math.round(d*.12)+','+Math.round(d*.18)+')';
    }
    else   { el.style.mixBlendMode='normal';       el.style.background='rgba(0,0,0,'+Math.min(.8,-d/base).toFixed(2)+')'; }
  }
  function lvLoop(s){
    const pf=lvProfile(s);
    const d=wpick(pf.levels);
    lvApply(s,d,pf.base);
    s.lvTimer=setTimeout(()=>{
      if(glitchOn){ if(!document.hidden) lvLoop(s); else s.lvTimer=setTimeout(()=>lvLoop(s),300); }
      else { s.lvTimer=0; lvApply(s,0,1); }
    }, pf.hold(d)*FRAME);
  }

  function isBeast(){ return glitchOn && !document.hidden; }
  function loop(s){
    s.timer=setTimeout(()=>{
      if(isBeast() && getComputedStyle(s.gl).display!=='none') burst(s);
      if(glitchOn) loop(s); else s.timer=0;
    }, weak(s)?rand(1200,3200):rand(380,1500));
  }
  function sync(on){
    glitchOn = !!on;
    glitches.forEach(s=>{
      if(on && !s.timer){ loop(s); setTimeout(()=>{ if(isBeast()) burst(s); },rand(0,250)); }
      if(on && !s.lvTimer) lvLoop(s);
      if(!on && s.timer){ clearTimeout(s.timer); s.timer=0; }
      if(!on && s.lvTimer){ clearTimeout(s.lvTimer); s.lvTimer=0; lvApply(s,0,1); }
    });
  }
  /* 启停由 render() 显式通知；启动时按 body 现状补一次 */
  window.EVA_GLITCH = sync;
  sync(document.body.classList.contains('beast'));
})();

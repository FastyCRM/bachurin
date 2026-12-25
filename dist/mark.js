(() => {
  'use strict';
  const period = 14740;
  const sample = document.querySelector('h1 .reel-mark');
  document.querySelectorAll('.stage .copy h2, .bio-copy h2').forEach(title => {
    title.prepend(sample.cloneNode(true));
  });

  // One clock and one projection for the wordmark and all visible titles.
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const visible = new Set();
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.add(entry.target);
      else visible.delete(entry.target);
    }
  }) : null;
  const marks = [...document.querySelectorAll('.reel-mark')].map(mark => {
    const canvas = document.createElement('canvas');
    canvas.width = 324;
    canvas.height = 216;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(36, 0, 0, 36, 95.4, 108);
    ctx.lineWidth = .015;
    mark.append(canvas);
    visible.add(mark);
    observer?.observe(mark);
    return {mark, ctx, logo: !!mark.closest('.wordmark'), scene: mark.closest('.scene')};
  }).filter(Boolean);

  let elapsed = 0, last = 0, frame;
  function paint(time) {
    const pinned = document.documentElement.classList.contains('film');
    const active = marks.filter(({mark,scene}) => visible.has(mark) &&
      (!pinned || !scene || scene.classList.contains('current')));
    // The rolling row lands slightly lower and farther right than the cube.
    // Keep the small wordmark on the text baseline in both resting poses.
    const phase = Math.min(time, period / 1000 - time);
    const u = Math.max(0, Math.min(1, (phase - 2.34) / .55));
    const roll = u * u * (3 - 2 * u);
    for (const {ctx, logo} of active) {
      if (logo) ctx.setTransform(36, 0, 0, 36, 95.4 - 36 * .71 * roll, 108 - 36 * .40 * roll);
      ctx.clearRect(-3,-3,10,6);
    }
    motion(time, (points, color, alpha=1) => {
      const path = new Path2D();
      for (const [x,y] of points) path.lineTo(x,y);
      path.closePath();
      const ink = 'rgb(' + color.join(',') + ')';
      for (const {ctx} of active) {
        ctx.globalAlpha = alpha;
        ctx.fillStyle = ctx.strokeStyle = ink;
        ctx.fill(path);
        ctx.stroke(path);
      }
    });
  }
  function tick(now) {
    if (last) elapsed = (elapsed + now - last) % period;
    last = now;
    paint(elapsed / 1000);
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    cancelAnimationFrame(frame);
    last = 0;
    if (reduced.matches) {
      elapsed = 0;
      for (const {mark} of marks) mark.replaceChildren();
    } else if (!document.hidden) {
      for (const {mark,ctx} of marks) if (!mark.firstChild) mark.append(ctx.canvas);
      frame = requestAnimationFrame(tick);
    }
  }
  reduced.addEventListener('change', sync);
  document.addEventListener('visibilitychange', sync);
  sync();

  function motion(t,emit){
    const n=2;
    const mix=(a,b,w)=>a.map((v,i)=>Math.round(v+(b[i]-v)*w));
    const base=[188,47,56],dark=[108,18,36],light=[250,90,73];
    const clock=Math.round(t*1000000);
    const h=Math.min(clock,period*1000-clock)/1000000;
    const p=1.153, anchorX=1.5*p, floorY=.78*p;
    const output=emit;
    const draw=(pts,color,alpha=1)=>output(pts.map(([x,y])=>[2.55*p-x,y]),color,alpha);
    emit=(poly,color)=>draw(poly.map(([x,y])=>[x+2.55*p,y]),color);
    const H=(a,b)=>{const u=Math.max(0,Math.min(1,(h-a)/(b-a)));return u*u*(3-2*u)};
    const open=H(.30,.88);
    if(open<=.0001){emit([[-1,-1],[1,-1],[1,1],[-1,1]],base);return}
    const gap=.153*open, half=.5;
    // Integrate one velocity curve for the entire roll, in quarter-turns.
    if(h>=2.34){
      const duration=2.03, rise=.46, fall=.27, start=.40;
      const rate=(3.5-start*rise/2)/(duration-(rise+fall)/2);
      const v=Math.min(duration,h-2.34);
      const ramp=z=>z*z*z*(1-.5*z);
      const q=v<rise?start*v+(rate-start)*rise*ramp(v/rise):
        v>duration-fall?3.5-rate*fall*ramp((duration-v)/fall):
        rate*v-(rate-start)*rise/2;
      const units=[[-.5,.5],[-.5,-.5],[.5,-.5],[.5,.5]];
      const arms=[[0,-1],[1,-1],[1,0]];
      const path=(i,z)=>{
        if(z<.5){
          const [a,b]=units[i],f=z*2,slide=f*f*(2-f);
          const r=(.5-z)*Math.PI/2,c=Math.cos(r),s=Math.sin(r);
          return [p*(2.55-.55*slide+a*c-b*s),p*(.28*slide-.09*Math.sin(Math.PI*slide)+a*s+b*c)];
        }
        const j=Math.floor(z-.5);
        if(i<=j)return [anchorX-i*p,floorY];
        const r=-(z-.5-j)*Math.PI/2,c=Math.cos(r),s=Math.sin(r);
        const radius=p+.28*(c-s-1);
        const [a,b]=arms[i-j-1];
        return [anchorX-j*p+radius*(a*c-b*s),floorY+radius*(a*s+b*c)];
      };
      // Match position and velocity on both sides of every moving pivot.
      const center=(i,z)=>{
        const junction=Math.floor(z)+.5,w=.19;
        if(junction>=i+.5||Math.abs(z-junction)>=w)return path(i,z);
        const l=junction-w,r=junction+w,e=.0001,u=(z-l)/(2*w);
        const a=path(i,l),b=path(i,r),da=path(i,l+e),db=path(i,r-e);
        return a.map((x,k)=>x+(b[k]-x)*u*u*(3-2*u)+
          2*w/e*u*(1-u)*((1-u)*(da[k]-x)-u*(b[k]-db[k])));
      };
      // The same pulse plays again on the mirrored half of the hold.
      let blink=1;
      for(const mid of [4.87,5.87,6.87]){
        blink-=H(mid-.30,mid-.18)-H(mid+.18,mid+.30);
      }
      for(let i=0;i<4;i++){
        const end=i+.5,w=.18;
        const t=Math.max(0,Math.min(1,(q-end+w)/(2*w)));
        const z=i===3?q:q>=end+w?end:q-2*w*t*t*t*(1-.5*t);
        const [x,y]=center(i,z);
        const r=(.5-z)*Math.PI/2,c=Math.cos(r),s=Math.sin(r);
        draw([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([a,b])=>
          [x+c*a-s*b,y+s*a+c*b]),base,i===3?blink:1);
      }
      return;
    }
    const u=Math.min(1,Math.max(0,(h-1.10)/1.24));
    const sweep=u*u*u*(10+u*(6*u-15));
    const x=Math.min(1,Math.max(0,(u-.21)/.58));
    const turn=sweep*(1-.992/3)+.992/3*u*u*u;
    const spin=.24*sweep+.76*x*x*x*(10+x*(6*x-15));
    if(u===0 || u===1){
      const a=Math.PI*.25*turn;
      const c=Math.cos(a),s=Math.sin(a);
      for(const i of [-1,1]) for(const j of [-1,1]){
        const x=i*(1+gap)/2,y=j*(1+gap)/2;
        output([[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]].map(([v,w])=>
          [c*(x+v)-s*(y+w),s*(x+v)+c*(y+w)]),base);
      }
      return;
    }
    const yaw=-Math.PI*spin;
    const pitch=.48*Math.sin(Math.PI*u)**2;
    const roll=-Math.PI*.25*turn;
    const A=Math.cos(yaw),B=Math.sin(yaw),C=Math.cos(pitch),D=Math.sin(pitch);
    const R=Math.cos(roll),T=Math.sin(roll);
    const project=([x,y,z])=>{
      const a=A*x+B*z,b=C*y+D*(A*z-B*x);
      return [R*a-T*b,T*a+R*b,C*(A*z-B*x)-D*y];
    };
    const faces=[];
    for(const [d,sign] of [[2,1],[2,-1],[0,1],[0,-1],[1,-1]]){
      const normal=[0,0,0];normal[d]=sign;
      const [px,py,nz]=project(normal);const nx=R*px+T*py;if(nz<.000001)continue;
      const color=d===1?light:nx>0?mix(base,dark,.98*nx):mix(base,light,-.17*nx);
      const inside=mix(color,[33,6,16],d===1?.54:.64);
      const u=d===0?2:0,v=d===1?2:1;
      const vertices=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b])=>{
        let p=normal.slice();p[u]=a;p[v]=b;return project(p.map(s=>s*half))
      });
      faces.push({d,nz,edge:sign===1?n-1:0,vertices,color,inside});
    }
    faces.sort((a,b)=>a.nz-b.nz);
    const blocks=[];
    for(let i=0;i<n;i++)for(let j=0;j<n;j++)for(let k=0;k<n;k++){
      const index=[i,j,k];
      const [x,y,z]=project(index.map(v=>(v-(n-1)/2)*(2*half+gap)));
      blocks.push({index,x,y,z});
    }
    blocks.sort((a,b)=>a.z-b.z);
    for(const block of blocks)for(const f of faces){
      const poly=f.vertices.map(([x,y])=>[x+block.x,y+block.y]);
      emit(poly,block.index[f.d]===f.edge?f.color:f.inside);
    }
  }
})();

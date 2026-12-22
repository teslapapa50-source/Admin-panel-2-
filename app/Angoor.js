"use client";
import {useEffect,useRef,useState} from "react";

export function Brand(){
  return <div className="brand"><svg width="36" height="34" viewBox="0 0 26 24" fill="currentColor" aria-hidden="true"><path d="M0 22 12 1l4 7L8 22H4l8-14-.15-.25L3.7 22Z"/><path fill="var(--mint)" d="m12 22 6-10.5L24 22h-4l-2-3.5-2 3.5Z"/></svg>Angoor</div>
}

const icons={
  sun:<><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>,
  moon:<path d="M20.5 14a9 9 0 1 1-10.6-10.6A8 8 0 0 0 20.5 14Z"/>,
  lock:<><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2"/></>,
  eye:<><path d="M2 12Q12-3 22 12Q12 27 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
  hidden:<path d="m3 3 18 18M9 5.6q7-2 13 6.4l-3 3.6M6 7q-2 2-4 5 6 9 14 6m-7-8q-1 5 4 5"/>,
  arrow:<path d="M4 12h16m-6-6 6 6-6 6"/>,
  refresh:<path d="M20 10a8 8 0 1 0-.5 6M20 4v6h-6"/>
};
export function Icon({name}){
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">{icons[name]}</svg>
}
export function ThemeButton(){
  const [light,setLight]=useState(false);
  useEffect(()=>{setLight(document.documentElement.dataset.theme==="light")},[]);
  function toggle(){
    const theme=light?"dark":"light";
    document.documentElement.dataset.theme=theme;
    setLight(!light);
    try{localStorage.setItem("angoor-look",theme)}catch{}
  }
  return <button className="theme" type="button" aria-label={light?"Use dark theme":"Use light theme"} onClick={toggle}><Icon name={light?"moon":"sun"}/></button>
}
export function Login({submit,value,update,notice}){
  const [visible,setVisible]=useState(false);
  return <div className="shell entry">
    <Backdrop/>
    <header className="mast"><Brand/><ThemeButton/></header>
    <main className="center">
      <form className="glass login" onSubmit={submit}>
        <div className="lockArt" aria-hidden="true"><i/><b><span/></b></div>
        <h1>Admin access</h1>
        <p>Sign in to your Angoor panel.</p>
        <label htmlFor="password">Password</label>
        <div className="password"><Icon name="lock"/>
          <input type={visible?"text":"password"} id="password" required autoComplete="current-password" placeholder="Enter password" value={value} onChange={e=>update(e.target.value)}/>
          <button type="button" aria-label={visible?"Hide password":"Show password"} onClick={()=>setVisible(!visible)}><Icon name={visible?"hidden":"eye"}/></button>
        </div>
        <button className="btn primary" type="submit">Unlock panel<Icon name="arrow"/></button>
        <div className="error" role="alert">{notice}</div>
      </form>
    </main>
  </div>
}

// Paint the ribbons once per viewport size. CSS moves the finished layer.
function paint(canvas){
  const w=innerWidth,h=innerHeight,d=Math.min(devicePixelRatio,1.75);
  canvas.width=w*d;canvas.height=h*d;
  const ctx=canvas.getContext("2d");
  ctx.scale(d,d);
  let seed=728;
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  for(let i=0;i<w*h/1950;i++){
    ctx.fillStyle="rgba(189,240,231,"+random()*.55+")";
    ctx.beginPath();ctx.arc(random()*w,random()*h,random()*.95,0,7);ctx.fill();
  }
  ctx.globalCompositeOperation="lighter";
  const amp=Math.min(h*.31,w*.24);
  function ribbon(index,n){
    const color=["67,247,187","91,157,248","166,255,231"][index];
    for(let i=0;i<n;i++){
      const t=i/(n-1);
      ctx.beginPath();
      for(let j=0;j<=180;j++){
        const x=j/180;
        const phase=x*6.1-1.9+t*.86;
        let y;
        if(index===0) y=.67*Math.sin(phase)+.48*Math.sin(x*10-2.4+t*.7)+t*.48-.17;
        if(index===1) y=.75*Math.sin(phase+.7)+.43*Math.sin(10*x-3.5+t)+t*.77-.15;
        if(index===2) y=.57*Math.sin(phase-.3)+.34*Math.sin(9*x-2.3+t*.85)+t*.83-.3;
        ctx.lineTo(w*x,h*.54+y*amp*.80);
      }
      const edge=Math.pow(1-t,12);
      ctx.strokeStyle="rgba("+color+","+(i===0?.55:.026+edge*.13+random()*.027)+")";
      ctx.lineWidth=i===0?1.4:.65;
      ctx.stroke();
      if(i%6===0){
        ctx.lineWidth=26;
        ctx.strokeStyle="rgba("+color+","+(edge*.012+.002)+")";
        ctx.stroke();
      }
    }
  }
  ribbon(1,105);ribbon(0,155);ribbon(2,75);
}
export function Backdrop(){
  const ref=useRef(null);
  useEffect(()=>{
    let timer;
    paint(ref.current);
    const resize=()=>{clearTimeout(timer);timer=setTimeout(()=>paint(ref.current),140)};
    window.addEventListener("resize",resize);
    return ()=>{clearTimeout(timer);window.removeEventListener("resize",resize)};
  },[]);
  return <div aria-hidden="true" className="sky"><canvas ref={ref}/></div>
}

import { createHash } from "node:crypto";

// Look and small behaviours of the docs page. Colours and fonts are the
// site's (src/index.css). The page reads well without JavaScript.

export const DOCS_STYLE = `
@font-face{font-family:"Space Grotesk";font-weight:600 700;font-display:swap;src:url(/fonts/space-grotesk-latin.woff2) format("woff2")}
@font-face{font-family:Inter;font-weight:400 700;font-display:swap;src:url(/fonts/inter-latin.woff2) format("woff2")}
@font-face{font-family:"JetBrains Mono";font-weight:400 600;font-display:swap;src:url(/fonts/jetbrains-mono-latin.woff2) format("woff2")}
:root{color-scheme:light;--bg:#fff;--fg:#0e1011;--soft:#59605c;--line:#e4e7e3;--box:#f5f7f4;--green:#0f6b4b;--deep:#073f2f;--mint:#e2f3ea;--gold:#d4a93b;--panel:#0d1f19;--panel-line:#20382f;--panel-soft:#9db5ab;--mono:"JetBrains Mono",ui-monospace,Consolas,monospace;--title:"Space Grotesk",system-ui,sans-serif;--gut:clamp(16px,3vw,40px)}
*{box-sizing:border-box;min-width:0}
html{scroll-padding-top:84px;scroll-behavior:smooth}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.65 Inter,system-ui,sans-serif}
a{color:var(--green);text-underline-offset:3px}
:focus-visible{outline:2px solid var(--gold);outline-offset:2px;border-radius:4px}
h1,h2,h3{font-family:var(--title);line-height:1.2;letter-spacing:-.015em;margin:0;text-wrap:balance}
p,ul,ol{margin:0 0 14px}p,li{max-width:68ch}ul,ol{padding-left:20px}li{margin-bottom:8px}li::marker{color:var(--green)}
code{font:500 .86em/1.5 var(--mono);background:var(--box);border:1px solid var(--line);padding:1px 6px;border-radius:5px;overflow-wrap:anywhere}
code,pre{font-variant-ligatures:none}
button{font:inherit;cursor:pointer}
.skip{position:absolute;left:-999px}.skip:focus{left:16px;top:16px;z-index:9;background:#fff;padding:8px 14px}
.top{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:14px;height:64px;padding:0 var(--gut);background:#fff;border-bottom:1px solid var(--line)}
.top img{display:block;height:24px;width:auto}.top .tag{font:600 14px var(--title);color:var(--green);background:var(--mint);padding:3px 10px;border-radius:6px;white-space:nowrap}
.top nav{margin-left:auto;display:flex;align-items:center;gap:22px;font-size:15px}.top nav a{color:var(--fg);text-decoration:none;white-space:nowrap}.top nav a:hover{color:var(--green)}
.top nav a.cta,.cta{background:var(--green);color:#fff;font-weight:600;padding:9px 16px;border-radius:8px;text-decoration:none}.top nav a.cta:hover{background:var(--deep);color:#fff}
.menu{display:none}
.hero{background:var(--deep);color:#fff;padding:clamp(36px,5vw,72px) var(--gut)}
.hero>div{max-width:1360px;margin:0 auto;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,560px);gap:32px 56px;align-items:center}
.trail{font-size:14.5px;color:var(--panel-soft);margin-bottom:18px}.trail a{color:#fff}
.hero h1{font-size:clamp(34px,4.4vw,54px);line-height:1.05;margin-bottom:18px}.hero p{font-size:18px;color:#cfe3da;max-width:52ch}
.hero .cta{display:inline-block;background:var(--gold);color:#2b1f05}.hero .cta:hover{background:#e3bd58}.hero .ghost{color:#fff;margin-left:18px}
.hero dl{display:grid;grid-template-columns:auto minmax(0,1fr);gap:8px 18px;margin:30px 0 0;font-size:15px}.hero dt{color:var(--panel-soft)}.hero dd{margin:0}.hero dd code{background:none;border:0;padding:0;color:#fff}
.wrap{display:grid;grid-template-columns:232px minmax(0,1fr);gap:0 56px;max-width:1440px;margin:0 auto;padding:0 var(--gut) 96px}
.side{position:sticky;top:64px;align-self:start;height:calc(100vh - 64px);overflow:auto;padding:36px 8px 40px 0;font-size:14.5px;border-right:1px solid var(--line)}
.side b{display:block;font:600 14px var(--title);margin:22px 0 6px 12px}.side b:first-child{margin-top:0}
.side a{display:block;color:var(--soft);text-decoration:none;padding:5px 12px;border-radius:7px;overflow-wrap:anywhere}.side a:hover{color:var(--fg);background:var(--box)}.side a[aria-current]{color:var(--green);background:var(--mint);font-weight:600}
.side .path{font:500 13px/1.5 var(--mono)}
main{padding-top:12px}
.sec{padding:52px 0;border-bottom:1px solid var(--line)}main>.sec:last-child{border:0}
.sec h2{font-size:29px;margin-bottom:16px}.sec h3{font-size:22px;margin-bottom:12px}
.sec h4{font:600 15px var(--title);margin:26px 0 0;padding-bottom:10px;border-bottom:1px solid var(--line)}
.two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,500px);gap:24px 48px;align-items:start}
.two>aside{position:sticky;top:88px;display:grid;gap:14px}
.group{padding:60px 0 0}.group h2{font-size:32px;margin:0}.group p{color:var(--soft);margin:6px 0 0}
.route{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}.route code{background:none;border:0;padding:0;font-size:15px}
.get{font:600 12.5px/1 var(--mono);background:var(--mint);color:var(--green);padding:6px 8px;border-radius:6px}
.note{display:inline-block;font-size:14px;color:var(--soft);background:var(--box);border-radius:6px;padding:4px 10px}.note.uses{background:#fbf3dd;color:#6b4c08}
.steps{list-style:none;padding:0;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:28px;counter-reset:s;margin:26px 0 0}
.steps li{counter-increment:s;margin:0;font-size:15.5px;color:var(--soft)}.steps b{display:block;color:var(--fg);font:600 17px var(--title);margin-bottom:4px}
.steps li::before{content:counter(s);display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--green);color:#fff;font:600 15px var(--title);margin-bottom:12px}
.facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:22px 40px;margin:0 0 22px}.facts dt{font:600 16.5px var(--title)}.facts dd{margin:2px 0 0;color:var(--soft);font-size:15.5px;max-width:60ch}
.rows{margin:0}.rows>div{padding:13px 0;border-bottom:1px solid var(--line)}.rows>div:last-child{border:0}
.rows dt{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px}.rows dt code{background:none;border:0;padding:0;font-size:14px;font-weight:600}.rows .t{color:var(--soft);font-size:13.5px}.rows .req{color:#a33a12;font-size:13.5px;font-weight:600}
.rows dd{margin:3px 0 0;font-size:15px;color:var(--soft)}.rows dd code{color:var(--fg)}.rows .vals{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.fields .rows{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 48px}.fields .rows>div:last-child{border-bottom:1px solid var(--line)}
table{border-collapse:collapse;width:100%;font-size:15px}th,td{text-align:left;vertical-align:top;padding:11px 16px 11px 0;border-bottom:1px solid var(--line)}th{font:600 14.5px var(--title)}td:first-child{width:74px}
.st{font:600 13px/1 var(--mono);padding:5px 8px;border-radius:6px;display:inline-block;background:#fbf3dd;color:#6b4c08}.st.x5{background:#fbe6e1;color:#93290f}
.side,.panel pre{scrollbar-width:thin;scrollbar-color:var(--line) transparent}.panel pre{scrollbar-color:#3a5a4d transparent}
.panel{margin:0;background:var(--panel);color:#e4efe9;border-radius:12px;overflow:hidden;border:1px solid var(--panel-line)}
.panel header{display:flex;align-items:center;gap:4px;min-height:46px;padding:0 8px 0 16px;border-bottom:1px solid var(--panel-line);font-size:14px;color:var(--panel-soft)}
.panel header span{margin-right:auto;padding-block:8px}.panel .ok{color:#7fdcb4;font-family:var(--mono);font-size:13px}
.panel button{background:none;border:0;color:var(--panel-soft);font-size:14px;min-height:44px;padding:0 10px}.panel button:hover{color:#fff}.panel button[aria-pressed=true]{color:#fff;box-shadow:inset 0 -2px var(--gold)}
.tabs{display:flex;margin:0 auto 0 -10px}
.panel pre{margin:0;padding:16px;overflow:auto;max-height:440px}.long pre{max-height:560px}
.panel pre code{display:block;width:max-content;min-width:100%;background:none;border:0;padding:0;font:400 13px/1.65 var(--mono);color:inherit;overflow-wrap:normal}
.panel[data-tabs] pre code{width:auto;white-space:pre-wrap;overflow-wrap:anywhere}
.panel i{font-style:normal}.panel .k{color:#8fd6ff}.panel .s{color:#a6e3a8}.panel .n,.panel .l{color:#f3c86b}.panel .w{color:#f0a6c0}.panel .f{color:#f3dc9a}.panel .c{color:#8aa399}
.stack{display:grid;gap:22px}.stack .panel{max-width:920px}
.js-only{display:none}.js .js-only{display:block}
footer{border-top:1px solid var(--line);padding:28px var(--gut);color:var(--soft);font-size:15px;display:flex;flex-wrap:wrap;gap:8px 24px}
@media(max-width:1240px){.two{grid-template-columns:minmax(0,1fr)}.two>aside{position:static}.wrap{gap:0 40px}}
@media(max-width:900px){.hero>div{grid-template-columns:minmax(0,1fr)}.wrap{display:block}.steps,.facts,.fields .rows{grid-template-columns:minmax(0,1fr)}
.side{position:static;height:auto;border-right:0;border-bottom:1px solid var(--line);padding:24px 0}
.js .side{position:fixed;inset:64px 0 0;z-index:4;background:#fff;padding:20px var(--gut) 60px;display:none}.js .side.open{display:block}.side a{padding-block:10px}
.js .menu{display:block;background:none;border:1px solid var(--line);border-radius:8px;min-height:44px;padding:0 14px;font-size:15px}.top nav a:not(.cta){display:none}.top nav{gap:10px}.sec{padding:40px 0}}
@media(max-width:480px){.top{gap:10px}.top img{height:18px}.top .tag,.js .top nav a.cta{display:none}.hero .ghost{display:inline-block;margin:12px 0 0 0}.hero .cta{display:block;text-align:center}.hero dl{grid-template-columns:minmax(0,1fr);gap:2px}.hero dd{margin-bottom:10px}thead{display:none}tr{display:grid;grid-template-columns:62px minmax(0,1fr);padding:12px 0;border-bottom:1px solid var(--line)}td{border:0;padding:0}td:first-child{grid-row:span 2;width:auto}td:last-child{margin-top:4px}}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}}
@media print{.top,.side,footer{display:none}.wrap{display:block}}
`;

export const DOCS_SCRIPT = `{
const root=document.documentElement,all=(q,from=document)=>[...from.querySelectorAll(q)];
root.classList.add("js");
const pick=(lang)=>{for(const panel of all("[data-tabs]")){for(const b of all("[data-lang]",panel))b.setAttribute("aria-pressed",String(b.dataset.lang===lang));for(const pre of all("pre",panel))pre.hidden=pre.dataset.code!==lang}};
try{const saved=localStorage.getItem("bt-docs-lang");if(saved&&document.querySelector('[data-lang="'+CSS.escape(saved)+'"]'))pick(saved)}catch{}
const side=document.querySelector(".side"),menu=document.querySelector(".menu");
const toggle=(open)=>{side.classList.toggle("open",open);menu.setAttribute("aria-expanded",String(open));document.body.style.overflow=open?"hidden":""};
menu.addEventListener("click",()=>toggle(!side.classList.contains("open")));
side.addEventListener("click",(e)=>{if(e.target.closest("a"))toggle(false)});
addEventListener("keydown",(e)=>{if(e.key==="Escape"&&side.classList.contains("open")){toggle(false);menu.focus()}});
matchMedia("(min-width:901px)").addEventListener("change",(e)=>{if(e.matches)toggle(false)});
document.addEventListener("click",async(e)=>{
const button=e.target.closest("button");if(!button)return;
if(button.dataset.lang){const top=button.getBoundingClientRect().top;pick(button.dataset.lang);scrollBy({top:button.getBoundingClientRect().top-top,behavior:"instant"});try{localStorage.setItem("bt-docs-lang",button.dataset.lang)}catch{}}
if("copy"in button.dataset){const pre=all("pre",button.closest(".panel")).find((item)=>!item.hidden);let text="Copiado";try{await navigator.clipboard.writeText(pre.textContent)}catch{getSelection().selectAllChildren(pre);text="Usa Ctrl+C"}button.textContent=text;setTimeout(()=>{button.textContent="Copiar"},1800)}
});
const links=new Map(all(".side a").map((a)=>[a.hash.slice(1),a])),targets=all("main [id]").filter((el)=>links.has(el.id));
let current=null,waiting=false;
const mark=()=>{waiting=false;let at=null;for(const el of targets)if(el.getBoundingClientRect().top<140)at=el;if(innerHeight+scrollY>=root.scrollHeight-4)at=targets.at(-1);const link=at&&links.get(at.id);if(link===current)return;current?.removeAttribute("aria-current");current=link;if(!link)return;link.setAttribute("aria-current","true");const box=side.getBoundingClientRect(),row=link.getBoundingClientRect();if(row.top<box.top||row.bottom>box.bottom)side.scrollTop+=row.top-box.top-box.height/2};
addEventListener("scroll",()=>{if(!waiting){waiting=true;requestAnimationFrame(mark)}},{passive:true});mark();
}`;

/** Only this script runs: its hash is in the policy. */
export const DOCS_CSP = [
  "default-src 'none'",
  "style-src 'unsafe-inline'",
  `script-src 'sha256-${createHash("sha256").update(DOCS_SCRIPT).digest("base64")}'`,
  "font-src 'self'",
  "img-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'"
].join("; ");

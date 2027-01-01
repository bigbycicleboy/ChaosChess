const START = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR";
const UNI = {wk:'♔',wq:'♕',wr:'♖',wb:'♗',wn:'♘',wp:'♙',bk:'♚',bq:'♛',br:'♜',bb:'♝',bn:'♞',bp:'♟'};
const N=[[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const K=[[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const D=[[-1,-1],[-1,1],[1,-1],[1,1]], R=[[-1,0],[1,0],[0,-1],[0,1]];
const opp=c=>c==='w'?'b':'w';
const F=(s,id)=>s.fx.find(e=>e.id===id);
const rnd=a=>a[Math.floor(Math.random()*a.length)];
const shuf=a=>a.map(x=>[Math.random(),x]).sort((x,y)=>x[0]-y[0]).map(x=>x[1]);
const cap=(p,t)=>p&&p[0]!==t&&p[0]!=='x'&&p[1]!=='k';

const RULES=[
{id:'wall',name:'Wall',dur:4,need:'empty'},
{id:'hobbit',name:'Hobbit battle',dur:6},
{id:'bomb',name:'Living bomb',dur:8,need:'own'},
{id:'charge',name:'CHARGE!',dur:0},
{id:'retreat',name:'RETREAT!',dur:0},
{id:'iceage',name:'Ice age',dur:4},
{id:'ship',name:'Down with the ship',dur:6},
{id:'upgrade',name:'Upgrade',dur:0,need:'pawn'},
{id:'hotdrop',name:'Hot drop',dur:0},
{id:'mines',name:'Minefield',dur:8},
{id:'chest',name:'Treasure chest',dur:4},
{id:'blood',name:'Bloodthirsty',dur:6},
{id:'slaughter',name:'Hobbit slaughterhouse',dur:4},
{id:'truce',name:'Truce',dur:2},
{id:'shortstop',name:'Short stop',dur:4},
{id:'pawnup',name:'Pawn upgrade',dur:6},
{id:'icephys',name:'Ice physics',dur:4},
{id:'tornado',name:'Tornado',dur:4,need:'empty'},
{id:'timebomb',name:'Time bomb',dur:6},
{id:'secondlife',name:'Second life',dur:6},
{id:'reverse',name:'Reverse gear',dur:4},
{id:'reinforce',name:'Reinforcements',dur:0},
];

function initState(){
  const b=[];
  for(const ch of START.replace(/\//g,'')){
    if(/\d/.test(ch)) for(let i=0;i<+ch;i++) b.push(null);
    else b.push((ch===ch.toUpperCase()?'w':'b')+ch.toLowerCase());
  }
  const o=b.map((p,i)=>p?i:-1);
  return {b,o,t:'w',c:{wK:1,wQ:1,bK:1,bQ:1},ep:-1,last:null,fx:[],ply:0,pickedAt:-1,note:'',half:0,seen:{}};
}

function attacked(b,sq,by,ss,rv){
  const r=sq>>3,c=sq&7,on=(rr,cc)=>rr>=0&&rr<8&&cc>=0&&cc<8;
  const pr=r+(by==='w'?1:-1)*(rv?-1:1);
  for(const dc of [-1,1]) if(on(pr,c+dc)&&b[pr*8+c+dc]===by+'p') return true;
  if(!ss) for(const [dr,dc] of N) if(on(r+dr,c+dc)&&b[(r+dr)*8+c+dc]===by+'n') return true;
  for(const [dr,dc] of K) if(on(r+dr,c+dc)&&b[(r+dr)*8+c+dc]===by+'k') return true;
  for(const [dirs,types] of [[D,'bq'],[R,'rq']])
    for(const [dr,dc] of dirs){
      let rr=r+dr,cc=c+dc;
      while(on(rr,cc)){
        const p=b[rr*8+cc];
        if(p){ if(p[0]===by&&types.includes(p[1])) return true; break; }
        if(ss) break;
        rr+=dr;cc+=dc;
      }
    }
  return false;
}

function pseudo(s,rs){
  const {b,t}=s,out=[],on=(r,c)=>r>=0&&r<8&&c>=0&&c<8;
  const hob=rs&&F(s,'hobbit'),ice=rs&&F(s,'iceage'),pu=rs&&F(s,'pawnup'),ip=rs&&F(s,'icephys'),rev=rs&&F(s,'reverse');
  for(let i=0;i<64;i++){
    const p=b[i]; if(!p||p[0]!==t) continue;
    const r=i>>3,c=i&7,ty=p[1];
    if((hob&&ty!=='p')||(ice&&ice.cols.includes(c))) continue;
    if(ty==='p'){
      const dir=(t==='w'?-1:1)*(rev?-1:1),start=t==='w'?6:1,pr=t==='w'?0:7;
      const add=to=>out.push({f:i,t:to,promo:(to>>3)===pr});
      if(on(r+dir,c)&&!b[(r+dir)*8+c]){
        add((r+dir)*8+c);
        if(r===start&&!rev&&!b[(r+2*dir)*8+c]) out.push({f:i,t:(r+2*dir)*8+c,dbl:true});
      }
      for(const dc of [-1,1]){
        if(on(r+dir,c+dc)){
          const to=(r+dir)*8+c+dc;
          if(cap(b[to],t)) add(to); else if(!rev&&to===s.ep&&!b[to]) out.push({f:i,t:to,ep:true});
        }
        if(pu&&on(r,c+dc)&&cap(b[r*8+c+dc],t)) out.push({f:i,t:r*8+c+dc});
      }
    } else if(ty==='n'||ty==='k'){
      for(const [dr,dc] of (ty==='n'?N:K)) if(on(r+dr,c+dc)){
        const to=(r+dr)*8+c+dc;
        if(!b[to]||cap(b[to],t)) out.push({f:i,t:to});
      }
      if(ty==='k'){
        const home=t==='w'?60:4,e=opp(t);
        if(i===home&&!attacked(b,i,e,false,!!rev)){
          if(s.c[t+'K']&&!b[home+1]&&!b[home+2]&&b[home+3]===t+'r'&&!attacked(b,home+1,e,false,!!rev)&&!attacked(b,home+2,e,false,!!rev))
            out.push({f:i,t:home+2,castle:'K'});
          if(s.c[t+'Q']&&!b[home-1]&&!b[home-2]&&!b[home-3]&&b[home-4]===t+'r'&&!attacked(b,home-1,e,false,!!rev)&&!attacked(b,home-2,e,false,!!rev))
            out.push({f:i,t:home-2,castle:'Q'});
        }
      }
    } else {
      for(const [dr,dc] of (ty==='b'?D:ty==='r'?R:D.concat(R))){
        let rr=r+dr,cc=c+dc,last=null;
        while(on(rr,cc)){
          const to=rr*8+cc;
          if(!b[to]){ if(ip) last=to; else out.push({f:i,t:to}); }
          else { if(cap(b[to],t)){ if(ip) last=to; else out.push({f:i,t:to}); } break; }
          rr+=dr;cc+=dc;
        }
        if(ip&&last!==null) out.push({f:i,t:last});
      }
    }
  }
  return out;
}

function step(s,m){
  const b=s.b.slice(),c={...s.c},p=b[m.f],t=s.t,tg=b[m.t],isCap=!!tg||!!m.ep;
  const fx=s.fx.map(e=>({...e})),o=s.o.slice();
  const vs=m.ep?m.t+(t==='w'?8:-8):m.t, pv=s.b[vs], oq=isCap?s.o[vs]:-1;
  b[m.t]=m.promo?t+(m.as||'q'):p; b[m.f]=null; o[m.t]=o[m.f]; o[m.f]=-1;
  if(m.ep){b[vs]=null;o[vs]=-1;}
  if(m.castle==='K'){b[m.t-1]=b[m.t+1];b[m.t+1]=null;o[m.t-1]=o[m.t+1];o[m.t+1]=-1;}
  if(m.castle==='Q'){b[m.t+1]=b[m.t-2];b[m.t-2]=null;o[m.t+1]=o[m.t-2];o[m.t-2]=-1;}
  if(isCap&&F(s,'ship')){b[m.t]=null;o[m.t]=-1;}
  const rf=m.castle==='K'?m.t+1:m.castle==='Q'?m.t-2:-1,rt=m.castle==='K'?m.t-1:m.t+1;
  for(const e of fx){
    if(e.id==='bomb'){
      if(e.sq===m.f) e.sq=m.t; else if(e.sq===rf) e.sq=rt; else if(e.sq===m.t||(m.ep&&e.sq===m.t+(t==='w'?8:-8))) e.dead=1;
      if(!b[e.sq]) e.dead=1;
    }
    if(e.id==='mines'&&b[m.t]&&e.sqs.includes(m.t)){b[m.t]=null;o[m.t]=-1;e.sqs=e.sqs.filter(q=>q!==m.t);}
    if(e.id==='chest'&&e.sq===m.t&&b[m.t]){ b[m.t]=t+'q'; e.dead=1; }
  }
  if(isCap&&pv&&fx.some(e=>e.id==='secondlife'&&e.col===pv[0])&&oq>=0&&!b[oq]){b[oq]=pv;o[oq]=oq;}
  if(p[1]==='k'){c[t+'K']=0;c[t+'Q']=0;}
  for(const q of [m.f,m.t]){if(q===63)c.wK=0;if(q===56)c.wQ=0;if(q===7)c.bK=0;if(q===0)c.bQ=0;}
  return {...s,b,o,c,t:opp(t),ep:m.dbl?(m.f+m.t)/2:-1,last:m,fx:fx.filter(e=>!e.dead),ply:s.ply+1,note:'',half:isCap||p[1]==='p'||b[m.t]!==p?0:s.half+1};
}
function tick(s){
  const b=s.b.slice(),o=s.o.slice(),fx=[];
  for(const e0 of s.fx){
    const e={...e0};
    if(--e.left>0){fx.push(e);continue;}
    if(e.id==='wall'&&b[e.sq]==='xx') b[e.sq]=null;
    if(e.id==='timebomb') for(let r=0;r<8;r++){const q=b[r*8+e.col];if(q&&q[0]!=='x'){b[r*8+e.col]=null;o[r*8+e.col]=-1;}}
    if(e.id==='bomb'&&b[e.sq]){
      for(const [dr,dc] of K){
        const rr=(e.sq>>3)+dr,cc=(e.sq&7)+dc; if(rr<0||rr>7||cc<0||cc>7) continue;
        const q=b[rr*8+cc]; if(q&&q[0]!=='x'){b[rr*8+cc]=null;o[rr*8+cc]=-1;}
      }
      b[e.sq]=null;o[e.sq]=-1;
    }
  }
  return {...s,b,o,fx,half:b.some((p,i)=>p!==s.b[i])?0:s.half};
}
const apply=(s,m)=>tick(step(s,m));
const passState=s=>tick({...s,t:opp(s.t),ep:-1,last:null,ply:s.ply+1,note:'Turn skipped.'});

const kingSq=(b,col)=>b.indexOf(col+'k');
const inCheck=s=>{const k=kingSq(s.b,s.t);return k>=0&&attacked(s.b,k,opp(s.t),!!F(s,'shortstop'),!!F(s,'reverse'));};

function posKey(s){
  const ep=s.ep>=0&&legal(s).some(m=>m.ep)?s.ep:-1;
  return JSON.stringify([s.b,s.t,s.c,ep,s.fx.map(e=>JSON.stringify({...e,left:0})).sort()]);
}
function record(s){const k=posKey(s);return {...s,seen:{...s.seen,[k]:(s.seen[k]||0)+1}};}
function lowMaterial(s){
  if(F(s,'chest')||F(s,'timebomb')||F(s,'bomb')) return false;
  const left=s.b.map((p,i)=>({p,dark:((i>>3)+(i&7))%2})).filter(x=>x.p&&x.p!=='xx'&&x.p[1]!=='k');
  if(!left.length) return true;
  if(left.length===1&&left[0].p[1]==='n') return true;
  return left.every(x=>x.p[1]==='b'&&x.dark===left[0].dark);
}
function drawReason(s){
  if(lowMaterial(s)) return 'Insufficient material';
  if(s.half>=100) return '50-move rule';
  if(s.seen[posKey(s)]>=3) return 'Threefold repetition';
  return null;
}
function outcome(s){
  const w=kingSq(s.b,'w')>=0,b=kingSq(s.b,'b')>=0;
  if(!w||!b) return w?'w':b?'b':'draw';
  if(legal(s).length) return drawReason(s)?'draw':null;
  if(s.fx.length&&legal(s,false).length&&!inCheck(s)) return drawReason(s)?'draw':null;
  return inCheck(s)?opp(s.t):'draw';
}
function restrict(s,ms){
  const has=id=>F(s,id),isC=m=>!!s.b[m.t]||!!m.ep;
  if(has('truce')) ms=ms.filter(m=>!isC(m));
  if(has('shortstop')) ms=ms.filter(m=>Math.max(Math.abs((m.t>>3)-(m.f>>3)),Math.abs((m.t&7)-(m.f&7)))<=1);
  if(has('slaughter')) ms=ms.filter(m=>!isC(m)||m.ep||s.b[m.t][1]==='p');
  if(has('blood')) ms=ms.filter(isC);
  const tor=has('tornado');
  if(tor){
    const to=ms.filter(m=>m.t===tor.sq);
    if(to.length){
      const d=m=>Math.max(Math.abs((m.f>>3)-(tor.sq>>3)),Math.abs((m.f&7)-(tor.sq&7)));
      const best=Math.min(...to.map(d)); ms=to.filter(m=>d(m)===best);
    }
  }
  return ms;
}
function legal(s,rs=true){
  const ms=pseudo(s,rs).filter(m=>{const n=step(s,m),k=kingSq(n.b,s.t);return k<0||!attacked(n.b,k,n.t,rs&&!!F(s,'shortstop'),rs&&!!F(s,'reverse'));});
  return rs&&s.fx.length?restrict(s,ms):ms;
}

function shift(b,o,col,dr,ss,fc,fx,rv){
  const rows=dr>0?[7,6,5,4,3,2,1,0]:[0,1,2,3,4,5,6,7];
  for(const r of rows) for(let c=0;c<8;c++){
    const i=r*8+c,p=b[i]; if(!p||p[0]!==col||p[1]==='k') continue;
    const nr=r+dr; if(nr<0||nr>7||b[nr*8+c]) continue;
    b[nr*8+c]=(p[1]==='p'&&nr===(col==='w'?0:7))?col+'q':p; b[i]=null; o[nr*8+c]=o[i]; o[i]=-1;
    for(const e of fx) if(e.id==='bomb'&&e.sq===i) e.sq=nr*8+c;
  }
  const ki=b.indexOf(col+'k'); if(ki<0) return false;
  if(fc&&fc.includes(ki&7)) return false;
  const nr=(ki>>3)+dr,to=nr*8+(ki&7); if(nr<0||nr>7||b[to]) return false;
  const b2=b.slice(); b2[to]=b2[ki]; b2[ki]=null;
  if(attacked(b2,to,opp(col),ss,rv)) return false;
  for(const e of fx) if(e.id==='bomb'&&e.sq===ki) e.sq=to;
  b[to]=b[ki]; b[ki]=null; o[to]=o[ki]; o[ki]=-1; return true;
}
function activate(s,r,arg){
  const b=s.b.slice(),og=s.o.slice(),t=s.t,fx=s.fx.map(e=>({...e})),c0={...s.c};
  const empt=()=>shuf(b.map((p,i)=>p?-1:i).filter(i=>i>=0));
  const add=o=>{if(r.dur) fx.push({id:r.id,left:r.dur,...o});};
  switch(r.id){
    case 'wall': b[arg]='xx'; add({sq:arg}); break;
    case 'tornado': case 'bomb': add({sq:arg}); break;
    case 'charge': case 'retreat':
      if(shift(b,og,t,(r.id==='charge'?1:-1)*(t==='w'?-1:1),!!F(s,'shortstop'),(F(s,'iceage')||{}).cols,fx,!!F(s,'reverse'))){c0[t+'K']=0;c0[t+'Q']=0;} break;
    case 'upgrade': b[arg]=t+'n'; break;
    case 'hotdrop': for(const c of ['w','b']){const e=empt(); if(e.length){b[e[0]]=c+'q';og[e[0]]=e[0];}} break;
    case 'secondlife': add({col:t}); break;
    case 'reinforce': shuf([0,1,2,3,4,5,6,7].map(c=>(t==='w'?7:0)*8+c).filter(i=>!b[i])).slice(0,2).forEach(i=>{b[i]=t+'p';og[i]=i;}); break;
    case 'iceage': add({cols:shuf([0,1,2,3,4,5,6,7]).slice(0,2)}); break;
    case 'mines': add({sqs:empt().slice(0,2)}); break;
    case 'chest': add({sq:empt()[0]}); break;
    case 'timebomb': add({col:rnd([0,1,2,3,4,5,6,7])}); break;
    default: add({});
  }
  return {...s,b,o:og,fx,c:c0,half:b.some((p,i)=>p!==s.b[i])?0:s.half};
}
const argCells=(s,need)=>s.b.map((p,i)=>need==='empty'?(p?-1:i):(p&&p[0]===s.t&&(need!=='pawn'||p[1]==='p')?i:-1)).filter(i=>i>=0);

let state,sel=-1,targets=[],busy=false,targeting=null,phase='',note='',drag=null,gid=0,online=null;
const grid=document.getElementById('grid'),statusEl=document.getElementById('status');
const rulesEl=document.createElement('div'); rulesEl.id='rules'; document.body.appendChild(rulesEl);
const pickEl=document.createElement('div'); pickEl.id='pick'; document.getElementById('wrap').appendChild(pickEl);
const sndMove=new Audio('move.mp3'),sndCap=new Audio('capture.mp3');
function sound(c){const a=c?sndCap:sndMove;a.currentTime=0;a.play().catch(()=>{});}

function newGame(){
  if(online&&online.color!=='w') return;
  gid++; state=record(initState()); state.game=Date.now(); sel=-1; targets=[]; busy=false; targeting=null; phase=''; note='';
  pickEl.style.display='none'; if(online) send(); startTurn();
}

function render(){
  grid.innerHTML='';
  const checkSq=inCheck(state)?kingSq(state.b,state.t):-1;
  const frozen=new Set(),tb=new Set(),marks={},badge={};
  for(const e of state.fx){
    if(e.id==='iceage') e.cols.forEach(x=>frozen.add(x));
    if(e.id==='timebomb') tb.add(e.col);
    if(e.id==='mines') e.sqs.forEach(q=>marks[q]='💥');
    if(e.id==='chest') marks[e.sq]='🪎';
    if(e.id==='tornado') marks[e.sq]='🌪️';
    if(e.id==='bomb') badge[e.sq]='🧨';
  }
  for(let i=0;i<64;i++){
    const r=i>>3,c=i&7;
    const d=document.createElement('div'); d.className='sq';
    const flip=online&&online.color==='b';
    d.style.left=(flip?7-c:c)*12.5+'%'; d.style.top=(flip?7-r:r)*12.5+'%'; d.dataset.i=i;
    if(state.last&&(i===state.last.f||i===state.last.t)) d.classList.add('last');
    if(i===sel) d.classList.add('sel');
    if(i===checkSq) d.classList.add('chk');
    if(frozen.has(i&7)) d.classList.add('frozen');
    if(tb.has(i&7)) d.classList.add('tb');
    if(targets.includes(i)){d.classList.add('dot'); if(state.b[i]) d.classList.add('cap');}
    const p=state.b[i];
    if(p==='xx') d.classList.add('wallblock');
    else if(p){
      const img=new Image(); img.src=p+'.png'; img.alt=p; img.draggable=false;
      img.onerror=()=>{img.remove();const s=document.createElement('span');s.className='fb';s.textContent=UNI[p];d.prepend(s);};
      d.appendChild(img);
    }
    for(const [o,cl] of [[marks,'mark'],[badge,'badge']]) if(o[i]){const s=document.createElement('span');s.className=cl;s.textContent=o[i];d.appendChild(s);}
    grid.appendChild(d);
  }
  rulesEl.innerHTML=state.fx.map(e=>{const r=RULES.find(x=>x.id===e.id);return `<span>${r.name} · ${e.left} turn${e.left>1?'s':''}</span>`;}).join('')||'<em>No active rules</em>';
  const ms=legal(state),oc=outcome(state),gone=kingSq(state.b,'w')<0||kingSq(state.b,'b')<0; let msg;
  const why=oc==='draw'&&!gone?drawReason(state):null;
  if(oc) msg=oc==='draw'?(gone?'Both kings destroyed — draw!':(why||'Stalemate')+' — draw.'):`${gone?'A king was destroyed':'Checkmate'} — ${oc==='w'?'White':'Black'} wins!`;
  else if(targeting) msg='Choose a square for '+targeting.name;
  else if(phase==='promo') msg='Choose a promotion piece';
  else if(phase==='pick') msg=(state.t==='w'?'White':'Black')+' is choosing a rule';
  else if(!ms.length) msg='No legal moves — turn skipped';
  else msg=inCheck(state)?'Check':'';
  if(online&&!oc){
    const mine=state.t===online.color;
    if(!online.ready) msg='Waiting for connection';
    else if(!mine&&pickDue()) msg=(state.t==='w'?'White':'Black')+' is choosing a rule';
    else msg=(mine?'Your turn':"Friend's turn")+(msg?' — '+msg:'');
  }
  statusEl.textContent=msg+(note?'  —  '+note:'');
}

const pickDue=()=>state.ply>0&&state.ply%3===0&&state.pickedAt!==state.ply;
function startTurn(){
  if(outcome(state)){busy=false;phase='';pickEl.style.display='none';render();return;}
  if(online&&state.t!==online.color){busy=true;phase='';render();return;}
  const noMoves=!legal(state).length;
  if(pickDue()){
    state={...state,pickedAt:state.ply}; return pickPhase();
  }
  if(noMoves){
    busy=true; render(); const g=gid;
    setTimeout(()=>{if(g!==gid)return;state=record(passState(state));note='';if(online) send();busy=false;startTurn();},1000); return;
  }
  busy=false;render();
}

const causesCheck=r=>(r.id==='charge'||r.id==='retreat')&&!inCheck(state)&&inCheck(activate(state,r));
function pickPhase(){
  busy=true; phase='pick'; const opts=shuf(RULES.filter(r=>!F(state,r.id)&&(!r.need||argCells(state,r.need).length)&&!causesCheck(r))).slice(0,3); render();
  pickEl.innerHTML=`<h2>${state.t==='w'?'White':'Black'}: pick a rule</h2><div class="cards"></div>`;
  opts.forEach(r=>{
    const c=document.createElement('div'); c.className='card';
    c.innerHTML=`<b>${r.name}</b><p><small>${r.dur?r.dur+' turns':'instant'}</small></p>`;
    c.onclick=()=>{
      pickEl.style.display='none';
      if(!r.need) useRule(r);
      else{targeting={name:r.name,cells:argCells(state,r.need),cb:i=>useRule(r,i)};targets=targeting.cells;render();}
    };
    pickEl.querySelector('.cards').appendChild(c);
  });
  pickEl.style.display='flex';
}
function useRule(r,arg){
  note=(state.t==='w'?'White':'Black')+' picked '+r.name;
  state=activate(state,r,arg); phase=''; targeting=null; targets=[]; busy=false; if(online) send(); startTurn();
}

function choosePromotion(m){
  busy=true; phase='promo'; sel=-1; targets=[]; render();
  pickEl.innerHTML=`<h2>Promote to</h2><div class=\"cards\"></div>`;
  for(const [as,name] of [['q','Queen'],['r','Rook'],['b','Bishop'],['n','Knight']]){
    const c=document.createElement('div'); c.className='card'; c.innerHTML=`<b>${name}</b>`;
    c.onclick=()=>{pickEl.style.display='none';phase='';busy=false;play({...m,as});};
    pickEl.querySelector('.cards').appendChild(c);
  }
  pickEl.style.display='flex';
}
function play(m){
  if(m.promo&&!m.as) return choosePromotion(m);
  const capt=!!state.b[m.t]||!!m.ep;
  state=record(apply(state,m)); note=state.note||'';
  sound(capt&&!!state.last); sel=-1; targets=[]; if(online) send(capt); startTurn();
}

grid.addEventListener('pointerdown',e=>{
  const sq=e.target.closest('.sq'); if(!sq) return;
  const i=+sq.dataset.i;
  if(online&&(!online.ready||state.t!==online.color)) return;
  if(targeting){ if(targeting.cells.includes(i)){const cb=targeting.cb;targeting=null;targets=[];cb(i);} return; }
  if(busy||outcome(state)) return;
  if(sel>=0&&targets.includes(i)){play(legal(state).find(m=>m.f===sel&&m.t===i));return;}
  const p=state.b[i];
  if(p&&p[0]===state.t){
    sel=i; targets=legal(state).filter(m=>m.f===i).map(m=>m.t); render();
    drag={from:i,x:e.clientX,y:e.clientY,moved:false,ghost:null};
  } else {sel=-1;targets=[];render();}
});
window.addEventListener('pointermove',e=>{
  if(!drag) return;
  if(!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>5){
    drag.moved=true;
    const src=grid.children[drag.from],node=src.firstChild;
    const g=node.cloneNode(true),size=src.getBoundingClientRect().width;
    Object.assign(g.style,{position:'fixed',width:size+'px',height:size+'px',pointerEvents:'none',zIndex:10,margin:0,display:'flex',alignItems:'center',justifyContent:'center'});
    document.body.appendChild(g); drag.ghost=g; drag.size=size; node.style.opacity=.35;
  }
  if(drag.ghost){drag.ghost.style.left=(e.clientX-drag.size/2)+'px';drag.ghost.style.top=(e.clientY-drag.size/2)+'px';}
});
window.addEventListener('pointerup',e=>{
  if(!drag) return;
  const d=drag; drag=null;
  if(!d.moved) return;
  d.ghost.remove();
  const el=document.elementFromPoint(e.clientX,e.clientY),sq=el&&el.closest('.sq'),to=sq?+sq.dataset.i:-1;
  if(targets.includes(to)) play(legal(state).find(m=>m.f===d.from&&m.t===to)); else render();
});
window.addEventListener('pointercancel',()=>{
  if(!drag) return;
  if(drag.ghost) drag.ghost.remove();
  drag=null; render();
});

newGame();
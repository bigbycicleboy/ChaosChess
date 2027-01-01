let peer=null,conn=null;
const codeEl=document.getElementById('code'),netEl=document.getElementById('net'),newBtn=document.getElementById('newbtn');
const PREFIX='rulechess-';
const makeCode=()=>Array.from({length:6},()=>rnd('ABCDEFGHJKLMNPQRSTUVWXYZ23456789')).join('');

function token(){
  let t=localStorage.getItem('chessToken');
  if(!t){t=makeCode()+makeCode();localStorage.setItem('chessToken',t);}
  return t;
}

function setNet(text){netEl.textContent=text;}

function send(capture){
  if(online&&conn&&conn.open) conn.send({state,note,capture});
}

function receive(msg){
  if(online.color==='w'&&msg.state.game!==state.game) return;
  gid++; state=msg.state; note=msg.note;
  sel=-1; targets=[]; targeting=null; phase=''; busy=false; drag=null;
  pickEl.style.display='none';
  if(msg.capture!==undefined) sound(msg.capture);
  startTurn();
}

function wire(c){
  conn=c;
  c.on('open',()=>{
    if(c!==conn) return;
    online.ready=true; setNet('Connected');
    if(online.color==='w') send();
    render();
  });
  c.on('data',msg=>{if(c===conn) receive(msg);});
  c.on('close',()=>{
    if(c!==conn||!online) return;
    online.ready=false;
    setNet(online.color==='w'?'Friend disconnected. They can rejoin with the same code.':'Disconnected. Press Join game to reconnect.');
    render();
  });
}

function leave(){
  const p=peer;
  online=null; peer=null; conn=null;
  if(p) p.destroy();
  newBtn.disabled=false; setNet('');
}

function startPeer(id){
  if(typeof Peer==='undefined'){setNet('Online play could not load. Check your internet connection.');return null;}
  const p=id?new Peer(id):new Peer();
  p.on('disconnected',()=>{if(p===peer&&!p.destroyed) setTimeout(()=>{if(p===peer&&!p.destroyed&&p.disconnected) p.reconnect();},2000);});
  return p;
}

function hostGame(){
  if(online&&!confirm('Leave the current online game?')) return;
  leave();
  const code=makeCode();
  let friend=null;
  const p=startPeer(PREFIX+code);
  if(!p) return;
  peer=p; online={color:'w',ready:false}; setNet('Connecting...'); newGame();
  p.on('open',()=>{if(p===peer&&!online.ready) setNet('Your code: '+code+' (waiting for your friend)');});
  p.on('connection',c=>{
    if(p!==peer) return;
    if(conn&&conn.open&&c.metadata!==friend){c.on('open',()=>c.close());return;}
    friend=c.metadata;
    const old=conn;
    wire(c);
    if(old) old.close();
  });
  p.on('error',e=>{
    if(p!==peer) return;
    if(e.type==='unavailable-id'){online=null;hostGame();}
    else setNet('Connection problem: '+e.type);
  });
}

function joinGame(){
  const code=codeEl.value.trim().toUpperCase();
  if(!code){setNet('Type the code your friend sent you.');codeEl.focus();return;}
  if(online&&online.ready&&!confirm('Leave the current online game?')) return;
  leave();
  const p=startPeer();
  if(!p) return;
  peer=p; online={color:'b',ready:false}; newBtn.disabled=true; setNet('Connecting...');
  gid++; state=record(initState()); sel=-1; targets=[]; targeting=null; phase=''; note=''; busy=true;
  pickEl.style.display='none'; render();
  p.on('open',()=>{if(p===peer&&!conn) wire(p.connect(PREFIX+code,{metadata:token(),serialization:'json',reliable:true}));});
  p.on('error',e=>{
    if(p!==peer) return;
    setNet(e.type==='peer-unavailable'?'No game found with that code.':'Connection problem: '+e.type);
  });
}

function localGame(){
  if(online&&!confirm('Leave the online game?')) return;
  leave(); newGame();
}

window.addEventListener('pagehide',()=>{if(conn) conn.close();});

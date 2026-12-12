'use strict';
const $ = (selector) => document.querySelector(selector);
const stage = $('#stage'), layer = $('#windowLayer'), walker = $('#walker');
const sound = new RoomSound();
const MAX_OPENINGS = 5;
// Keep the user's arrangement independently of the current viewport.
const layouts = new WeakMap();
const state = {count:0, phase:'room', windows:[], front:10, drawing:null, moving:null, lastFocus:null, scene:'path', walkFrame:0, rainFrame:0};
const sceneOrder = ['canopy','path','lake','stream','door'];
const scenes = {
  path:{image:'assets/forest-path.webp',alt:'A wet forest path disappearing into mist',name:'the quiet path',short:'The path'},
  canopy:{image:'assets/forest-canopy.webp',alt:'Evergreen treetops and mist crossing a green valley',name:'the treetops',short:'The treetops'},
  lake:{image:'assets/forest-lake.png',alt:'A still lake reflecting a misty pine shore at dawn',name:'the still lake',short:'The lake'},
  stream:{image:'assets/forest-stream.png',alt:'Silver water flowing over mossy stones in a woodland stream',name:'the woodland stream',short:'The stream'},
  door:{image:'assets/doorway.webp',alt:'An open wooden door leading to a misty woodland garden',name:'the garden',short:'The garden'}
};
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
let gentle = motionQuery.matches;
try { gentle = gentle || localStorage.getItem('elsewhere-gentle') === 'true'; } catch (_) {}
$('#reduceMotion').checked = gentle; document.body.classList.toggle('gentle',gentle);
const toast = bootstrap.Toast.getOrCreateInstance($('#feedbackToast'),{delay:3400});
function feedback(text) { $('#feedbackMessage').textContent = text; toast.show(); }
function announce(text) { $('#screenReaderStatus').textContent = text; }
function clamp(value,min,max) { return Math.max(min,Math.min(max,value)); }
function updateProgress() {
  document.body.dataset.count = state.count;
  $('#progressCount').textContent = state.count + ' / ' + MAX_OPENINGS;
  $$('#progressDots i').forEach((dot,index)=>dot.classList.toggle('found',index<state.count));
  $('#addWindow').hidden = state.count < 2;
  $('#addWindow').innerHTML = state.count === MAX_OPENINGS ? 'Find the doorway ↗' : '<span aria-hidden="true">＋</span> Another opening <kbd>N</kbd>';
  $('#footerThought').textContent = state.count === 5 ? 'SOME WINDOWS ARE REALLY DOORS.' : 'A LITTLE PATIENCE OPENS THINGS.';
  $('.room-haze').style.opacity = String(.24 + state.count * .11);
  sound.openness(state.count,state.phase==='outside');
}
function $$(selector) {return Array.from(document.querySelectorAll(selector));}
function defaultRect(index) {
  const w=stage.clientWidth,h=stage.clientHeight,mobile=w<600;
  const desktop=[
    [.14,.09,.28,.24],[.78,.03,.15,.48],[.08,.43,.16,.48],[.63,.43,.18,.46],[.40,.08,.23,.78]
  ];
  const small=[
    [.07,.02,.58,.19],[.57,.25,.35,.34],[.06,.36,.36,.36],[.49,.49,.37,.35],[.24,.14,.53,.67]
  ];
  const t=(mobile?small:desktop)[index];
  return {x:Math.round(w*t[0]),y:Math.round(h*t[1]),w:Math.round(Math.max(130,w*t[2])),h:Math.round(Math.max(95,h*t[3]))};
}
function place(pane,rect,remember=true) {
  const w=stage.clientWidth,h=stage.clientHeight;
  rect.w=clamp(rect.w,130,w-24); rect.h=clamp(rect.h,95,h-10);
  rect.x=clamp(rect.x,12,w-rect.w-12);rect.y=clamp(rect.y,0,h-rect.h);
  Object.assign(pane.style,{left:rect.x+'px',top:rect.y+'px',width:rect.w+'px',height:rect.h+'px'});
  if(remember) layouts.set(pane,{x:rect.x/w,y:rect.y/h,w:rect.w/w,h:rect.h/h});
}
function createWindow(rect, userAction=true) {
  if(state.phase!=='room') return;
  if(state.count>=MAX_OPENINGS) {
    const door=state.windows[4]; if(door.hidden)restoreWindow(4);
    door.querySelector('.window-view').focus(); feedback('The doorway is waiting. Click it to step outside.'); return;
  }
  const index=state.count++,scene=sceneOrder[index];
  const pane=document.createElement('article');
  pane.className='forest-window '+(index===0?'panoramic ':index===1||index===3?'silver ':'')+(scene==='door'?'door':'');
  pane.dataset.index=index; pane.dataset.scene=scene; pane.setAttribute('aria-label','Window '+(index+1)+': '+scenes[scene].name);
  pane.innerHTML='<div class="window-titlebar"><div class="traffic-lights">'
    +'<button aria-label="Close window '+(index+1)+'" data-action="close"></button>'
    +'<button aria-label="Minimize window '+(index+1)+'" data-action="minimize"></button>'
    +'<button aria-label="Expand window '+(index+1)+'" data-action="expand"></button></div>'
    +'<span class="window-title">'+(scene==='door'?'a way out':'a little closer')+' / 0'+(index+1)+'</span></div>'
    +'<button class="window-view" aria-label="Step into '+scenes[scene].name+'">'
    +'<img src="'+scenes[scene].image+'" alt="'+scenes[scene].alt+'" draggable="false">'
    +'<span class="window-rain" aria-hidden="true"></span>'
    +(scene==='door'?'<span class="door-invitation">STEP OUTSIDE ↗</span>':'<span class="window-caption">A little closer ↗</span>')
    +'</button><button class="window-resize" aria-label="Resize window '+(index+1)+'" title="Drag to resize. Arrow keys also resize."></button>';
  layer.append(pane);state.windows.push(pane);place(pane,rect||defaultRect(index));
  pane.style.zIndex=++state.front;
  pane.querySelector('.window-view').addEventListener('click',()=>enterScene(scene,pane.querySelector('.window-view')));
  pane.querySelectorAll('[data-action]').forEach(button=>button.addEventListener('click',()=>{
    if(button.dataset.action==='expand')enterScene(scene,button);
    else tuckWindow(index);
  }));
  const titlebar=pane.querySelector('.window-titlebar');
  titlebar.addEventListener('pointerdown',event=>{
    if(event.target.closest('button'))return;
    event.stopPropagation();titlebar.setPointerCapture(event.pointerId);
    const r=pane.getBoundingClientRect();
    state.moving={pane,titlebar,id:event.pointerId,x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,left:parseFloat(pane.style.left),top:parseFloat(pane.style.top),w:r.width,h:r.height};
    pane.classList.add('is-dragging');pane.style.zIndex=++state.front;
  });
  titlebar.addEventListener('pointermove',event=>{
    const d=state.moving;if(!d||d.pane!==pane)return;
    sound.dragMove(Math.hypot(event.clientX-d.lastX,event.clientY-d.lastY),event.clientX/innerWidth*2-1);
    d.lastX=event.clientX;d.lastY=event.clientY;
    place(pane,{x:d.left+event.clientX-d.x,y:d.top+event.clientY-d.y,w:d.w,h:d.h});
  });
  const stopMove=()=>{if(state.moving?.pane===pane){pane.classList.remove('is-dragging');state.moving=null;sound.stopDrag();}};
  titlebar.addEventListener('pointerup',stopMove);titlebar.addEventListener('pointercancel',stopMove);
  titlebar.addEventListener('lostpointercapture',stopMove);
  titlebar.addEventListener('dblclick',()=>enterScene(scene,titlebar));
  const resizeHandle=pane.querySelector('.window-resize');
  let resizing=null;
  resizeHandle.addEventListener('pointerdown',event=>{
    event.stopPropagation();resizeHandle.setPointerCapture(event.pointerId);
    resizing={x:event.clientX,y:event.clientY,lastX:event.clientX,lastY:event.clientY,left:parseFloat(pane.style.left),top:parseFloat(pane.style.top),w:parseFloat(pane.style.width),h:parseFloat(pane.style.height)};
    pane.style.zIndex=++state.front;
  });
  resizeHandle.addEventListener('pointermove',event=>{
    if(!resizing)return;
    const r=resizing;
    sound.dragMove(Math.hypot(event.clientX-r.lastX,event.clientY-r.lastY),event.clientX/innerWidth*2-1);
    r.lastX=event.clientX;r.lastY=event.clientY;
    place(pane,{x:r.left,y:r.top,w:Math.min(stage.clientWidth-r.left-12,r.w+event.clientX-r.x),h:Math.min(stage.clientHeight-r.top,r.h+event.clientY-r.y)});
  });
  const stopResize=()=>{resizing=null;sound.stopDrag();};
  resizeHandle.addEventListener('pointerup',stopResize);
  resizeHandle.addEventListener('pointercancel',stopResize);
  resizeHandle.addEventListener('lostpointercapture',stopResize);
  resizeHandle.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(event.key))return;
    event.preventDefault();
    const r={x:parseFloat(pane.style.left),y:parseFloat(pane.style.top),w:parseFloat(pane.style.width),h:parseFloat(pane.style.height)};
    const step=event.shiftKey?20:10;
    if(event.key==='ArrowRight')r.w+=step;if(event.key==='ArrowLeft')r.w-=step;
    if(event.key==='ArrowDown')r.h+=step;if(event.key==='ArrowUp')r.h-=step;
    place(pane,r);
    sound.click();
  });
  updateProgress();
  if(state.count>1)$('#intro').classList.add('departed');
  if(userAction) {
    sound.chime(index);
    walkTo(parseFloat(pane.style.left)+parseFloat(pane.style.width)*.55);
    announce('Opening '+state.count+' of five. '+(scene==='door'?'A doorway has appeared.':'A forest window is open.'));
    if(scene==='door')feedback('Some windows are really doors. Step through this one.');
    else if(state.count===2)feedback('Drag a title bar to rearrange. Click a landscape to step in.');
  }
  return pane;
}
function tuckWindow(index) {
  const pane=state.windows[index];pane.hidden=true;
  if(!$('#restore-'+index)) {
    const tab=document.createElement('button');tab.className='btn dock-tab';tab.id='restore-'+index;
    tab.textContent=(index===4?'↗ the doorway':'↗ a little closer / 0'+(index+1));
    tab.setAttribute('aria-label','Reopen window '+(index+1));tab.onclick=()=>restoreWindow(index);$('#windowDock').append(tab);
    tab.focus();
  }
  announce('Window tucked away. Reopen it using the dock.');
}
function restoreWindow(index) {
  const pane=state.windows[index];pane.hidden=false;pane.style.zIndex=++state.front;
  $('#restore-'+index)?.remove();pane.querySelector('.window-view').focus();sound.chime(index);
}
function walkTo(target) {
  cancelAnimationFrame(state.walkFrame);
  if(state.phase!=='room')return;
  const start=parseFloat(getComputedStyle(walker).left),end=clamp(target,10,stage.clientWidth-40);
  if(gentle){walker.style.left=end+'px';return;}
  const duration=Math.min(2500,Math.max(700,Math.abs(end-start)*4));
  const t0=performance.now();let lastStep=0;
  walker.classList.add('walking');walker.style.transform=end<start?'scaleX(-1)':'';
  function move(now) {
    if(state.phase!=='room'){walker.classList.remove('walking');return;}
    const p=Math.min(1,(now-t0)/duration),x=start+(end-start)*(p*p*(3-2*p));
    walker.style.left=x+'px';
    if(now-lastStep>310){sound.footstep(x/stage.clientWidth*2-1);lastStep=now;}
    if(p<1)state.walkFrame=requestAnimationFrame(move);else walker.classList.remove('walking');
  }
  state.walkFrame=requestAnimationFrame(move);
}
// Both custom drawn windows and a keyboard/button path lead to the same state.
stage.addEventListener('pointerdown',event=>{
  if(event.target.closest('button,a,.forest-window,.intro')||state.phase!=='room'||event.button!==0)return;
  if(state.count>=5){feedback('Five openings found. The doorway will take you outside.');return;}
  const bounds=stage.getBoundingClientRect();
  state.drawing={x:event.clientX-bounds.left,y:event.clientY-bounds.top,lastX:event.clientX-bounds.left,lastY:event.clientY-bounds.top,time:performance.now(),id:event.pointerId};
  stage.setPointerCapture(event.pointerId);
  $('#drawing').hidden=false;renderDrawing();
  function holdPreview(){
    const d=state.drawing;if(!d)return;
    const seconds=(performance.now()-d.time)/1000;
    $('#drawing').style.setProperty('--hold-progress',Math.min(100,seconds/1.2*100)+'%');
    $('.draw-label').textContent=seconds<1.2?'KEEP HOLDING · '+seconds.toFixed(1)+'s':'RELEASE TO OPEN ↗';
    requestAnimationFrame(holdPreview);
  }
  holdPreview();
});
function renderDrawing(){
  const d=state.drawing;if(!d)return;
  Object.assign($('#drawing').style,{left:Math.min(d.x,d.lastX)+'px',top:Math.min(d.y,d.lastY)+'px',width:Math.max(2,Math.abs(d.lastX-d.x))+'px',height:Math.max(2,Math.abs(d.lastY-d.y))+'px'});
}
stage.addEventListener('pointermove',event=>{
  const d=state.drawing;if(!d)return;
  const r=stage.getBoundingClientRect();
  sound.dragMove(Math.hypot(event.clientX-r.left-d.lastX,event.clientY-r.top-d.lastY),event.clientX/innerWidth*2-1);
  d.lastX=clamp(event.clientX-r.left,0,r.width);d.lastY=clamp(event.clientY-r.top,0,r.height);renderDrawing();
});
stage.addEventListener('pointerup',()=>{
  sound.stopDrag();
  const d=state.drawing;if(!d)return;
  const w=Math.abs(d.lastX-d.x),h=Math.abs(d.lastY-d.y);$('#drawing').hidden=true;state.drawing=null;
  if(w>60&&h>55)createWindow({x:Math.min(d.x,d.lastX),y:Math.min(d.y,d.lastY),w:Math.max(150,w),h:Math.max(110,h)});
  else if(performance.now()-d.time>450)createWindow({x:d.x-90,y:d.y-60,w:190,h:160});
  else {walkTo(d.x);feedback('Hold and drag a little rectangle. Or press N to open a window.');}
});
stage.addEventListener('pointercancel',()=>{state.drawing=null;$('#drawing').hidden=true;sound.stopDrag();});
stage.addEventListener('lostpointercapture',()=>sound.stopDrag());
$('#openWindow').onclick=()=>createWindow();
$('#addWindow').onclick=()=>createWindow();
$('#resetRoom').onclick=()=>{
  cancelAnimationFrame(state.walkFrame);walker.classList.remove('walking');
  layer.replaceChildren();$('#windowDock').replaceChildren();state.windows=[];state.count=0;
  $('#intro').classList.remove('departed');createWindow(null,false);
  walker.style.left='27%';feedback('Back to a small beginning.');$('#openWindow').focus();
};
function enterScene(scene,trigger) {
  if(state.phase!=='room')return;
  state.phase='outside';state.scene=scene;state.lastFocus=trigger;
  document.body.dataset.phase='outside';cancelAnimationFrame(state.walkFrame);walker.classList.remove('walking');
  const view=$('#outside'),asset=scenes[scene];
  $('#outsideImage').src=asset.image;$('#outsideImage').alt=asset.alt;
  $('#outsideEyebrow').textContent=scene==='door'?'YOU FOUND YOUR WAY':'A LITTLE CLOSER TO THE QUIET';
  $('#outsideTitle').innerHTML=scene==='door'?'You were never<br>meant to stay inside.':'There is more<br>on the other side.';
  view.hidden=false;$('#room').inert=true;
  if(!gentle) {
    const r=trigger.getBoundingClientRect();
    view.animate([{clipPath:'inset('+r.top+'px '+(innerWidth-r.right)+'px '+(innerHeight-r.bottom)+'px '+r.left+'px)'},{clipPath:'inset(0px 0px 0px 0px)'}],{duration:1300,easing:'cubic-bezier(.22,.72,.12,1)'});
  }
  $('#progressLabel').textContent='ON THE OTHER SIDE';sound.threshold();sound.openness(state.count,true);
  $('#returnRoom').focus({preventScroll:true});startRain();announce('You are outside. Escape or Return to the room brings you back.');
}
function returnToRoom() {
  if(state.phase!=='outside')return;
  state.phase='room';document.body.dataset.phase='room';$('#outside').hidden=true;$('#room').inert=false;
  cancelAnimationFrame(state.rainFrame);$('#progressLabel').textContent='OPENINGS DISCOVERED';
  sound.openness(state.count,false);state.lastFocus?.focus({preventScroll:true});
  announce('Back in the room. Your windows are still here.');
}
$('#returnRoom').onclick=returnToRoom;
$('#keepMoment').onclick=()=>{
  const source=$('#outsideImage');
  if(!source.complete||!source.naturalWidth){feedback('The landscape is still arriving. Try again in a moment.');return;}
  const canvas=document.createElement('canvas');canvas.width=1600;canvas.height=1000;const ctx=canvas.getContext('2d');
  const s=Math.max(1600/source.naturalWidth,1000/source.naturalHeight),w=source.naturalWidth*s,h=source.naturalHeight*s;
  ctx.drawImage(source,(1600-w)/2,(1000-h)/2,w,h);
  ctx.fillStyle='#08150d75';ctx.fillRect(0,0,1600,1000);
  ctx.fillStyle='#e3ebd9';ctx.font='28px Arial';ctx.fillText('elsewhere°',65,78);
  ctx.font='56px Georgia';ctx.fillText('A little more outside.',65,860);
  ctx.font='16px monospace';ctx.fillText('A MOMENT KEPT · '+new Date().toISOString().slice(0,10),68,915);
  canvas.toBlob(blob=>{
    if(!blob){feedback('Could not save the image. Please try again.');return;}
    const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='a-little-elsewhere.png';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),5000);feedback('A little outside, saved as a postcard.');sound.chime(1);
  },'image/png');
};
async function toggleSound() {
  try {
    const enabled=await sound.toggle();syncSoundState();
    sound.openness(state.count,state.phase==='outside');if(enabled)sound.chime(0);
  } catch(error) {feedback('Sound is unavailable in this browser. You can still explore quietly.');}
}
function syncSoundState() {
  const enabled=sound.enabled;
  document.body.dataset.audio=enabled?'on':'off';
  document.body.dataset.audioState=!enabled?'muted':sound.ctx?.state==='running'?'playing':'waiting';
  $('#soundLabel').textContent=enabled?'SOUND ON':'SOUND OFF';
  $('#soundToggle').setAttribute('aria-pressed',String(enabled));
  $('#soundToggle').setAttribute('aria-label',enabled?'Turn sound off':'Turn sound on');
  $('#soundToggle').title=enabled&&!sound.ctx?'Sound is on. Playback starts with your first click or drag.':enabled?'Mute all sounds (M)':'Turn sound on (M)';
}
async function activateSound(event) {
  if(!sound.enabled||event.target.closest('#soundToggle')||event.type==='keydown'&&(event.key.toLowerCase()==='m'||event.ctrlKey||event.metaKey||event.altKey))return;
  try {
    await sound.unlock();sound.openness(state.count,state.phase==='outside');syncSoundState();
    sound.ctx.onstatechange=syncSoundState;
  } catch (_) { document.body.dataset.audioState='unavailable'; }
}
document.addEventListener('pointerdown',activateSound,{capture:true});
document.addEventListener('keydown',activateSound,{capture:true});
document.addEventListener('click',event=>{
  if(event.target.closest('button,a,summary')&&!event.target.closest('#soundToggle'))sound.click();
},{capture:true});
addEventListener('blur',()=>sound.stopDrag());
syncSoundState();
$('#soundToggle').onclick=toggleSound;
$('#volume').oninput=event=>{sound.setVolume(Number(event.target.value)/100);$('#volumeValue').textContent=event.target.value+'%';};
function closeMixer() {$('#mixer').hidden=true;$('#mixToggle').setAttribute('aria-expanded','false');}
$('#mixToggle').onclick=()=>{const open=$('#mixer').hidden;$('#mixer').hidden=!open;$('#mixToggle').setAttribute('aria-expanded',String(open));};
$('#closeMixer').onclick=()=>{closeMixer();$('#mixToggle').focus();};
document.addEventListener('pointerdown',event=>{if(!event.target.closest('.sound-controls'))closeMixer();});
$('#reduceMotion').onchange=event=>{
  gentle=event.target.checked;document.body.classList.toggle('gentle',gentle);
  try{localStorage.setItem('elsewhere-gentle',String(gentle));}catch(_){}
  if(state.phase==='outside')startRain();
};
motionQuery.addEventListener('change',event=>{
  if(event.matches){gentle=true;document.body.classList.add('gentle');$('#reduceMotion').checked=true;cancelAnimationFrame(state.rainFrame);}
});
document.addEventListener('visibilitychange',()=>sound.visibility(document.hidden));
document.addEventListener('keydown',event=>{
  if(event.target.matches('input,select,textarea')||event.ctrlKey||event.metaKey||event.altKey)return;
  if(event.key==='Escape'){if(!$('#mixer').hidden)closeMixer();else if(!$('#guideModal').classList.contains('show'))returnToRoom();}
  if($('#guideModal').classList.contains('show'))return;
  if(event.key.toLowerCase()==='n'&&state.phase==='room'){event.preventDefault();createWindow();}
  if(event.key.toLowerCase()==='m'){event.preventDefault();toggleSound();}
  if(event.key.toLowerCase()==='h'){bootstrap.Modal.getOrCreateInstance($('#guideModal')).show();}
});
function startRain(){
  cancelAnimationFrame(state.rainFrame);if(gentle||state.phase!=='outside')return;
  const canvas=$('#rain'),ctx=canvas.getContext('2d');canvas.width=innerWidth;canvas.height=innerHeight;
  const drops=Array.from({length:75},()=>({x:Math.random()*canvas.width,y:Math.random()*canvas.height,s:5+Math.random()*7,l:10+Math.random()*22}));
  let last=0;
  function draw(time){
    if(state.phase!=='outside'||gentle)return;
    if(time-last>28){ctx.clearRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#c9dfd2';ctx.lineWidth=.6;
      drops.forEach(d=>{ctx.beginPath();ctx.moveTo(d.x,d.y);ctx.lineTo(d.x-2,d.y+d.l);ctx.stroke();d.y+=d.s;if(d.y>canvas.height){d.y=-30;d.x=Math.random()*canvas.width;}});
      last=time;
    }state.rainFrame=requestAnimationFrame(draw);
  }state.rainFrame=requestAnimationFrame(draw);
}
let resizeTimer;
addEventListener('resize',()=>{clearTimeout(resizeTimer);resizeTimer=setTimeout(()=>{
  const w=stage.clientWidth,h=stage.clientHeight;
  state.windows.forEach((pane,index)=>{
    const saved=layouts.get(pane);
    const rect=saved?{x:saved.x*w,y:saved.y*h,w:saved.w*w,h:saved.h*h}:defaultRect(index);
    // Clamp the projection without overwriting its saved proportions, so a
    // temporary narrow viewport does not erase the larger-screen arrangement.
    place(pane,rect,false);
  });
  if(state.phase==='outside')startRain();
},150);});
createWindow(null,false);

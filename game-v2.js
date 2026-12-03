const SAVE_KEY = 'ufn-dead-station-v3';
const LIMIT_MS = 60 * 60 * 1000;
const $ = id => document.getElementById(id);
const panel = $('panel');

const rooms = [
  {id:'bay',name:'Shuttle Bay',deck:'DECK 03 / SHUTTLE BAY',description:'Drone R-7 has arrived. The crew shuttle is sealed behind its boarding tunnel.',art:'assets/shuttle-bay.png',objects:['grate','locker','habLog','shuttle']},
  {id:'engineering',name:'Engineering Bay',deck:'DECK 02 / ENGINEERING',description:'Trace the wiring, reroute coolant, and restart the atmosphere plant.',art:'assets/engineering-bay.png',objects:['schematic','reactor','coolant','life']},
  {id:'operations',name:'Operations Hub',deck:'DECK 01 / OPERATIONS',description:'Recover the station sweep, tune the relay, and decode its warning.',art:'assets/operations-hub.png',objects:['chart','sensors','beacon','comms','relay','decoder','cipherWheel']},
  {id:'defense',name:'Defense Gallery',deck:'DECK 01 / DEFENSE GALLERY',description:'Verify contact identities and defend the departure corridor.',art:'assets/defense-gallery.png',objects:['sweep','iffManual','iff','defense','launchProtocol']}
];
const names = {
  grate:'Floor grate',locker:'Supply locker',habLog:'Habitation log',shuttle:'Shuttle access',
  schematic:'Wiring schematic',reactor:'Power junction',coolant:'Coolant manifold',life:'Life support',
  chart:'Sector chart',sensors:'Sensor array',beacon:'Beacon plate',comms:'Communications',relay:'Packet router',decoder:'Signal decoder',cipherWheel:'Cipher wheel',
  sweep:'Sweep record',iffManual:'IFF manual',iff:'Contact verifier',defense:'Defense grid',launchProtocol:'Launch protocol'
};
const icons = {grate:'⌕',locker:'▤',habLog:'≡',shuttle:'➤',schematic:'⌁',reactor:'ϟ',coolant:'⊕',life:'◌',chart:'✧',sensors:'◎',beacon:'⌖',comms:'≋',relay:'⤨',decoder:'⌘',cipherWheel:'◉',sweep:'⌁',iffManual:'▤',iff:'⊙',defense:'✦',launchProtocol:'≡'};
const checklist = [['power','Main power'],['coolant','Coolant loop'],['life','Life support'],['sensors','Sensor array'],['comms','Communications'],['iff','Contact verification'],['defense','Defense grid']];
const pipeTypes = ['elbow','elbow','elbow','elbow','straight','elbow','elbow','elbow','elbow'];
const initialPipes = [2,1,0,0,1,3,1,2,0];
const enemyWaves = [
  [{at:0,lane:1,type:'scout'},{at:2.7,lane:3,type:'scout'},{at:5.4,lane:0,type:'scout'},{at:8.1,lane:4,type:'scout'}],
  [{at:0,lane:2,type:'raider'},{at:2.8,lane:0,type:'scout'},{at:5.6,lane:4,type:'scout'},{at:8.4,lane:1,type:'raider'},{at:11.2,lane:3,type:'scout'}],
  [{at:0,lane:4,type:'scout'},{at:2.8,lane:2,type:'raider'},{at:5.6,lane:1,type:'scout'},{at:8.4,lane:3,type:'raider'},{at:11.2,lane:0,type:'scout'},{at:14,lane:2,type:'bomber'}],
  [{at:0,lane:0,type:'decoy'},{at:1.8,lane:3,type:'scout'},{at:4,lane:1,type:'raider'},{at:6.5,lane:4,type:'scout'},{at:9,lane:2,type:'bomber'},{at:12,lane:0,type:'raider'}],
  [{at:0,lane:2,type:'raider'},{at:2,lane:4,type:'scout'},{at:4,lane:0,type:'decoy'},{at:6,lane:1,type:'bomber'},{at:8,lane:3,type:'raider'},{at:10,lane:4,type:'scout'},{at:12,lane:2,type:'bomber'}]
];
const enemyStats = {scout:{hp:1,speed:.073,damage:1},raider:{hp:2,speed:.057,damage:2},bomber:{hp:3,speed:.045,damage:3},decoy:{hp:1,speed:.064,damage:0}};

function blankState(){return {
  started:false,ended:null,operator:'UFN-OPERATOR',deadline:0,room:'bay',
  badge:false,lockerUnlocked:false,cell:false,cellInstalled:false,tag:false,strip:false,lens:false,chartRevealed:false,cartridge:false,relayKey:false,overrideKey:false,overrideApplied:false,heldItem:null,
  power:false,coolant:false,life:false,sensors:false,comms:false,relay:false,decoded:false,iff:false,armed:false,defense:false,
  pipes:[...initialPipes],sequence:[],selectedHostiles:[],shuttleCode:false,shuttleStep:0,
  found:[],hintsUsed:0,hintStage:'',hintLevel:0,battle:null,retries:0,message:'Drone R-7 uplink established. Station systems offline.'
};}
let state;
try { state = {...blankState(),...JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')}; } catch {state=blankState();}
if(!Array.isArray(state.found))state.found=[];
if(!Array.isArray(state.pipes)||state.pipes.length!==9)state.pipes=[...initialPipes];
if(!Array.isArray(state.sequence))state.sequence=[];
if(!Array.isArray(state.selectedHostiles))state.selectedHostiles=[];
const save = () => localStorage.setItem(SAVE_KEY,JSON.stringify(state));
const restored = () => checklist.every(([key])=>state[key]);
function show(screen){for(const id of ['intro','game','battle','ending'])$(id).classList.toggle('hidden',id!==screen);}
function status(message){state.message=message;$('eventLine').textContent=message;save();}
function feedback(message,type=''){$('panelFeedback').textContent=message;$('panelFeedback').className=`feedback ${type}`;}
function setPanel(kicker,title,body){$('panelKicker').textContent=kicker;$('panelTitle').textContent=title;$('panelBody').innerHTML=body;feedback('');if(!panel.open)panel.showModal();}
function start(){const name=$('callsign').value.trim().slice(0,18)||'UFN-OPERATOR';state=blankState();state.operator=name;state.started=true;state.deadline=Date.now()+LIMIT_MS;save();show('game');render();}
function restart(){if(state.started&&!state.ended&&!confirm('Restart the mission and clear all drone progress?'))return;state=blankState();save();if(panel.open)panel.close();show('intro');}
function finish(win){if(!state.ended){state.ended=win?'won':'lost';save();}if(panel.open)panel.close();show('ending');$('endingKicker').textContent=win?'MISSION COMPLETE // SHUTTLE AWAY':'MISSION FAILED // STATION LOST';$('endingTitle').textContent=win?'THE CREW ESCAPED.':'TIME RAN OUT.';$('endingBody').textContent=win?'Drone R-7 restored Relay N-7, held the Ghost attack, and opened the departure corridor. The stranded UFN crew boarded the shuttle and escaped.':'Ghost craft reached the station before the drone could clear the shuttle. Restart the mission to try again.';const left=Math.max(0,state.deadline-Date.now());$('endingTime').textContent=win?`${Math.ceil(left/60000)} MIN REMAINING`:'60 MIN ELAPSED';$('endingHints').textContent=`${state.hintsUsed} HINT${state.hintsUsed===1?'':'S'} USED`;}
function tick(){if(!state.started||state.ended)return;const left=Math.max(0,state.deadline-Date.now());const time=`${String(Math.floor(left/60000)).padStart(2,'0')}:${String(Math.floor(left%60000/1000)).padStart(2,'0')}`;$('timer').textContent=time;$('battleTimer').textContent=time;if(left===0)finish(false);}

const itemInfo = {
  badge:{label:'UFN access badge',kind:'cargo',body:'A physical UFN access badge found beneath the shuttle bay grate. Its worn strip still opens the supply locker. Select Use item, then open the supply locker reader.',usable:true},
  cell:{label:'Spare power cell',kind:'cargo',body:'A charged replacement cell for the engineering power junction. Select Use item, then open the power junction.',usable:true},
  lens:{label:'Polarising lens',kind:'cargo',body:'A detachable optical filter from station storage. Fit it to the drone camera to read damaged markings. Select Use item, then inspect the sector chart.',usable:true},
  overrideKey:{label:'Shuttle override key',kind:'cargo',body:'A mechanical override key ejected from the defense grid after the attack. Select Use item, then open the shuttle cradle.',usable:true},
  tag:{label:'Service tag',kind:'cargo',body:'A laminated service tag from the supply locker. Its edges are separating. The drone gripper could peel it apart.',action:'peel-tag',actionLabel:'Peel back laminate'},
  strip:{label:'Maintenance strip',kind:'clue',body:'Cold boot cable order: AMBER → BLUE → WHITE → RED. Relay adjustment after cold boot: add 5 to the beacon plate frequency.'},
  habLog:{label:'Habitation log',kind:'clue',body:'Air restart values were written as offsets: oxygen 20+1, temperature 22−4, pressure 98+3. Enter the resulting three values at life support.'},
  schematic:{label:'Wiring schematic',kind:'clue',body:'Cable colours connect to breaker letters: AMBER=C, BLUE=A, WHITE=B, RED=D. Combine this with the maintenance strip.'},
  chart:{label:'Revealed sector chart',kind:'clue',body:'Under the polarising lens: NORTH=2, EAST=7, SOUTH=4, WEST=9. The sweep record in the defense gallery gives the direction order.'},
  beacon:{label:'Beacon plate',kind:'clue',body:'The old relay channel was 279. The maintenance strip gives the cold boot adjustment.'},
  sweep:{label:'Sweep record',kind:'clue',body:'Last clear sensor sweep: WEST → NORTH → EAST. Convert these directions using the sector chart.'},
  cipherWheel:{label:'Cipher wheel',kind:'clue',body:'The station wheel is set to A→D, B→E, C→F. To read an intercepted packet, shift each letter back three places.'},
  cartridge:{label:'Signal cartridge',kind:'cargo',body:'A cracked cartridge recovered from the communications array. The casing hides a second layer of data contacts.',action:'open-cartridge',actionLabel:'Pry open casing'},
  relayKey:{label:'Relay key',kind:'clue',body:'Four-colour packet route: AMBER=E, BLUE=C, WHITE=A, RED=D. Use the colour order on the maintenance strip to route the packet.'},
  packet:{label:'Intercepted packet',kind:'clue',body:'Encrypted payload: JKRVWV. The cipher wheel shows the shift needed to read it.'},
  decodedPacket:{label:'Decoded Ghost warning',kind:'clue',body:'The packet reads GHOSTS. The warning states that attackers copied UFN transponder headers. Verify handshakes instead of trusting callsigns.'},
  iffManual:{label:'IFF manual',kind:'clue',body:'A genuine transponder checksum equals the first two handshake digits added together, modulo 10. Any mismatch is a spoofed hostile. Defense authorization uses the two hostile contact suffixes in ascending bearing order.'},
  hostileProfiles:{label:'Verified hostile contacts',kind:'clue',body:'UFN-34 at bearing 120° and UFN-31 at bearing 300° have invalid handshake checksums. Both are Ghost vessels with copied headers.'},
  launchProtocol:{label:'Launch protocol',kind:'clue',body:'After all station systems are green and the attack is repelled, assemble the shuttle release code from the four system seals in this order: SIGNAL → AIR → SCAN → GRID.'},
  powerSeal:{label:'Grid seal 7',kind:'clue',body:'Power junction output seal: GRID = 7.'},
  lifeSeal:{label:'Air seal 2',kind:'clue',body:'Life support output seal: AIR = 2.'},
  sensorSeal:{label:'Scan seal 9',kind:'clue',body:'Sensor array output seal: SCAN = 9.'},
  commsSeal:{label:'Signal seal 4',kind:'clue',body:'Communications output seal: SIGNAL = 4.'}
};
function record(key){if(!itemInfo[key]||state.found.includes(key))return;state.found.push(key);save();renderInventory();}
function itemLabel(key){
  if(key==='tag')return state.strip?'Opened service tag':'Sealed service tag';
  if(key==='cartridge')return state.relayKey?'Opened signal cartridge':'Damaged signal cartridge';
  if(key==='badge'&&state.lockerUnlocked)return 'UFN badge · locker opened';
  if(key==='cell'&&state.cellInstalled)return 'Power cell · installed';
  if(key==='lens'&&state.chartRevealed)return 'Polarising lens · fitted';
  if(key==='overrideKey'&&state.overrideApplied)return 'Shuttle key · inserted';
  return itemInfo[key]?.label||key;
}
function itemImage(key){
  const file=key==='tag'?`service-tag-${state.strip?'open':'sealed'}.png`:key==='cartridge'?`cartridge-${state.relayKey?'open':'sealed'}.png`:key==='chart'?'chart-revealed.png':null;
  return file?`<figure class="inspection-art"><img src="assets/items/${file}" alt="${itemLabel(key)} close-up"><figcaption>DRONE R-7 / MAGNIFIED OBJECT FEED</figcaption></figure>`:'';
}
function itemUsed(key){return key==='badge'&&state.lockerUnlocked||key==='cell'&&state.cellInstalled||key==='lens'&&state.chartRevealed||key==='overrideKey'&&state.overrideApplied;}
function itemThumb(key){
  const file=key==='tag'?`service-tag-${state.strip?'open':'sealed'}.png`:key==='cartridge'?`cartridge-${state.relayKey?'open':'sealed'}.png`:key==='chart'?'chart-revealed.png':null;
  return file?`<img class="item-thumb" src="assets/items/${file}" alt="">`:'';
}
function renderInventory(){
  const kinds=['cargo','clue'];$('gripperStatus').textContent=state.heldItem?`Gripper: ${itemLabel(state.heldItem)}`:'Gripper empty';
  $('inventory').innerHTML=state.found.length?kinds.map(kind=>{
    const items=state.found.filter(key=>itemInfo[key]?.kind===kind);if(!items.length)return'';
    return `<div class="inventory-group"><strong>${kind==='cargo'?'CARGO':'EVIDENCE LOG'}</strong>${items.map(key=>`<button class="${state.heldItem===key?'held':''} ${itemUsed(key)?'spent':''}" type="button" data-item="${key}">${itemThumb(key)}<span>${itemLabel(key)}${state.heldItem===key?' · IN GRIPPER':''}</span></button>`).join('')}</div>`;
  }).join(''):'<span class="empty">No cargo or clues recovered</span>';
}
function examineItem(key){
  const item=itemInfo[key];if(!item||!state.found.includes(key))return;
  const opened=key==='tag'&&state.strip||key==='cartridge'&&state.relayKey;
  const action=item.action&&!opened?`<button data-act="${item.action}">${item.actionLabel}</button>`:'';
  const used=itemUsed(key);
  const use=item.usable&&!used?`<button class="small-action" data-act="equip-item" data-value="${key}">${state.heldItem===key?'Remove from gripper':'Use item with drone gripper'}</button>`:'';
  const body=key==='tag'&&state.strip?'The laminate has been peeled back. A maintenance strip was found inside and copied to the evidence log.':key==='cartridge'&&state.relayKey?'The casing is open. A brass relay key and folded intercepted packet were recovered and logged.':key==='lens'&&state.chartRevealed?'The polarising lens is fitted to the drone camera. It exposed the sector chart markings.':key==='badge'&&state.lockerUnlocked?'The badge opened the shuttle bay supply locker.':key==='cell'&&state.cellInstalled?'The cell is installed at the engineering power junction.':key==='overrideKey'&&state.overrideApplied?'The key is inserted in the shuttle cradle.':item.body;
  setPanel('DRONE CARGO / EXAMINE',itemLabel(key),`${itemImage(key)}<p>${body}</p>${action}${use}`);
}

function render(){if(!state.started||state.ended)return;tick();const index=Math.max(0,rooms.findIndex(room=>room.id===state.room));const current=rooms[index];state.room=current.id;$('roomDeck').textContent=current.deck;$('roomName').textContent=current.name;$('roomDescription').textContent=current.description;$('roomIndex').textContent=`${String(index+1).padStart(2,'0')} / ${String(rooms.length).padStart(2,'0')}`;$('room').className=`room room-${current.id}`;$('room').setAttribute('aria-label',current.name);$('roomArt').style.backgroundImage=`url("${current.art}")`;$('prevRoom').disabled=index===0;$('nextRoom').disabled=index===rooms.length-1;$('prevRoom').setAttribute('aria-label',index===0?'No previous room':`Go to ${rooms[index-1].name}`);$('nextRoom').setAttribute('aria-label',index===rooms.length-1?'No next room':`Go to ${rooms[index+1].name}`);$('roomRoute').innerHTML=rooms.map((room,i)=>`<span class="route-node ${i===index?'current':''}" ${i===index?'aria-current="location"':''}>${room.name}</span>`).join('');$('hotspots').innerHTML=current.objects.map(key=>`<button class="hotspot ${key} ${state[key]?'complete':''} ${key==='defense'&&state.armed&&!state.defense?'alert':''}" data-object="${key}" type="button"><span class="hotspot-icon" aria-hidden="true">${icons[key]}</span><span>${names[key]}</span></button>`).join('');$('objectButtons').innerHTML=current.objects.map(key=>`<button type="button" data-object="${key}">${names[key]}</button>`).join('');$('stationStatus').textContent=restored()?'RESTORED':state.power?'PARTIAL POWER':'OFFLINE';$('threatStatus').textContent=state.defense?'REPELLED':state.battle?.status==='active'?'ENGAGED':state.sensors?'GHOST CONTACTS':'UNKNOWN';$('operatorName').textContent=state.operator;$('eventLine').textContent=state.message;$('objectiveText').textContent=restored()?state.overrideApplied?'Assemble the release code from the four system seals, then board the crew.':'Return to the shuttle bay and fit the mechanical override key to the shuttle cradle.':state.armed?'Run the defense encounter to protect the shuttle corridor.':state.sensors?'Ghost contacts inbound. Verify their identities and arm the defense grid.':'Search station records and restore the drone-accessible systems.';$('checklist').innerHTML=checklist.map(([key,label])=>`<li class="${state[key]?'done':''}">${label}</li>`).join('');renderInventory();}
function moveRoom(offset){const index=rooms.findIndex(room=>room.id===state.room);const next=rooms[index+offset];if(!next||!state.started||state.ended)return;if(panel.open)panel.close();state.room=next.id;state.sequence=[];save();render();}

function pipePorts(index){const rot=state.pipes[index]%4;const base=pipeTypes[index]==='straight'?[0,2]:[0,1];return base.map(port=>(port+rot)%4);}
function pipeSymbol(index){const rot=state.pipes[index]%4;return pipeTypes[index]==='straight'?(rot%2?'─':'│'):['└','┌','┐','┘'][rot];}
function renderPipes(){return `<p>Rotate the pipe pieces to carry coolant from <strong>IN</strong> on the left to <strong>OUT</strong> on the right. The flow must pass through the central filter.</p><div class="pipe-board"><span class="pipe-end">IN</span><div class="pipe-grid">${state.pipes.map((_,i)=>`<button type="button" class="pipe-tile ${i===4?'filter':''}" data-act="rotate-pipe" data-index="${i}" aria-label="Rotate pipe row ${Math.floor(i/3)+1} column ${i%3+1}">${pipeSymbol(i)}</button>`).join('')}</div><span class="pipe-end">OUT</span></div><p class="dim">The marked centre tile is the filter. Select any tile to rotate it 90°.</p><button data-act="test-pipes">Test coolant flow</button>`;}
function coolantConnected(){const opposite=[2,3,0,1],delta=[-3,1,3,-1],seen=new Set();function walk(index,entered,filter){const key=`${index}:${entered}:${filter}`;if(seen.has(key))return false;seen.add(key);const ports=pipePorts(index);if(!ports.includes(entered))return false;const crossed=filter||index===4;for(const port of ports){if(port===entered)continue;if(index===5&&port===1&&crossed)return true;const next=index+delta[port];if(next<0||next>8)continue;if(port===1&&index%3===2||port===3&&index%3===0)continue;if(pipePorts(next).includes(opposite[port])&&walk(next,opposite[port],crossed))return true;}return false;}return walk(3,3,false);}

function applyHeldItem(key){
  if(state.heldItem==='badge'&&key==='locker'&&!state.lockerUnlocked){state.lockerUnlocked=true;state.heldItem=null;status('The UFN badge opened the supply locker.');render();return 'Badge accepted. Locker unlocked.';}
  if(state.heldItem==='cell'&&key==='reactor'&&!state.cellInstalled){state.cellInstalled=true;state.heldItem=null;status('The drone installed the power cell.');render();return 'Power cell installed.';}
  if(state.heldItem==='lens'&&key==='chart'&&!state.chartRevealed){state.chartRevealed=true;state.heldItem=null;record('chart');status('The polarising lens revealed hidden sector digits.');render();return 'Hidden chart markings revealed and logged.';}
  if(state.heldItem==='overrideKey'&&key==='shuttle'&&restored()&&!state.overrideApplied){state.overrideApplied=true;state.heldItem=null;status('Mechanical override key inserted in the shuttle cradle.');render();return 'Override key accepted.';}
  return state.heldItem?'The selected item does not fit this object.':'';
}
function openObject(key){if(!names[key]||state.ended)return;const clue={habLog:'habLog',schematic:'schematic',beacon:'beacon',sweep:'sweep',cipherWheel:'cipherWheel',iffManual:'iffManual',launchProtocol:'launchProtocol'}[key];if(clue)record(clue);const applied=applyHeldItem(key);setPanel(rooms.find(room=>room.objects.includes(key)).deck,names[key],views[key]());if(applied)feedback(applied,applied.startsWith('The selected')?'error':'success');}
const done='<span class="status-chip">SYSTEM ONLINE</span>';
function mechanismFigure(kind,stage,description){return `<div class="mechanism-figure mechanism-${kind} ${stage}" role="img" aria-label="${description}"><div class="mechanism-frame"><span class="mechanism-light"></span><span class="mechanism-slot"></span><span class="mechanism-part part-a"></span><span class="mechanism-part part-b"></span><span class="mechanism-part part-c"></span></div><small>DRONE R-7 / MECHANISM VIEW · ${stage.toUpperCase()}</small></div>`;}
const views={
  grate:()=>state.badge?'<p>The grate is empty. Drone R-7 recovered an access badge from beneath it.</p>':'<p>A loose grate covers a cable chase. The drone camera catches a metallic glint below it.</p><button data-act="take-badge">Lift grate with manipulator</button>',
  locker:()=>!state.lockerUnlocked?`${mechanismFigure('locker','locked','Closed supply locker with amber badge reader')}<p>The locker reader requires a physical UFN badge. Examine the badge in drone cargo, select Use item, then return to this reader.</p>`:!state.cell?`${mechanismFigure('locker','open','Open supply locker containing three recoverable objects')}<p>The badge releases the latch. Inside are a spare power cell, a sealed service tag, and a polarising lens.</p><button data-act="take-locker">Recover locker contents</button>`:`${mechanismFigure('locker','empty','Open and empty supply locker')}<p>The locker is empty. Its recovered contents are in the drone cargo log.</p>`,
  habLog:()=>'<p>A habitation log remains pinned beside the shuttle tunnel.</p><div class="readout">AIR RESTART VALUES\nOxygen: 20 + 1\nTemperature: 22 − 4\nPressure: 98 + 3</div><p>The drone has copied this clue to the evidence log.</p>',
  shuttle:()=>!restored()?`${mechanismFigure('shuttle','locked','Shuttle cradle interlocked and boarding tunnel sealed')}<p>The shuttle remains inaccessible. The crew is waiting in the safe room while drone R-7 restores the station.</p><div class="readout">SHUTTLE INTERLOCK\n${checklist.map(([key,label])=>`${state[key]?'✓':'×'} ${label}`).join('\n')}</div>`:!state.overrideApplied?`${mechanismFigure('shuttle','key-waiting','Restored shuttle cradle awaiting its mechanical override key')}<p>All systems are green, but the physical cradle override is still locked. The defense grid ejected a mechanical key after the attack. Apply it here using the drone gripper.</p>`:!state.shuttleCode?`${mechanismFigure('shuttle','key-inserted','Mechanical key inserted in shuttle cradle')}<p>The override key is inserted. Assemble the four-digit release code from the system seals.</p><form data-form="shuttle"><label for="shuttleCode">Shuttle release code</label><input id="shuttleCode" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required><button type="submit">Verify code</button></form><p class="dim">The launch protocol in the defense gallery gives the seal order.</p>`:state.shuttleStep===0?`${mechanismFigure('shuttle','authorized','Shuttle authorized with clamps still engaged')}<p>The code is accepted. The drone can now release the docking clamps.</p><button data-act="release-clamps">Release clamps</button>`:state.shuttleStep===1?`${mechanismFigure('shuttle','clamps-free','Shuttle docking clamps released')}<p>The clamps are free. Open the boarding tunnel for the stranded crew.</p><button data-act="open-tunnel">Open boarding tunnel</button>`:`${mechanismFigure('shuttle','tunnel-open','Boarding tunnel open for the stranded crew')}<p>The crew has reached the shuttle. Authorize departure.</p><button data-act="depart">Launch shuttle</button>`,
  schematic:()=>'<p>Four damaged cable bundles feed the cold-start breakers.</p><div class="readout">AMBER → C\nBLUE → A\nWHITE → B\nRED → D</div><p>Compare the cable order on the maintenance strip in drone cargo.</p>',
  reactor:()=>state.power?`${mechanismFigure('reactor','online','Power junction with installed cell and active green indicator')}${done}<p>Main power holds steady. Output seal: <strong>GRID 7</strong>.</p>`:!state.cellInstalled?`${mechanismFigure('reactor','empty','Power junction with empty cell socket')}<p>The junction has an empty cell socket. Recover the spare power cell, select Use item in drone cargo, then open this junction.</p>`:!state.strip?`${mechanismFigure('reactor','installed','Power junction with replacement cell installed')}<p>The replacement cell fits, but the breaker order is missing. Examine the sealed service tag from the locker.</p>`:`${mechanismFigure('reactor','installed','Power junction with replacement cell installed')}<p>Use the maintenance strip colour order and the wiring schematic to set the breakers.</p><div class="sequence">${state.sequence.map(x=>`<span>${x}</span>`).join('')||'<span>—</span>'}</div>${['A','B','C','D'].map(x=>`<button class="small-action" data-act="breaker" data-value="${x}">${x}</button>`).join('')}<button class="small-action" data-act="clear-sequence">Clear</button>`,
  coolant:()=>state.coolant?`${done}<p>Coolant is flowing through the filter and back to the reactor jacket.</p>`:!state.power?'<p>The coolant pumps have no power. Restart the main bus first.</p>':renderPipes(),
  life:()=>state.life?`${done}<p>Air circulation is nominal. Output seal: <strong>AIR 2</strong>.</p>`:!state.coolant?'<p>The air plant cannot operate without coolant. Repair the manifold first.</p>':'<p>Balance the three controls to match the safe values in the habitation log. Each control changes more than one reading.</p><div class="readout">OXYGEN = 16 + 2×INTAKE − SCRUB\nTEMPERATURE = 12 + INTAKE + VENT\nPRESSURE = 93 + 2×SCRUB + VENT</div><form data-form="life" class="triple-form"><label>Intake (0–9)<input name="intake" inputmode="numeric" pattern="[0-9]" maxlength="1" required></label><label>Scrub (0–9)<input name="scrub" inputmode="numeric" pattern="[0-9]" maxlength="1" required></label><label>Vent (0–9)<input name="vent" inputmode="numeric" pattern="[0-9]" maxlength="1" required></label><button type="submit">Test air balance</button></form>',
  chart:()=>state.chartRevealed?'<p>The polarising lens reveals the hidden sector digits.</p><figure class="inspection-art sector-art revealed"><img src="assets/items/chart-revealed.png" alt="Scorched four-way sector chart under the drone polarising lens"><span class="sector-mark north">N 2</span><span class="sector-mark east">E 7</span><span class="sector-mark south">S 4</span><span class="sector-mark west">W 9</span><figcaption>DRONE R-7 / POLARISED CAMERA FEED</figcaption></figure><div class="readout">NORTH = 2\nEAST = 7\nSOUTH = 4\nWEST = 9</div><p>The sweep record is in the defense gallery. This chart is now in the evidence log.</p>':'<p>The sector chart is scorched. Its directional numbers are invisible under the standard drone camera. A polarising lens might recover them.</p><figure class="inspection-art sector-art"><img src="assets/items/chart-obscured.png" alt="Scorched sector chart with unreadable directional markings"><figcaption>DRONE R-7 / STANDARD CAMERA FEED</figcaption></figure>',
  sensors:()=>state.sensors?`${done}<p>Long-range sensors are tracking four approaching contacts. Output seal: <strong>SCAN 9</strong>.</p><div class="readout">CONTACTS: UFN-12 / UFN-34 / C-20 / UFN-31</div>`:!state.power?'<p>The sensor dish is unpowered.</p>':'<p>Convert the last clear sweep directions to digits using the sector chart.</p><form data-form="sensors"><label for="sensorCode">Three-digit alignment</label><input id="sensorCode" inputmode="numeric" pattern="[0-9]{3}" maxlength="3" required><button type="submit">Align dish</button></form>',
  beacon:()=>'<p>The brass beacon plate records the old communications channel.</p><div class="readout">PREVIOUS CHANNEL: 279</div><p>The maintenance strip says how to adjust it after a cold boot.</p>',
  comms:()=>state.comms?`${done}<p>Communications are tuned. Output seal: <strong>SIGNAL 4</strong>. A damaged signal cartridge was recovered from the array.</p>`:!state.power||!state.sensors?'<p>The array needs power and sensor alignment before it can find the old relay channel.</p>':'<p>Combine the beacon plate channel with the cold-boot adjustment on the maintenance strip.</p><form data-form="comms"><label for="commsCode">Three-digit channel</label><input id="commsCode" inputmode="numeric" pattern="[0-9]{3}" maxlength="3" required><button type="submit">Retune array</button></form>',
  relay:()=>state.relay?`${done}<p>The packet reached the decoder. Its encrypted payload is in the evidence log.</p>`:!state.comms?'<p>The packet router is inactive until communications are restored.</p>':!state.relayKey?'<p>The router needs a route key. Examine and disassemble the damaged signal cartridge in drone cargo.</p>':`<p>Route the packet through four relay nodes. Combine the maintenance strip colour order with the recovered relay key.</p><div class="sequence">${state.sequence.map(x=>`<span>${x}</span>`).join('')||'<span>—</span>'}</div>${['A','B','C','D','E'].map(x=>`<button class="small-action" data-act="relay-node" data-value="${x}">${x}</button>`).join('')}<button class="small-action" data-act="clear-sequence">Clear</button>`,
  decoder:()=>state.decoded?`${done}<p>The packet reads <strong>GHOSTS</strong>. Its warning says the attackers have copied UFN transponder headers; verify their handshakes against the IFF manual.</p>`:!state.relay?'<p>Route the intercepted packet before decoding it.</p>':'<p>The payload is encrypted. Examine the packet in your evidence log and the cipher wheel in this room.</p><form data-form="decoder"><label for="decodeCode">Decoded six-letter word</label><input id="decodeCode" maxlength="6" autocomplete="off" required><button type="submit">Decode packet</button></form>',
  cipherWheel:()=>'<p>A mechanical cipher wheel is fixed to the decoder console.</p><div class="cipher-wheel" aria-label="Cipher wheel shift: A maps to D, B maps to E, C maps to F"><div class="cipher-ring outer">A <span>B</span> C</div><div class="cipher-arrow">↧</div><div class="cipher-ring inner">D <span>E</span> F</div></div><div class="readout">A → D\nB → E\nC → F</div><p>The intercept was shifted forward three letters. Shift it back to read it.</p>',
  sweep:()=>'<p>A handwritten sweep record survives beside the defense window.</p><div class="readout">LAST CLEAR SWEEP\nWEST → NORTH → EAST</div><p>The sector chart in operations supplies the digits.</p>',
  iffManual:()=>'<p>The defense gallery manual explains how to distinguish copied UFN headers from valid transponders.</p><div class="readout">GENUINE CHECKSUM = (FIRST DIGIT + SECOND DIGIT) MOD 10\nA mismatch indicates a spoofed hostile.\nAuthorization order: hostile suffixes by ASCENDING BEARING.</div>',
  iff:()=>state.iff?`${done}<p>Two spoofed Ghost contacts are isolated. UFN and civilian tracks are protected.</p>`:!state.sensors||!state.decoded?'<p>Contact verification needs sensor tracks and the decoded warning.</p>':`<p>Mark the spoofed contacts. Use the IFF manual to check each three-digit handshake.</p>${contacts.map(c=>`<div class="contact"><span>${c.name}<small> Bearing ${c.bearing}° · Handshake ${c.handshake}</small></span><button type="button" class="small-action ${state.selectedHostiles.includes(c.name)?'selected':''}" data-act="toggle-hostile" data-value="${c.name}">${state.selectedHostiles.includes(c.name)?'Marked':'Mark hostile'}</button></div>`).join('')}<button data-act="verify-iff">Verify selected contacts</button>`,
  defense:()=>state.defense?`${done}<p>The Ghost assault was repelled. The station's departure corridor is secure.</p>`:!state.iff||!state.life?'<p>The defense grid needs verified targets and stable life support before it can arm.</p>':!state.armed?'<p>Enter the hostile contact suffixes in ascending bearing order. The IFF manual gives the rule.</p><form data-form="defense"><label for="defenseCode">Four-digit defense authorization</label><input id="defenseCode" inputmode="numeric" pattern="[0-9]{4}" maxlength="4" required><button type="submit">Arm grid</button></form>':`<p>The grid is armed. Ghost craft are entering range. Take direct control of the defense battery.</p><button data-act="start-battle">Engage Ghost attack</button>`,
  launchProtocol:()=>'<p>Emergency launch instructions are stamped into a metal plate.</p><div class="readout">SHUTTLE RELEASE CODE\nRead the four output seals in this order:\nSIGNAL → AIR → SCAN → GRID</div><p>The drone has copied the protocol to the evidence log.</p>'
};
const contacts=[{name:'UFN-12',bearing:45,handshake:'4-3-7'},{name:'UFN-34',bearing:120,handshake:'6-2-1'},{name:'C-20',bearing:240,handshake:'2-5-7'},{name:'UFN-31',bearing:300,handshake:'3-4-0'}];

function updateAfter(key,message){if(message)status(message);save();render();if(key)openObject(key);}
function act(name,value,index){
  if(state.ended)return;
  if(name==='equip-item'&&itemInfo[value]?.usable&&state.found.includes(value)){
    if(itemUsed(value))return;
    state.heldItem=state.heldItem===value?null:value;status(state.heldItem?`${itemLabel(value)} selected in the drone gripper.`:'Drone gripper cleared.');render();if(panel.open)panel.close();return;
  }
  if(name==='take-badge'&&!state.badge){state.badge=true;record('badge');updateAfter('grate','Drone R-7 recovered a UFN access badge.');return;}
  if(name==='take-locker'&&state.lockerUnlocked&&!state.cell){state.cell=true;state.tag=true;state.lens=true;record('cell');record('tag');record('lens');updateAfter('locker','Drone cargo: power cell, sealed tag, and polarising lens.');return;}
  if(name==='peel-tag'&&state.tag&&!state.strip){state.strip=true;record('strip');status('The service tag concealed a maintenance strip.');render();examineItem('tag');return;}
  if(name==='open-cartridge'&&state.cartridge&&!state.relayKey){state.relayKey=true;record('relayKey');record('packet');status('The cartridge yielded a relay key and encrypted packet.');render();examineItem('cartridge');return;}
  if(name==='clear-sequence'){state.sequence=[];save();openObject(state.room==='engineering'?'reactor':'relay');return;}
  if(name==='breaker'&&state.cellInstalled&&state.strip&&!state.power){const answer=['C','A','B','D'];state.sequence.push(value);if(state.sequence[state.sequence.length-1]!==answer[state.sequence.length-1]){state.sequence=[];save();openObject('reactor');feedback('Cold-start breakers reset. Recheck the colour order and schematic.','error');return;}if(state.sequence.length===answer.length){state.sequence=[];state.power=true;record('powerSeal');updateAfter('reactor','Main power restored. Grid seal 7 recorded.');return;}save();openObject('reactor');return;}
  if(name==='rotate-pipe'&&state.power&&!state.coolant){const tile=Number(index);if(Number.isInteger(tile)&&tile>=0&&tile<9){state.pipes[tile]=(state.pipes[tile]+1)%4;save();openObject('coolant');}return;}
  if(name==='test-pipes'&&state.power&&!state.coolant){if(coolantConnected()){state.coolant=true;updateAfter('coolant','Coolant flow restored through the central filter.');feedback('Coolant flow stable.','success');}else feedback('Flow does not reach OUT through the central filter. Rotate the pipe pieces.','error');return;}
  if(name==='relay-node'&&state.relayKey&&state.comms&&!state.relay){const answer=['E','C','A','D'];state.sequence.push(value);if(state.sequence[state.sequence.length-1]!==answer[state.sequence.length-1]){state.sequence=[];save();openObject('relay');feedback('Packet route rejected. Compare both colour records.','error');return;}if(state.sequence.length===answer.length){state.sequence=[];state.relay=true;updateAfter('relay','The encrypted packet reached the decoder.');return;}save();openObject('relay');return;}
  if(name==='toggle-hostile'&&state.sensors&&state.decoded&&!state.iff){const at=state.selectedHostiles.indexOf(value);if(at>=0)state.selectedHostiles.splice(at,1);else state.selectedHostiles.push(value);save();openObject('iff');return;}
  if(name==='verify-iff'&&state.sensors&&state.decoded&&!state.iff){const selected=[...state.selectedHostiles].sort().join(',');if(selected==='UFN-31,UFN-34'){state.iff=true;record('hostileProfiles');updateAfter('iff','Two spoofed Ghost contacts isolated. Friendly tracks protected.');feedback('IFF verification complete.','success');}else feedback('The selected handshakes do not match the spoofed contacts.','error');return;}
  if(name==='start-battle'&&state.armed&&!state.defense){startBattle();return;}
  if(name==='release-clamps'&&restored()&&state.overrideApplied&&state.shuttleCode&&state.shuttleStep===0){state.shuttleStep=1;updateAfter('shuttle','Drone R-7 released the docking clamps.');return;}
  if(name==='open-tunnel'&&restored()&&state.overrideApplied&&state.shuttleCode&&state.shuttleStep===1){state.shuttleStep=2;updateAfter('shuttle','Boarding tunnel open. The crew can reach the shuttle.');return;}
  if(name==='depart'&&restored()&&state.overrideApplied&&state.shuttleCode&&state.shuttleStep===2){finish(true);return;}
}

function solve(kind,value){
  if(state.ended)return;
  const entered=String(value).trim().toUpperCase();
  if(kind==='life'&&state.coolant&&!state.life){const parts=entered.split(',').map(Number);if(parts.length===3&&parts.every(n=>Number.isInteger(n)&&n>=0&&n<=9)){const [intake,scrub,vent]=parts;const output=[16+2*intake-scrub,12+intake+vent,93+2*scrub+vent];if(output.join(',')==='21,18,101'){state.life=true;record('lifeSeal');updateAfter('life','Life support restored. Air seal 2 recorded.');feedback('Atmosphere stable.','success');return;}feedback(`Readings: oxygen ${output[0]}, temperature ${output[1]}, pressure ${output[2]}. Compare the habitation log.`, 'error');return;}}
  if(kind==='sensors'&&state.power&&state.chartRevealed&&!state.sensors&&entered==='927'){state.sensors=true;record('sensorSeal');updateAfter('sensors','Sensors online. Four contacts detected. Scan seal 9 recorded.');feedback('Sensor alignment accepted.','success');return;}
  if(kind==='comms'&&state.power&&state.sensors&&!state.comms&&entered==='284'){state.comms=true;state.cartridge=true;record('commsSeal');record('cartridge');updateAfter('comms','Communications restored. Damaged cartridge recovered. Signal seal 4 recorded.');feedback('Relay channel locked.','success');return;}
  if(kind==='decoder'&&state.relay&&!state.decoded&&entered==='GHOSTS'){state.decoded=true;record('decodedPacket');updateAfter('decoder','Decoded warning: Ghosts have copied UFN transponder headers.');feedback('Intercept decrypted.','success');return;}
  if(kind==='defense'&&state.iff&&state.life&&!state.armed&&entered==='3431'){state.armed=true;updateAfter('defense','Defense grid armed. Ghost craft entering range.');feedback('Authorization accepted. Prepare to fight.','success');return;}
  if(kind==='shuttle'&&restored()&&state.overrideApplied&&!state.shuttleCode&&entered==='4297'){state.shuttleCode=true;updateAfter('shuttle','Shuttle release code accepted.');feedback('Release authorized.','success');return;}
  feedback('Entry rejected. Recheck the clues in your evidence log.','error');
}

const hintSteps=[
  ['badge',['The drone camera saw something metallic near the shuttle tunnel.','Inspect the loose floor grate in the shuttle bay.']],
  ['lockerUnlocked',['The badge is a usable cargo item.','Examine the badge in drone cargo, select Use item, then open the supply locker.']],
  ['cell',['The open supply locker still has useful cargo.','Recover the power cell and sealed service tag from the locker.']],
  ['cellInstalled',['The power junction has an empty socket.','Examine the power cell in drone cargo, select Use item, then open the junction in engineering.']],
  ['strip',['One cargo item can be taken apart.','Examine the sealed service tag in drone cargo and peel it open.']],
  ['power',['The breaker order is split between two records.','Maintenance colours are amber, blue, white, red. The schematic maps those to C, A, B, D.']],
  ['coolant',['Rotate the pipes to link IN and OUT through the central filter.','Start at middle-left, route through the top and central filter, then down and back up to middle-right.']],
  ['life',['The habitation log gives the safe output readings. The three controls affect more than one reading.','Target 21 / 18 / 101. Set Intake 4, Scrub 3, Vent 2.']],
  ['chartRevealed',['The sector chart markings are invisible in the normal drone feed.','Use the polarising lens from drone cargo on the sector chart in operations.']],
  ['sensors',['Combine the sweep record in defense with the revealed sector chart in operations.','West, North, East converts to 927.']],
  ['comms',['The beacon plate gives the old channel; a cargo clue gives the adjustment.','279 plus 5 is channel 284.']],
  ['relayKey',['The signal cartridge can be taken apart.','Examine the damaged cartridge in drone cargo and disassemble it.']],
  ['relay',['The packet route uses the same four colours as the maintenance strip.','Amber, blue, white, red maps through the relay key to E, C, A, D.']],
  ['decoded',['Examine the intercepted packet and the cipher wheel.','Shift JKRVWV back three letters to read GHOSTS.']],
  ['iff',['The manual says genuine checksums equal the first two digits added together.','UFN-34 and UFN-31 have invalid handshakes. Mark those two.']],
  ['armed',['The defense code uses hostile suffixes in ascending bearing order.','UFN-34 is at 120°, UFN-31 at 300°. Enter 3431.']],
  ['defense',['The armed grid needs a drone operator at the battery.','Start the attack game. Select each red contact and fire; prioritise raiders and bombers.']],
  ['overrideApplied',['The defense grid yielded a physical key for the shuttle cradle.','Examine the shuttle override key, select Use item, then open shuttle access in the bay.']],
  ['shuttleCode',['Return to the shuttle bay. The launch protocol orders four system seals.','Signal 4, Air 2, Scan 9, Grid 7 gives 4297.']]
];
function hint(){const [stage,lines]=hintSteps.find(([key])=>!state[key])||hintSteps.at(-1);if(state.hintStage!==stage){state.hintStage=stage;state.hintLevel=0;}const line=lines[Math.min(state.hintLevel,lines.length-1)];state.hintLevel++;state.hintsUsed++;$('hintText').textContent=line;save();}

function freshBattle(){return {status:'active',wave:0,elapsed:0,spawnIndex:0,enemies:[],shields:6,energy:6,kills:0,selected:null,lastTick:Date.now(),nextShotAt:0,nextId:0,message:'Ghost contacts entering the approach corridor.'};}
function startBattle(){if(!state.armed||state.defense||state.ended)return;if(panel.open)panel.close();state.battle=freshBattle();save();show('battle');renderBattle();}
function retryBattle(){if(state.battle?.status!=='failed'||state.ended)return;state.retries++;state.deadline-=2*60*1000;if(state.deadline<=Date.now()){finish(false);return;}startBattle();}
function returnFromBattle(){if(!state.battle||state.battle.status==='active')return;state.room='defense';show('game');render();}
function battleTick(){const battle=state.battle;if(!battle||battle.status!=='active'||state.ended)return;const now=Date.now();if(document.hidden){battle.lastTick=now;return;}const seconds=Math.min(.35,Math.max(0,(now-battle.lastTick)/1000));battle.lastTick=now;if(seconds>0)advanceBattle(seconds);renderBattle();}
let lastBattleSave=0;
function advanceBattle(seconds){
  const b=state.battle;if(!b||b.status!=='active')return;
  b.elapsed+=seconds;b.energy=Math.min(6,b.energy+seconds*.68);
  const plan=enemyWaves[b.wave];
  while(b.spawnIndex<plan.length&&plan[b.spawnIndex].at<=b.elapsed){const spec=plan[b.spawnIndex++],stats=enemyStats[spec.type];b.enemies.push({id:++b.nextId,lane:spec.lane,type:spec.type,hp:stats.hp,progress:0});b.message=`Ghost ${spec.type} detected in lane ${spec.lane+1}.`;}
  for(const enemy of b.enemies)enemy.progress+=enemyStats[enemy.type].speed*seconds;
  const impacts=b.enemies.filter(enemy=>enemy.progress>=1);
  for(const enemy of impacts){b.shields-=enemyStats[enemy.type].damage;b.message=enemy.type==='decoy'?'A UFN craft crossed safely. Hold fire on blue contacts.':`A ${enemy.type} struck the station. Shields at ${Math.max(0,b.shields)}.`;if(b.selected===enemy.id)b.selected=null;}
  b.enemies=b.enemies.filter(enemy=>enemy.progress<1);
  if(b.shields<=0){b.status='failed';b.message='The defense perimeter failed. Retry costs two mission minutes.';status('Ghost assault breached the station. Defense retry required.');save();return;}
  if(b.spawnIndex===plan.length&&b.enemies.length===0){if(b.wave===enemyWaves.length-1){b.status='won';state.defense=true;state.overrideKey=true;record('overrideKey');b.message='Ghost attack repelled. Mechanical shuttle override key recovered.';status('Ghost assault repelled. Shuttle override key ejected into drone cargo.');save();}else{b.wave++;b.elapsed=0;b.spawnIndex=0;b.selected=null;b.message=`Wave ${b.wave+1} approaching. Recharge the battery.`;save();}}
  if(Date.now()-lastBattleSave>1000){save();lastBattleSave=Date.now();}
}
function selectEnemy(id){const b=state.battle;if(!b||b.status!=='active')return;if(b.enemies.some(enemy=>enemy.id===id)){b.selected=id;renderBattle();}}
function fire(){const b=state.battle;if(!b||b.status!=='active')return;const enemy=b.enemies.find(item=>item.id===b.selected);if(!enemy){b.message='Select a Ghost contact on the radar first.';renderBattle();return;}if(b.energy<1){b.message='Battery recharging. Wait for one energy unit.';renderBattle();return;}if(Date.now()<b.nextShotAt){b.message='Battery cooling. Fire again in a moment.';renderBattle();return;}b.energy-=1;b.nextShotAt=Date.now()+500;enemy.hp--;if(enemy.hp<=0){b.enemies=b.enemies.filter(item=>item.id!==enemy.id);b.selected=null;if(enemy.type==='decoy'){b.shields-=2;b.message='Friendly UFN craft hit! Station shields lose two points.';if(b.shields<=0){b.status='failed';status('Friendly fire and Ghost damage breached the defense perimeter.');}}else{b.kills++;b.message=`Ghost ${enemy.type} destroyed. ${b.kills} contact${b.kills===1?'':'s'} stopped.`;}}else b.message=`Hit confirmed. Ghost ${enemy.type} has ${enemy.hp} armour remaining.`;save();renderBattle();}
function renderBattle(){
  const b=state.battle;if(!b)return;
  $('battleWave').textContent=`${Math.min(b.wave+1,enemyWaves.length)} / ${enemyWaves.length}`;
  $('battleShields').textContent=`${Math.max(0,b.shields)} / 6`;
  $('battleEnergy').textContent=`${Math.floor(b.energy)} / 6`;
  $('battleKills').textContent=String(b.kills);
  const target=b.enemies.find(enemy=>enemy.id===b.selected);
  $('selectedContact').textContent=target?`${target.type==='decoy'?'FRIENDLY':target.type.toUpperCase()} / LANE ${target.lane+1}`:'Select a contact';
  $('battleLog').textContent=b.message;
  $('fireBtn').disabled=b.status!=='active'||!target||b.energy<1;
  const radar=$('battleRadar');
  const signature=b.enemies.map(enemy=>enemy.id).join(',');
  if(radar.dataset.signature!==signature){
    radar.innerHTML=`<div class="radar-grid">${[0,1,2,3,4].map(i=>`<div class="radar-lane"><span>${String(i+1).padStart(2,'0')}</span></div>`).join('')}</div>${b.enemies.map(enemy=>`<button class="radar-enemy ${enemy.type}" type="button" data-enemy="${enemy.id}"><span class="craft-shape" aria-hidden="true"></span><small></small></button>`).join('')}`;
    radar.dataset.signature=signature;
  }
  for(const enemy of b.enemies){const button=radar.querySelector(`[data-enemy="${enemy.id}"]`);if(!button)continue;button.style.left=`${7+enemy.progress*82}%`;button.style.top=`${10+enemy.lane*20}%`;button.classList.toggle('selected',b.selected===enemy.id);button.setAttribute('aria-label',`${enemy.type==='decoy'?'Friendly UFN craft':`Ghost ${enemy.type}`} in lane ${enemy.lane+1}, ${enemy.hp} armour remaining`);button.querySelector('small').textContent=enemy.hp>1?String(enemy.hp):'';}
  const done=b.status!=='active';$('battleResult').classList.toggle('hidden',!done);$('battleRetry').classList.toggle('hidden',b.status!=='failed');$('battleReturn').classList.toggle('hidden',!done);
  $('battleResultTitle').textContent=b.status==='won'?'GHOST ATTACK REPELLED':'STATION SHIELDS DOWN';
  $('battleResultBody').textContent=b.status==='won'?`The battery stopped ${b.kills} contacts. The defense grid ejected a mechanical shuttle override key into drone cargo.`:'The Ghost attack breached the perimeter. You can retry the encounter; two minutes are deducted from the mission clock.';
}

document.addEventListener('click',event=>{const item=event.target.closest('[data-item]');if(item){examineItem(item.dataset.item);return;}const object=event.target.closest('[data-object]');if(object){openObject(object.dataset.object);return;}const action=event.target.closest('[data-act]');if(action){act(action.dataset.act,action.dataset.value,action.dataset.index);return;}const enemy=event.target.closest('[data-enemy]');if(enemy)selectEnemy(Number(enemy.dataset.enemy));});
panel.addEventListener('submit',event=>{const form=event.target.closest('[data-form]');if(!form)return;event.preventDefault();const kind=form.dataset.form;if(kind==='life'){const values=['intake','scrub','vent'].map(name=>form.querySelector(`[name="${name}"]`).value.trim());solve(kind,values.join(','));}else solve(kind,form.querySelector('input').value);});
$('loginForm').addEventListener('submit',event=>{event.preventDefault();start();});
$('restartBtn').addEventListener('click',restart);$('endingRestart').addEventListener('click',restart);$('closePanel').addEventListener('click',()=>panel.close());$('hintBtn').addEventListener('click',hint);
$('prevRoom').addEventListener('click',()=>moveRoom(-1));$('nextRoom').addEventListener('click',()=>moveRoom(1));$('fireBtn').addEventListener('click',fire);$('battleRetry').addEventListener('click',retryBattle);$('battleReturn').addEventListener('click',returnFromBattle);
document.addEventListener('keydown',event=>{if(panel.open||event.altKey||event.ctrlKey||event.metaKey)return;if(state.battle?.status==='active'){if(event.key===' '||event.key.toLowerCase()==='f'){event.preventDefault();fire();}return;}if(event.key==='ArrowLeft')moveRoom(-1);if(event.key==='ArrowRight')moveRoom(1);});
if(state.ended)finish(state.ended==='won');else if(state.started){if(state.battle?.status==='active'){state.battle.lastTick=Date.now();show('battle');renderBattle();}else{show('game');render();}}else show('intro');
setInterval(()=>{tick();battleTick();},180);

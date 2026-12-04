/* The visual terminal uses the recording's playhead as its only clock. */
const DeadboltBriefing=(()=>{
  let animation=0, active=null;
  const id=name=>document.getElementById(name);
  function showText(){
    if(!active?.copy)return;
    active.copy.remove();
    active.copy=null;
    active.original.classList.remove('typing-source');
    id('briefingPostscript').hidden=false;
    id('revealBriefing').hidden=true;
  }
  function reveal(){
    if(animation){cancelAnimationFrame(animation);animation=0;}
    if(!active)return;
    showText();
    active.track.removeEventListener('ended',reveal);
    active.track.removeEventListener('error',reveal);
    for(const bar of active.bars)bar.style.transform='scaleY(.07)';
    id('briefingStatus').textContent='TRANSMISSION RECEIVED';
    active=null;
  }
  function countAt(seconds){
    if(seconds<briefingCues[0][0])return 0;
    for(let i=1;i<briefingCues.length;i++){
      const [end,last]=briefingCues[i];
      if(seconds>end)continue;
      const [start,first]=briefingCues[i-1];
      return Math.floor(first+(last-first)*(seconds-start)/Math.max(.001,end-start));
    }
    return briefingCues.at(-1)[1];
  }
  function frame(){
    if(!active)return;
    const {track,nodes,caret}=active;
    if(track.ended||track.error){reveal();return;}
    const sample=Math.floor(track.currentTime*24);
    if(sample!==active.sample){
      active.sample=sample;
      active.bars.forEach((bar,i)=>{
        const history=briefingEnvelope[Math.max(0,sample-(23-i)*2)]||0;
        bar.style.transform=`scaleY(${Math.max(.07,history/100)})`;
      });
    }
    const count=countAt(track.currentTime);
    if(active.copy&&count!==active.last){
      active.last=count;
      let cursor=null;
      for(const {node,offset,text} of nodes){
        const len=Math.max(0,Math.min(text.length,count-offset));
        node.data=text.slice(0,len);
        if(count>=offset)cursor=node;
      }
      if(cursor)cursor.after(caret);
      else nodes[0].node.before(caret);
    }
    animation=requestAnimationFrame(frame);
  }
  function start(track){
    reveal();
    const signal=id('briefingSignal');
    signal.innerHTML='<i></i>'.repeat(24);
    if(!track||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
    const original=id('briefingMessage');
    const copy=original.cloneNode(true);
    copy.removeAttribute('id');
    copy.setAttribute('aria-hidden','true');
    copy.classList.add('typing-copy');
    const nodes=[];
    let offset=0;
    for(const paragraph of copy.querySelectorAll('p')){
      const walker=document.createTreeWalker(paragraph,NodeFilter.SHOW_TEXT);
      while(walker.nextNode()){
        const node=walker.currentNode;
        nodes.push({node,offset,text:node.data});
        offset+=node.data.length;
        node.data='';
      }
      offset++;
    }
    const caret=document.createElement('span');
    caret.className='terminal-caret';
    caret.textContent='▌';
    nodes[0].node.before(caret);
    original.after(copy);
    original.classList.add('typing-source');
    id('briefingPostscript').hidden=true;
    id('revealBriefing').hidden=false;
    id('briefingStatus').textContent='RECEIVING TRANSMISSION';
    active={track,original,copy,nodes,caret,last:-1,sample:-1,bars:[...signal.children]};
    track.addEventListener('ended',reveal);
    track.addEventListener('error',reveal);
    frame();
  }
  return {start,reveal,showText};
})();

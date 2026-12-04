"use strict";

(function(F){
  let mode=0, audio=null, requested=false, pending=false, retry=false, gapUntil=0;
  const volume=[0,.075,.15];
  const allowed=()=>requested && mode!==0 && F.app?.currentId==="welcome" &&
    !F.Tutorial?.active && !F.getScene()?.components?.["fkc-multiplayer"]?.spectating && !document.hidden;
  function update(time){
    if(!allowed()){if(audio&&!audio.paused)audio.pause();return;}
    if(audio && !audio.paused){audio.volume=volume[mode];return;}
    if(pending||retry||time<gapUntil)return;
    if(!audio){
      audio=new Audio();audio.preload="none";audio.src="./assets/audio/beethoven-pathetique-ii.ogg";
      audio.addEventListener("ended",()=>{gapUntil=performance.now()+18000;});
    }
    audio.volume=volume[mode];
    if(!audio.paused)return;
    pending=true;
    Promise.resolve(audio.play()).then(()=>{if(!allowed())audio.pause();},()=>{retry=true;}).finally(()=>{pending=false;});
  }
  F.RoomMusic={get label(){return ["Aus","Sehr leise","Leise"][mode];},
    cycle(){
      if(!retry||mode===0)mode=(mode+1)%3;
      requested=mode!==0;retry=false;gapUntil=0;update(performance.now());
    },
    stop(){mode=0;requested=false;retry=false;gapUntil=0;audio?.pause();}
  };
  AFRAME.registerComponent("fkc-room-music",{
    tick(time){if(time<(this.next||0))return;this.next=time+250;update(performance.now());},
    remove(){F.RoomMusic.stop();}
  });
})(window.FKCVR);
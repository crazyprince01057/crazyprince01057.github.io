'use strict';

window.AifadianGuildSystem = {
  mount(dialog, trigger, {onOpen, onClose, defaultView = () => 'character'}) {
    const panels = new Map(Array.from(dialog.querySelectorAll('[data-system-panel]'),
      panel => [panel.dataset.systemPanel, panel]));
    const menu = [...dialog.querySelectorAll('[data-system-nav]')];
    const scroller = dialog.querySelector('.gs-scroll');
    const menuSection = {identity: 'character', appearance: 'character', browse: 'community',
      encounter: 'community', card: 'community'};
    let current = 'character';

    function open(view = 'character', {focus = true} = {}) {
      const panel = panels.get(view);
      if (!panel) return;
      const previous = dialog.open ? current : null;
      current = view;
      dialog.dataset.view = view;
      for (const [name, section] of panels) section.hidden = name !== view;
      for (const button of menu) {
        if (button.dataset.systemNav === (menuSection[view] || view)) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      }
      if (!dialog.open) {
        onOpen();
        dialog.showModal();
        trigger.setAttribute('aria-expanded', 'true');
      }
      if (view !== previous) scroller.scrollTop = 0;
      dialog.dispatchEvent(new CustomEvent('guild-system:panel', {detail: {view, previous}}));
      if (focus) panel.querySelector('[tabindex="-1"]')?.focus({preventScroll: true});
    }

    function close() {
      if (dialog.open && dialog.dispatchEvent(new Event('guild-system:beforeclose', {cancelable: true}))) dialog.close();
    }

    trigger.addEventListener('click', () => open(defaultView()));
    dialog.addEventListener('click', event => {
      const control = event.target.closest('[data-system-close],[data-system-go]');
      if (control?.hasAttribute('data-system-close')) close();
      else if (control?.dataset.systemGo) open(control.dataset.systemGo);
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      trigger.setAttribute('aria-expanded', 'false');
      onClose();
    });
    document.addEventListener('keydown', event => {
      if (!document.body.hasAttribute('data-in-town')) return;
      if (event.repeat || event.isComposing || event.ctrlKey || event.altKey || event.metaKey ||
          event.target.closest('input, textarea, select, [contenteditable]')) return;
      if (dialog.open || document.querySelector('dialog[open]')) return;
      const sceneFocused = document.activeElement === document.body || document.activeElement?.matches('.gw-canvas');
      if (event.code === 'KeyI' || (event.code === 'Tab' && !event.shiftKey && sceneFocused)) {
        event.preventDefault();
        open(defaultView());
      } else if (event.code === 'KeyM') {
        event.preventDefault();
        open('map');
      }
    });
    return {
      element: dialog,
      open,
      close,
      view: () => dialog.open ? current : null,
      atTop: () => { scroller.scrollTop = 0; },
    };
  },
};

;
'use strict';

/* Local, first-party browser games. No third-party code, calls, or account requirement. */
window.AIFadianArcade = (() => {
  const games = [
    {id:'2048',title:'2048',tag:'益智',pitch:'滑一下，让相同的数字碰个面。',help:'方向键 / WASD，或在方格上滑动。相同数字合并，目标 2048。',unit:'分',color:'number',keys:'方向键 / 滑动'},
    {id:'snake',title:'贪吃蛇',tag:'街机',pitch:'再吃一口。别撞上自己。',help:'方向键 / WASD 或下方方向按钮。吃一块加 10 分，碰墙或身体结束。',unit:'分',color:'snake',keys:'方向键 / 按钮'},
    {id:'breakout',title:'打砖块',tag:'街机',pitch:'接住每一次反弹，把砖块清空。',help:'鼠标或手指在画面里移动挡板，也可用左右方向键。每块 10 分，共 3 次机会。',unit:'分',color:'brick',keys:'鼠标 / 拖动 / 方向键'},
    {id:'memory',title:'记忆翻牌',tag:'益智',pitch:'翻过的那一张，你还记得吗？',help:'每次翻两张，找到 6 对相同卡片。两张算一步，用更少的步数完成。',unit:'步',color:'memory',keys:'点击 / 触屏'}
  ];
  const create = (tag, text, className) => {
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    if(className)node.className=className;
    return node;
  };
  const read = (key, fallback) => {
    try{return JSON.parse(localStorage.getItem('aifadian:arcade:'+key))??fallback;}catch{return fallback;}
  };
  const write = (key,value) => {
    try{localStorage.setItem('aifadian:arcade:'+key,JSON.stringify(value));}catch{/* Optional on-device history. */}
  };
  const bestFor = game => {
    const n=read('best:'+game.id,null);return Number.isFinite(n)&&n>=0?n:null;
  };
  const directions={ArrowUp:'up',w:'up',W:'up',ArrowDown:'down',s:'down',S:'down',ArrowLeft:'left',a:'left',A:'left',ArrowRight:'right',d:'right',D:'right'};
  const directionsHTML='<div class="arcade-dpad" aria-label="方向控制"><button type="button" data-dir="up" aria-label="向上">↑</button><button type="button" data-dir="left" aria-label="向左">←</button><button type="button" data-dir="down" aria-label="向下">↓</button><button type="button" data-dir="right" aria-label="向右">→</button></div>';

  function artwork(game) {
    const art=create('div',undefined,'arcade-art arcade-art-'+game.color);
    art.setAttribute('aria-hidden','true');
    if(game.id==='2048'){
      const grid=create('div',undefined,'arcade-mini-numbers');
      [2,4,8,16,32,64,128,256,512].forEach(n=>grid.append(create('span',n)));
      art.append(grid,create('span','2048','arcade-art-word'));
    }else if(game.id==='snake'){
      const field=create('div',undefined,'arcade-mini-snake');
      [[1,2],[2,2],[3,2],[4,2],[4,3],[4,4],[5,4],[6,4]].forEach(([x,y])=>{
        const bit=create('i');bit.style.gridColumn=x;bit.style.gridRow=y;field.append(bit);
      });
      const fruit=create('i',undefined,'fruit');fruit.style.gridColumn='7';fruit.style.gridRow='2';field.append(fruit);
      art.append(field,create('span','SNAKE','arcade-art-word'));
    }else if(game.id==='breakout'){
      const field=create('div',undefined,'arcade-mini-bricks');
      for(let n=0;n<18;n++)field.append(create('i'));
      art.append(field,create('span',undefined,'arcade-mini-ball'),create('span',undefined,'arcade-mini-paddle'),create('span','BREAK!','arcade-art-word'));
    }else{
      const field=create('div',undefined,'arcade-mini-cards');
      ['发','?','AI','?','AI','发'].forEach((n,i)=>field.append(create('span',n,i%3===1?'face-down':'')));
      art.append(field,create('span','再想想','arcade-art-word'));
    }
    return art;
  }

  function mount(root) {
    root.innerHTML='<div id="arcade-catalog"><header class="arcade-heading"><div><p class="arcade-kicker">AI 发电 / 小游戏</p><h1 id="arcade-title" tabindex="-1">玩一小会儿。</h1><p class="arcade-lead">不用安装，不用登录。挑一款，开一局。</p></div><div class="arcade-ticket"><strong>随点随玩</strong><span>键盘 + 触屏</span></div></header><div class="arcade-tools"><nav class="arcade-filters" aria-label="游戏分类"><button type="button" data-arcade-filter="all" aria-pressed="true">全部</button><button type="button" data-arcade-filter="益智" aria-pressed="false">益智</button><button type="button" data-arcade-filter="街机" aria-pressed="false">街机</button><button type="button" data-arcade-filter="recent" aria-pressed="false">最近玩过</button></nav><form id="arcade-search" role="search"><label class="sr" for="arcade-query">搜索小游戏</label><input id="arcade-query" type="search" maxlength="50" placeholder="搜一款小游戏"><button type="submit" class="button subtle">搜索</button></form></div><p id="arcade-count" class="arcade-count" role="status" aria-live="polite"></p><div id="arcade-games" class="arcade-grid"></div><p class="arcade-storage-note">最近玩过和最好成绩保存在这台设备、当前浏览器中。</p></div><section id="arcade-player" class="arcade-player" hidden aria-labelledby="arcade-game-title"></section>';
    const catalog=root.querySelector('#arcade-catalog');
    const player=root.querySelector('#arcade-player');
    const list=root.querySelector('#arcade-games');
    const search=root.querySelector('#arcade-query');
    let filter='all',query='',active=null,selected=null,visible=false;
    let recent=read('recent',[]);
    if(!Array.isArray(recent))recent=[];
    recent=recent.filter(id=>games.some(g=>g.id===id)).slice(0,8);

    function renderCatalog(){
      let items=games.filter(g=>filter==='all'||(filter==='recent'?recent.includes(g.id):g.tag===filter));
      if(filter==='recent')items.sort((a,b)=>recent.indexOf(a.id)-recent.indexOf(b.id));
      const term=query.trim().toLowerCase();
      if(term)items=items.filter(g=>(g.title+' '+g.tag+' '+g.pitch+' '+g.id).toLowerCase().includes(term));
      root.querySelector('#arcade-count').textContent=items.length+' 款'+(filter==='recent'?'最近玩过的游戏':term?'匹配的游戏':'小游戏');
      list.replaceChildren();
      items.forEach(game=>{
        const card=create('a',undefined,'arcade-card');
        card.href='#games/'+game.id;
        card.setAttribute('aria-label',game.title+'，开始玩');
        const text=create('div',undefined,'arcade-card-copy');
        const top=create('div',undefined,'arcade-card-top');
        top.append(create('span',game.tag,'arcade-category'),create('span',game.keys,'arcade-key-hint'));
        const title=create('div',undefined,'arcade-card-title');
        title.append(create('h2',game.title),create('span','开始玩 ↗','arcade-play-link'));
        text.append(top,title,create('p',game.pitch,'arcade-card-description'));
        const best=bestFor(game);
        text.append(create('p',best===null?'还没留下成绩，来第一局。':(game.id==='memory'?'最少用步：':'最高分：')+best+' '+game.unit,'arcade-card-best'));
        card.append(artwork(game),text);list.append(card);
      });
      if(!items.length){
        const empty=create('div',undefined,'arcade-empty');
        empty.append(create('h2',filter==='recent'&&!query?'还没开过一局':'没有找到这款游戏'),create('p',filter==='recent'&&!query?'开始游玩后，下次能在这里找到它。':'换个关键词，或回到全部游戏。'));
        const reset=create('button','看看全部游戏','button primary');reset.type='button';
        reset.onclick=()=>{filter='all';query='';search.value='';updateFilters();renderCatalog();search.focus();};
        empty.append(reset);list.append(empty);
      }
    }
    function updateFilters(){
      root.querySelectorAll('[data-arcade-filter]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.arcadeFilter===filter)));
    }
    root.querySelector('.arcade-filters').addEventListener('click',e=>{
      const button=e.target.closest('[data-arcade-filter]');if(!button)return;
      filter=button.dataset.arcadeFilter;updateFilters();renderCatalog();
    });
    root.querySelector('#arcade-search').addEventListener('submit',e=>{e.preventDefault();query=search.value;renderCatalog();});
    search.addEventListener('search',()=>{if(!search.value){query='';renderCatalog();}});

    function dispose(){
      if(active){active.dispose();active=null;}
      selected=null;
      if(document.fullscreenElement===player)document.exitFullscreen().catch(()=>{});
    }
    function gameScreen(game){
      player.innerHTML='<a class="button text arcade-back" href="#games">← 全部小游戏</a><header class="arcade-game-heading"><div><p class="arcade-kicker"></p><h1 id="arcade-game-title" tabindex="-1"></h1></div><div class="arcade-game-actions"><button type="button" class="button subtle" data-arcade-fullscreen>全屏</button><button type="button" class="button subtle" data-arcade-share>复制游戏链接</button></div></header><div class="arcade-game-layout"><div class="arcade-play-panel" tabindex="0" aria-label="游戏操作区"><div class="arcade-scoreboard"><div><span class="arcade-score-label">本局得分</span><strong id="arcade-score">0</strong></div><div><span class="arcade-best-label">本机最高</span><strong id="arcade-best">—</strong></div><p id="arcade-extra"></p></div><div id="arcade-stage" class="arcade-stage"></div><p id="arcade-message" class="arcade-message" role="status" aria-live="polite"></p><div class="arcade-game-buttons"><button type="button" class="button primary" id="arcade-start">开始游戏</button><button type="button" class="button subtle" id="arcade-pause" disabled>暂停</button><button type="button" class="button subtle" id="arcade-restart">重新开始</button><button type="button" class="button subtle" id="arcade-undo" hidden>撤回一步</button></div><div id="arcade-touch"></div></div><aside class="arcade-rules"><h2>怎么玩</h2><p id="arcade-help"></p><dl><dt>操作</dt><dd id="arcade-keys"></dd><dt>成绩</dt><dd>只保存在本机，不是全站排行</dd></dl><a href="#games" class="button subtle">换一款玩 ↗</a></aside></div><p id="arcade-share-status" class="arcade-storage-note" role="status"></p>';
      player.querySelector('.arcade-kicker').textContent='小游戏 / '+game.tag;
      player.querySelector('h1').textContent=game.title;
      player.querySelector('#arcade-help').textContent=game.help;
      player.querySelector('#arcade-keys').textContent=game.keys;
      if(game.id==='memory'){
        player.querySelector('.arcade-score-label').textContent='翻牌步数';
        player.querySelector('.arcade-best-label').textContent='本机最少用步';
      }
      const full=player.querySelector('[data-arcade-fullscreen]');
      full.hidden=typeof player.requestFullscreen!=='function';
      full.onclick=async()=>{
        try{
          if(document.fullscreenElement===player)await document.exitFullscreen();
          else await player.requestFullscreen();
        }catch{player.querySelector('#arcade-share-status').textContent='当前浏览器暂不支持全屏，可以直接在页面内玩。';}
      };
      const share=player.querySelector('[data-arcade-share]');
      share.textContent='分享游戏';
      share.classList.add('site-share-trigger');
      share.dataset.share='';
      share.dataset.shareTitle=game.title+'｜AI 发电小游戏';
      share.dataset.shareHash='#games/'+game.id;
      share.dataset.shareStatus='arcade-share-status';
      const signal=new AbortController(), timers=new Set();
      let raf=0,interval=0,played=false,score=0,phase='ready';
      const $=selector=>player.querySelector(selector);
      const on=(target,event,fn,options={})=>target.addEventListener(event,fn,{...options,signal:signal.signal});
      const later=(fn,ms)=>{const id=setTimeout(()=>{timers.delete(id);fn();},ms);timers.add(id);return id;};
      function markPlayed(){
        if(played)return;played=true;
        recent=[game.id,...recent.filter(id=>id!==game.id)].slice(0,8);write('recent',recent);
      }
      function setScore(value,completed=false){
        score=value;$('#arcade-score').textContent=String(value);
        const previous=bestFor(game);
        const better=game.id==='memory'?completed&&(previous===null||value<previous):value>0&&(previous===null||value>previous);
        if(better)write('best:'+game.id,value);
        const best=bestFor(game);$('#arcade-best').textContent=best===null?'—':String(best);
      }
      const status=(value,message)=>{phase=value;player.dataset.phase=value;$('#arcade-message').textContent=message;};
      const model={$,on,later,markPlayed,setScore,status,game,stage:$('#arcade-stage'),panel:$('.arcade-play-panel'),
        phase:()=>phase,score:()=>score,start:$('#arcade-start'),pause:$('#arcade-pause'),restart:$('#arcade-restart'),touch:$('#arcade-touch'),
        loop:fn=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(fn);},
        clearLoop:()=>{cancelAnimationFrame(raf);raf=0;},
        tick:(fn,ms)=>{clearInterval(interval);interval=setInterval(fn,ms);},
        clearTick:()=>{clearInterval(interval);interval=0;},
      };
      setScore(0);
      const runtime=({ '2048':mergeGame,snake:snakeGame,breakout:brickGame,memory:memoryGame })[game.id](model);
      on(document,'visibilitychange',()=>{if(document.hidden)runtime.pause?.();});
      on(window,'blur',()=>runtime.pause?.());
      // The player's own canvas is in the guild dialog. Moving focus to a
      // canvas or direction pad must not pause the round it just started.
      on(document,'focusin',e=>{if(!player.contains(e.target)&&e.target.closest('dialog'))runtime.pause?.();});
      on(document,'aifadian:share-start',()=>runtime.pause?.());
      return {
        dispose(){
          runtime.dispose?.();signal.abort();timers.forEach(clearTimeout);timers.clear();
          clearInterval(interval);cancelAnimationFrame(raf);
        }
      };
    }
    renderCatalog();
    return {
      open(id, {focus=false}={}){
        visible=true;
        if(id===selected&&active){root.hidden=false;return;}
        dispose();root.hidden=false;
        const game=games.find(g=>g.id===id);
        catalog.hidden=Boolean(id);player.hidden=!id;
        if(!id){renderCatalog();if(focus)root.querySelector('#arcade-title').focus({preventScroll:true});return;}
        if(!game){
          player.replaceChildren(create('h1','这款游戏还不在游戏栏里。'),create('p','回到目录，换一款已经能玩的。'));
          const back=create('a','返回小游戏','button primary');back.href='#games';player.append(back);return;
        }
        selected=id;active=gameScreen(game);
        const gamePanel=player.querySelector('.arcade-play-panel');
        gamePanel.setAttribute('aria-labelledby','arcade-game-title');
        gamePanel.setAttribute('aria-describedby','arcade-keys');
        const target=gamePanel.querySelector('canvas,[data-card]')||gamePanel;
        if(focus||player.closest('dialog[open]'))target.focus({preventScroll:true});
      },
      close(){if(!visible)return;visible=false;dispose();root.hidden=true;},
    };
  }

  function swipe(m,callback){
    let first=null;
    m.on(m.stage,'pointerdown',e=>{first=[e.clientX,e.clientY,e.pointerId];m.stage.setPointerCapture?.(e.pointerId);});
    m.on(m.stage,'pointerup',e=>{
      if(!first||first[2]!==e.pointerId)return;
      const dx=e.clientX-first[0],dy=e.clientY-first[1];first=null;
      if(Math.max(Math.abs(dx),Math.abs(dy))<20)return;
      callback(Math.abs(dx)>Math.abs(dy)?dx>0?'right':'left':dy>0?'down':'up');
    });
    m.on(m.stage,'pointercancel',()=>{first=null;});
  }
  function keys(m,callback){
    m.on(m.panel,'keydown',e=>{
      if(e.target.matches('input,textarea,select')||e.ctrlKey||e.altKey||e.metaKey)return;
      const direction=directions[e.key];if(!direction)return;
      e.preventDefault();callback(direction);
    });
  }
  function dpad(m,callback){
    m.touch.innerHTML=directionsHTML;
    m.on(m.touch,'click',e=>{const b=e.target.closest('[data-dir]');if(b)callback(b.dataset.dir);});
  }
  function shuffle(items){
    for(let i=items.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[items[i],items[j]]=[items[j],items[i]];}
    return items;
  }

  function mergeGame(m){
    const grid=create('div',undefined,'arcade-2048');
    grid.setAttribute('aria-label','2048 数字棋盘');m.stage.append(grid);m.stage.classList.add('arcade-swipe');
    m.start.hidden=true;m.pause.hidden=true;
    const undo=m.$('#arcade-undo');undo.hidden=false;
    let board=[],previous=null,won=false;
    function spawn(){
      const empty=board.map((n,i)=>n?null:i).filter(i=>i!==null);
      if(empty.length)board[empty[Math.floor(Math.random()*empty.length)]]=Math.random()<.9?2:4;
    }
    function draw(){
      grid.replaceChildren();
      board.forEach((value,i)=>{
        const tile=create('div',value||'', 'arcade-tile');tile.dataset.value=String(value);
        tile.setAttribute('aria-label','第'+(Math.floor(i/4)+1)+'行第'+(i%4+1)+'列：'+(value||'空'));
        grid.append(tile);
      });
      undo.disabled=!previous;
      m.$('#arcade-extra').textContent='目标 2048';
    }
    function hasMove(){
      return board.some((v,i)=>!v||(i%4<3&&v===board[i+1])||(i<12&&v===board[i+4]));
    }
    function move(direction){
      if(m.phase()==='over')return;
      const before=[...board],old=m.score();let gained=0;
      for(let lane=0;lane<4;lane++){
        const indices=Array.from({length:4},(_,i)=>direction==='left'?lane*4+i:direction==='right'?lane*4+3-i:direction==='up'?i*4+lane:(3-i)*4+lane);
        const values=indices.map(i=>board[i]).filter(Boolean),result=[];
        for(let i=0;i<values.length;i++){
          if(values[i]===values[i+1]){const n=values[i]*2;result.push(n);gained+=n;i++;}
          else result.push(values[i]);
        }
        while(result.length<4)result.push(0);
        indices.forEach((position,i)=>{board[position]=result[i];});
      }
      if(board.every((v,i)=>v===before[i]))return;
      previous={board:before,score:old,won};m.markPlayed();spawn();m.setScore(old+gained);
      const win=!won&&board.some(v=>v>=2048);if(win)won=true;
      if(!hasMove())m.status('over','没有可移动的位置了。本局 '+m.score()+' 分，再开一局？');
      else m.status('playing',win?'合成 2048！可以继续挑战更大的数字。':gained?'合并成功，+'+gained+' 分。':'继续，看看下一步。');
      draw();
    }
    function reset(){board=Array(16).fill(0);previous=null;won=false;spawn();spawn();m.setScore(0);m.status('ready','方向键或滑动棋盘，开始合并。');draw();}
    m.on(undo,'click',()=>{if(!previous)return;board=previous.board;m.setScore(previous.score);won=previous.won;previous=null;m.status('playing','已撤回上一步。');draw();});
    keys(m,move);dpad(m,move);swipe(m,move);m.on(m.restart,'click',reset);reset();
    return {};
  }

  function canvas(m,width,height,label){
    const c=create('canvas');c.width=width;c.height=height;c.tabIndex=0;c.setAttribute('aria-label',label);
    c.textContent='可以使用下方按钮和键盘控制游戏。';m.stage.append(c);
    return {element:c,ctx:c.getContext('2d'),w:width,h:height};
  }
  function banner(c,title,subtitle){
    const x=c.w/2,y=c.h/2,ctx=c.ctx;
    ctx.fillStyle='rgba(23,23,20,.87)';ctx.fillRect(30,y-55,c.w-60,110);
    ctx.textAlign='center';ctx.fillStyle='#fcf6e8';ctx.font='bold 25px "Microsoft YaHei",sans-serif';ctx.fillText(title,x,y-4);
    ctx.font='14px "Microsoft YaHei",sans-serif';ctx.fillStyle='#f8c848';ctx.fillText(subtitle,x,y+28);
  }
  function snakeGame(m){
    const c=canvas(m,440,440,'贪吃蛇棋盘，方向键控制，空格开始或暂停');
    const N=20,cell=c.w/N;
    let body,food,direction,queued,turnPending=false;
    const vectors={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]};
    const opposite={up:'down',down:'up',left:'right',right:'left'};
    function nextFood(){
      const free=[];
      for(let y=0;y<N;y++)for(let x=0;x<N;x++)if(!body.some(s=>s[0]===x&&s[1]===y))free.push([x,y]);
      food=free[Math.floor(Math.random()*free.length)];
    }
    function draw(){
      const g=c.ctx;g.fillStyle='#f0ecd8';g.fillRect(0,0,c.w,c.h);
      g.strokeStyle='#dfd7bf';g.lineWidth=1;
      for(let n=1;n<N;n++){g.beginPath();g.moveTo(n*cell,0);g.lineTo(n*cell,c.h);g.moveTo(0,n*cell);g.lineTo(c.w,n*cell);g.stroke();}
      if(food){g.fillStyle='#b13a22';g.fillRect(food[0]*cell+4,food[1]*cell+4,cell-8,cell-8);}
      body.forEach(([x,y],i)=>{g.fillStyle=i===0?'#183cae':'#171714';g.fillRect(x*cell+1,y*cell+1,cell-2,cell-2);});
      const [hx,hy]=body[0];g.fillStyle='#fcf6e8';g.fillRect(hx*cell+6,hy*cell+5,4,4);g.fillRect(hx*cell+13,hy*cell+5,4,4);
      if(m.phase()==='ready')banner(c,'开一局贪吃蛇','点「开始游戏」，或按空格');
      if(m.phase()==='paused')banner(c,'暂停一下','点「继续」回到这一局');
      if(m.phase()==='over')banner(c,'这一局结束了',m.score()+' 分 · 再来一局？');
    }
    function pause(){
      if(m.phase()!=='playing')return;
      m.clearTick();m.status('paused','已暂停，继续时保留本局。');m.pause.textContent='继续';draw();
    }
    function start(){
      if(m.phase()==='over')reset();
      if(m.phase()==='playing')return;
      m.markPlayed();m.status('playing','红色是食物，蓝色是蛇头。');
      m.start.hidden=true;m.pause.disabled=false;m.pause.textContent='暂停';
      m.tick(tick,150);c.element.focus({preventScroll:true});draw();
    }
    function tick(){
      direction=queued;turnPending=false;
      const [dx,dy]=vectors[direction],head=[body[0][0]+dx,body[0][1]+dy];
      const eat=food&&head[0]===food[0]&&head[1]===food[1];
      const occupied=eat?body:body.slice(0,-1);
      if(head.some(v=>v<0||v>=N)||occupied.some(s=>s[0]===head[0]&&s[1]===head[1])){
        m.clearTick();m.status('over','碰到了。本局 '+m.score()+' 分。');m.pause.disabled=true;m.start.hidden=false;m.start.textContent='再玩一局';draw();return;
      }
      body.unshift(head);
      if(eat){m.setScore(m.score()+10);if(body.length===N*N){m.clearTick();m.status('over','填满棋盘了！');m.pause.disabled=true;}else nextFood();}
      else body.pop();
      draw();
    }
    function turn(dir){
      if(m.phase()!=='playing'||turnPending||dir===opposite[direction])return;
      queued=dir;turnPending=true;
    }
    function reset(){m.clearTick();body=[[8,10],[7,10],[6,10]];food=[11,10];direction=queued='right';turnPending=false;m.setScore(0);m.status('ready','吃食物、长身体；碰墙或碰到自己就结束。');m.start.hidden=false;m.start.textContent='开始游戏';m.pause.disabled=true;m.pause.textContent='暂停';m.$('#arcade-extra').textContent='每块 +10';draw();}
    keys(m,turn);dpad(m,turn);swipe(m,turn);
    m.on(m.panel,'keydown',e=>{if(e.code==='Space'&&e.target===c.element){e.preventDefault();m.phase()==='playing'?pause():start();}});
    m.on(m.start,'click',start);m.on(m.pause,'click',()=>m.phase()==='paused'?start():pause());m.on(m.restart,'click',reset);reset();
    return {pause};
  }

  function brickGame(m){
    const c=canvas(m,640,480,'打砖块画面，鼠标或左右方向键移动挡板，空格发球或暂停');
    m.stage.classList.add('arcade-drag');
    let bricks,ball,paddle,lives,last=0,held={left:false,right:false};
    function draw(){
      const g=c.ctx;g.fillStyle='#171d20';g.fillRect(0,0,c.w,c.h);
      g.strokeStyle='#303b43';g.lineWidth=1;
      for(let y=90;y<430;y+=40){g.beginPath();g.moveTo(24,y);g.lineTo(c.w-24,y);g.stroke();}
      bricks.forEach(b=>{if(!b.active)return;g.fillStyle=['#f8c848','#ed7e50','#8ca6ee','#d6d8c0'][b.row];g.fillRect(b.x,b.y,b.w,b.h);g.fillStyle='rgba(23,23,20,.24)';g.fillRect(b.x+3,b.y+b.h-5,b.w-6,3);});
      g.fillStyle='#fcf6e8';g.fillRect(paddle-48,438,96,11);g.fillStyle='#f8c848';g.fillRect(paddle-16,438,32,11);
      g.beginPath();g.arc(ball.x,ball.y,8,0,Math.PI*2);g.fillStyle='#f8c848';g.fill();
      if(m.phase()==='ready')banner(c,lives===3?'打砖块':'准备下一球','点「发球」或按空格');
      if(m.phase()==='paused')banner(c,'暂停一下','点「继续」回到这一球');
      if(m.phase()==='over')banner(c,bricks.every(b=>!b.active)?'全部击破！':'再来一次？',m.score()+' 分');
    }
    function pause(){
      if(m.phase()!=='playing')return;
      held={left:false,right:false};m.clearLoop();m.status('paused','已暂停。');m.pause.textContent='继续';draw();
    }
    function start(){
      if(m.phase()==='over')reset();
      if(m.phase()==='playing')return;
      m.markPlayed();m.status('playing','左右移动挡板，接住小球。');
      m.start.hidden=true;m.pause.disabled=false;m.pause.textContent='暂停';last=performance.now();
      c.element.focus({preventScroll:true});m.loop(frame);
    }
    function resetBall(){ball={x:320,y:414,vx:170,vy:-280};paddle=320;}
    function frame(now){
      if(m.phase()!=='playing')return;
      const dt=Math.min((now-last)/1000,.033);last=now;
      paddle=Math.max(52,Math.min(c.w-52,paddle+((held.right?1:0)-(held.left?1:0))*530*dt));
      const prevY=ball.y;ball.x+=ball.vx*dt;ball.y+=ball.vy*dt;
      if(ball.x<10||ball.x>c.w-10){ball.x=Math.max(10,Math.min(c.w-10,ball.x));ball.vx*=-1;}
      if(ball.y<10){ball.y=10;ball.vy=Math.abs(ball.vy);}
      if(ball.vy>0&&prevY+8<=438&&ball.y+8>=438&&Math.abs(ball.x-paddle)<=55){
        ball.y=430;const offset=(ball.x-paddle)/48;
        ball.vx=offset*280;ball.vy=-Math.sqrt(Math.max(43000,105000-ball.vx*ball.vx));
      }
      for(const b of bricks){
        if(!b.active||ball.x+8<b.x||ball.x-8>b.x+b.w||ball.y+8<b.y||ball.y-8>b.y+b.h)continue;
        b.active=false;m.setScore(m.score()+10);
        if(prevY+8<=b.y||prevY-8>=b.y+b.h)ball.vy*=-1;else ball.vx*=-1;
        break;
      }
      m.$('#arcade-extra').textContent='剩余 '+lives+' 次 · '+bricks.filter(b=>b.active).length+' 块';
      if(bricks.every(b=>!b.active)){m.status('over','清空了！'+m.score()+' 分。');m.pause.disabled=true;m.start.hidden=false;m.start.textContent='再开一局';draw();return;}
      if(ball.y>c.h+10){
        lives--;m.pause.disabled=true;m.start.hidden=false;
        if(!lives){m.status('over','机会用完了。本局 '+m.score()+' 分。');m.start.textContent='再开一局';}
        else{resetBall();m.status('ready','还剩 '+lives+' 次机会。');m.start.textContent='发球';}
        m.$('#arcade-extra').textContent='剩余 '+lives+' 次';draw();return;
      }
      draw();m.loop(frame);
    }
    function reset(){
      m.clearLoop();bricks=[];
      for(let row=0;row<4;row++)for(let col=0;col<7;col++)bricks.push({x:35+col*82,y:45+row*32,w:76,h:23,row,active:true});
      lives=3;held={left:false,right:false};resetBall();m.setScore(0);m.status('ready','移动挡板接球，清空 28 块砖。');m.start.hidden=false;m.start.textContent='发球';m.pause.disabled=true;m.pause.textContent='暂停';m.$('#arcade-extra').textContent='3 次机会 · 28 块';draw();
    }
    const point=e=>{const r=c.element.getBoundingClientRect();paddle=Math.max(52,Math.min(c.w-52,(e.clientX-r.left)/r.width*c.w));if(m.phase()!=='playing')draw();};
    m.on(c.element,'pointermove',point);
    m.on(c.element,'pointerdown',e=>{c.element.setPointerCapture?.(e.pointerId);point(e);c.element.focus({preventScroll:true});});
    m.on(m.panel,'keydown',e=>{
      if(e.target.matches('input,textarea,select'))return;
      const d=directions[e.key];if(d==='left'||d==='right'){e.preventDefault();held[d]=true;}
      if(e.code==='Space'&&e.target===c.element){e.preventDefault();m.phase()==='playing'?pause():start();}
    });
    m.on(m.panel,'keyup',e=>{const d=directions[e.key];if(d==='left'||d==='right'){e.preventDefault();held[d]=false;}});
    m.on(c.element,'blur',()=>{held={left:false,right:false};});
    m.touch.innerHTML='<p class="arcade-control-note">在画面里左右拖动挡板，或使用键盘 ← →。</p>';
    m.on(m.start,'click',start);m.on(m.pause,'click',()=>m.phase()==='paused'?start():pause());m.on(m.restart,'click',reset);reset();
    return {pause};
  }

  function memoryGame(m){
    const grid=create('div',undefined,'arcade-memory');grid.setAttribute('aria-label','记忆翻牌棋盘');m.stage.append(grid);
    grid.tabIndex=-1;
    m.start.hidden=true;m.pause.hidden=true;
    const symbols=['发','电','AI','3D','<>','玩'];
    let deck=[],flipped=[],found=new Set(),moves=0,lock=false,round=0;
    function draw(){
      const previousFocus=document.activeElement;
      const containedFocus=grid.contains(previousFocus);
      const previousIndex=Number(previousFocus?.dataset?.card??-1);
      grid.replaceChildren();
      deck.forEach((value,i)=>{
        const show=found.has(i)||flipped.includes(i);
        const card=create('button',show?value:'?', 'arcade-memory-card'+(show?' is-face-up':'')+(found.has(i)?' is-matched':''));
        card.type='button';card.dataset.card=String(i);
        card.setAttribute('aria-label','第'+(i+1)+'张：'+(found.has(i)?value+'，已配对':show?value:'未翻开'));
        card.setAttribute('aria-pressed',String(show));card.disabled=show||lock;
        grid.append(card);
      });
      if(containedFocus){
        const available=[...grid.querySelectorAll('button:not(:disabled)')];
        const next=available.find(b=>Number(b.dataset.card)>previousIndex)||available[0]||grid;
        next.focus({preventScroll:true});
      }
      m.$('#arcade-extra').textContent='已配对 '+found.size/2+' / 6';
    }
    function flip(i){
      if(lock||found.has(i)||flipped.includes(i)||!Number.isInteger(i)||i<0||i>11)return;
      m.markPlayed();flipped.push(i);
      if(flipped.length===2){
        moves++;m.setScore(moves);
        const [a,b]=flipped;
        if(deck[a]===deck[b]){
          found.add(a);found.add(b);flipped=[];
          if(found.size===12){m.setScore(moves,true);m.status('over','全部找到！用了 '+moves+' 步。');}
          else m.status('playing','找到一对，继续。');
        }else{
          lock=true;m.status('playing','记住它们的位置。');const thisRound=round;
          m.later(()=>{if(thisRound!==round)return;lock=false;flipped=[];draw();m.status('playing','换两张，再试一次。');},850);
        }
      }else m.status('playing','再翻一张，找它的另一半。');
      draw();
    }
    function reset(){round++;deck=shuffle([...symbols,...symbols]);flipped=[];found=new Set();moves=0;lock=false;m.setScore(0);m.status('ready','翻开任意一张，开始配对。');draw();}
    m.on(grid,'click',e=>{const b=e.target.closest('[data-card]');if(b)flip(Number(b.dataset.card));});
    m.on(m.restart,'click',reset);reset();return {};
  }
  return {mount};
})();

;
// Standalone public adventure. No network account, upload endpoint or backend session.
(() => {
  'use strict';
  const $ = s => document.querySelector(s);
  const storageKey = 'greystone:guest:v1';
  const roles = {
    paladin: '帕拉丁 · 生命 150，稳稳走在队伍前面。',
    scout: '巡林斥候 · 体力 120，四人中跑得最快。',
    mage: '星灯法师 · 魔力 130，熟读星灯馆的古卷。',
    smith: '铸火工匠 · 力量 18，常在工坊炉边忙碌。'
  };
  const route = /^#town\/(hall|inn(?:\/loft)?|market|bridge|bakery|herbs|clock|chapel(?:\/street)?|forge(?:\/street)?|registry(?:\/street)?|trials(?:\/street)?|notice(?:\/close)?|plaza|gate|library(?:\/(?:door|street|loft))?|film|case|desk)$/;
  const game = /^#games(?:\/(2048|snake|breakout|memory))?$/;
  const opening = $('#film'),entry=$('#entry'),book=$('#book'),enroll=$('#enroll');
  const host=$('#town-map'),name=$('#name'),systemDialog=$('#guild-system'),games=$('#games');
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  const films=[
    {id:'walk', title:'灰石镇漫游', author:'AI 发电', video_description:'第一人称实机录像 · 无声'},
    {id:'arrival', title:'归城', author:'AI 发电', video_description:'冒险者公会开场动画 · 无声'}
  ];
  async function shelf(path) {
    switch(path) {
      case '/api/hall/films': return {items:films};
      case '/api/collection': case '/api/hall/models': case '/api/hall/books': return {items:[]};
      default: throw Error('试玩版没有这项服务。');
    }
  }
  let world,system,arcade,profile=readSave(),introTimer,started=false,loaded=false,bootError=false;
  function readSave() {
    try {
      const p=JSON.parse(localStorage.getItem(storageKey));
      if(p && /^[a-f0-9-]{32,36}$/.test(p.id) && typeof p.name==='string' && p.name.trim() && p.name.length<=16 &&
          Object.hasOwn(roles,p.avatar))return {name:p.name,avatar:p.avatar,id:p.id};
    } catch {}
    return null;
  }
  function address(hash) {
    const url=new URL(location.pathname,location.origin);
    if(route.test(hash)||game.test(hash))url.hash=hash;
    return url.href;
  }
  async function share(hash,target) {
    const href=address(hash);
    document.dispatchEvent(new Event('aifadian:share-start'));
    target.replaceChildren();
    try {
      await navigator.clipboard.writeText(href);
      target.textContent='已复制链接。对方会用自己的角色进入。';
    } catch {
      const field=document.createElement('input');
      field.setAttribute('aria-label','选中并复制冒险链接');
      field.readOnly=true;field.value=href;field.className='gw-route-copy';
      target.append('请手动复制链接',field);field.select();
    }
  }
  function showGames(id) {
    world.pause();
    system.close();
    arcade ||= window.AIFadianArcade.mount($('#arcade'));
    if(!games.open)games.showModal();
    arcade.open(id||'',{focus:true});games.scrollTop=0;
  }
  function enter(place) {
    if(game.test('#'+place)){showGames(place.split('/')[1]);return;}
    if(place==='quest'||place==='card'){
      system.open('character');
      $('[data-gw-tab="'+(place==='quest'?'route':'journal')+'"]').click();return;
    }
    if(place==='open'||place==='work'){
      system.close();
      const stop=place==='open'?'library':'case';
      if(world.tour(stop))history.replaceState(null,'','#town/'+stop);
      return;
    }
    system.open('community');
  }
  function navigate() {
    if(!loaded)return;
    const hash=location.hash;
    if(hash==='#opening'){location.reload();return;}
    const target=route.exec(hash),tab=game.exec(hash);
    if(tab){showGames(tab[1]);return;}
    if(games.open)games.close();
    if(target){system.close();world.tour(target[1]);}
    world.focus();
  }
  function wireControls(){
    system=window.AifadianGuildSystem.mount(systemDialog,$('#guild-system-open'),{
      onOpen:()=>world?.pause(),onClose:()=>world?.focus()
    });
    if(location.protocol==='https:'&&matchMedia('(pointer: coarse)').matches){
      const more=document.createElement('p');
      more.className='gs-muted gw-home-note';
      more.textContent='想把灰石镇放到手机桌面，可在浏览器菜单里找「添加到主屏幕」。进镇时仍需联网。';
      $('[data-system-panel="controls"]').append(more);
    }
    $('#arrival-replay').onclick=()=>{location.hash='opening'};
    $('[data-launch="games"]').onclick=()=>showGames();
    $('[data-copy-town]').onclick=()=>share(location.hash,$('[data-copied]'));
    systemDialog.addEventListener('click',event=>{
      if(event.target.closest('[data-system-panel="community"] [data-tour]'))system.close();
    });
    games.addEventListener('close',()=>{
      arcade?.close();
      if(game.test(location.hash))history.replaceState(null,'','#town/trials');
      world.focus();
    });
    $('[data-back]').onclick=()=>games.close();
    games.addEventListener('click',event=>{
      const a=event.target.closest('a[href^="#games"]');
      if(a){event.preventDefault();showGames(a.hash.split('/')[1]);return;}
      const send=event.target.closest('[data-arcade-share]');
      if(send)share(send.dataset.shareHash,$('#arcade-share-status'));
    });
    window.addEventListener('hashchange',navigate);
  }
  // Start downloading the walkable scene while the player watches the short
  // film or enters a name. Loading never creates a character or starts input.
  if(location.protocol==='https:'||location.protocol==='http:'){
    const preload=document.createElement('link');
    preload.rel='modulepreload';preload.href='./engine.js';
    document.head.append(preload);
  }
  function failure() {
    if(bootError||loaded)return;
    bootError=true;
    $('#stage-title').textContent='三维街道没有载入';
    $('#loading-note').textContent='请检查网络和浏览器的硬件加速，再重试。也可先看全景。';
    $('#bar').hidden=true;$('#retry').hidden=false;
    $('#retry').onclick=()=>location.reload();$('#retry').focus();
    $('#main').hidden=true;
    delete document.body.dataset.inTown;
  }
  async function boot() {
    if(started)return;
    started=true;enroll.hidden=true;$('#progress').hidden=false;
    const waiting=setTimeout(()=>{
      $('#loading-note').textContent='街道还在加载。可以留在这里等，也可以先看全景。';
    },16000);
    const slow=setTimeout(()=>{
      $('#loading-note').textContent='连接较慢，仍在等待街道。也可以重试或改看全景。';
      $('#retry').hidden=false;$('#retry').onclick=()=>location.reload();
    },82000);
    function clearWatch(){clearTimeout(waiting);clearTimeout(slow)}
    try {
      const {mountWorld}=await import('./engine.js');
      if(bootError)return;
      clearTimeout(waiting);
      $('#loading-note').textContent='正在点亮公会的窗灯';
      $('#main').hidden=false;$('#main').inert=true;
      wireControls();
      world=mountWorld(host,{enter,system,api:shelf,account:()=>({id:profile.id}),onReady() {
        if(bootError)return;
        clearWatch();
        world.setCharacter(profile);
        loaded=true;
        document.body.dataset.inTown='true';
        $('#main').inert=false;entry.hidden=true;entry.remove();
        navigate();
      }});
    } catch(e){clearWatch();console.warn('灰石镇载入失败',e);failure();}
  }
  function endOpening() {
    if(started || !entry.isConnected || $('#arrival').hidden)return;
    clearTimeout(introTimer);$('#arrival').hidden=true;
    opening.onplaying=opening.onended=opening.onerror=opening.onclick=null;
    opening.pause();opening.removeAttribute('src');opening.load();
    if(location.hash==='#opening')history.replaceState(null,'','#town');
    if(profile)boot();else enroll.hidden=false;
  }
  function intro() {
    enroll.hidden=true;$('#arrival').hidden=false;
    clearTimeout(introTimer);
    introTimer=setTimeout(endOpening,7200);
    opening.onplaying=()=>{clearTimeout(introTimer);introTimer=setTimeout(endOpening,42000)};
    opening.onended=opening.onerror=opening.onclick=endOpening;
    opening.muted=true;opening.src='arrival.mp4';
    opening.play().catch(endOpening);
  }
  name.addEventListener('input',()=>name.setCustomValidity(''));
  name.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&!e.isComposing&&!book.elements.role.value&&name.value.trim()){
      e.preventDefault();name.blur();book.querySelector('input[type=radio]').focus({preventScroll:true});
      book.querySelector('fieldset').scrollIntoView({block:'nearest'});
    }
  });
  if(globalThis.visualViewport){
    const updateKeyboard=()=>{
      if(document.activeElement===name&&visualViewport.height<innerHeight-80)name.scrollIntoView({block:'center'});
    };
    visualViewport.addEventListener('resize',updateKeyboard);
    name.addEventListener('blur',()=>{if(entry.isConnected)entry.scrollTop=0;});
  }
  book.onchange=()=>{
    const role=book.elements.role.value;
    if(Object.hasOwn(roles,role))$('#trait').textContent=roles[role];
  };
  book.onsubmit=e=>{
    e.preventDefault();
    const value=name.value.trim(),avatar=book.elements.role.value;
    if(!value){name.setCustomValidity('请给冒险者留一个名字。');name.reportValidity();return;}
    if(!Object.hasOwn(roles,avatar))return;
    if(profile?.id===''){profile.name=value;profile.avatar=avatar;boot();return;}
    profile=readSave();
    if(!profile) {
      const id=[...crypto.getRandomValues(new Uint8Array(16))].map(n=>n.toString(16).padStart(2,'0')).join('');
      profile={name:value,id,avatar};
      try {
        localStorage.setItem(storageKey,JSON.stringify(profile));
        profile=readSave()||profile;
      } catch {
        profile.id='';
        $('[data-gw-binding]').textContent='浏览器未开放本地保存。本次冒险仅在此页面有效。';
        $('#local-save').textContent='浏览器不允许保存。关闭或刷新后，角色和任务进度会丢失。';
        $('#issue').textContent='这次可以继续游玩。';
        $('#issue').hidden=false;
        $('#book .enter').textContent='仅本次游玩';
        return;
      }
    }
    boot();
  };
  $('#replay').onclick=intro;
  document.addEventListener('keydown',e=>{if(e.code==='Escape')endOpening()});
  if(location.hash==='#opening'||(!profile&&!reduce.matches))intro();
  else if(profile)boot();else enroll.hidden=false;
})();

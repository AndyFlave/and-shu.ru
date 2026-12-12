async page => {
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto('http://127.0.0.1:18432/');
  await page.addScriptTag({path:'artifacts/siamga-showdown/director.js'});
  const selected = await page.evaluate(async () => {
    const response = await fetch('/_schedule');
    if (!response.ok) throw new Error('Missing local bout schedule, HTTP ' + response.status);
    return response.json();
  });
  await page.waitForFunction(() => [...fighterSprites.values()].flatMap(Object.values)
    .concat(Object.values(arthurSprites), [ouroborosSprite]).every(image => image.naturalWidth), undefined, { polling: 50 });
  return await page.evaluate(async rounds => {
    const width = 1280;
    const height = 720;
    const fps = 30;
    const duration = 60;
    const opening = 2.25;
    const canvasTop = 55;
    const fieldHeight = 617;
    const video = new OffscreenCanvas(width, height);
    const ctx = video.getContext('2d', {alpha:false});
    const background = await Promise.all(arenas.map(arena => bitmap(arena.id)));
    const portraits = await Promise.all(fighterRoster.map(fighter => bitmap((fighter.art ?? fighter.id) + '-portrait')));
    const sound = playSound;
    const reaction = playFighterReaction;
    const format = { width, height, framerate: fps, bitrate: 3_950_000, latencyMode: 'quality' };
    const h264 = { ...format, codec:'avc1.42001f', avc:{format:'annexb'}, hardwareAcceleration:'prefer-software' };
    const primary = (await VideoEncoder.isConfigSupported(h264)).supported;
    const config = primary ? h264 : { ...format, codec:'vp8' };
    const extension = primary ? 'h264' : 'ivf';

    async function bitmap(id) {
      const image = new Image();
      image.src = 'assets/' + id + '.webp';
      await image.decode();
      return image;
    }

    function text(label, x, y, {size = 19, color = '#f6e8d1', align = 'left', face = 'Consolas'} = {}) {
      ctx.fillStyle = color;
      ctx.font = '700 ' + size + 'px ' + face;
      ctx.textAlign = align;
      ctx.fillText(label, x, y);
    }

    function portrait(image, sx, sy, maxW, maxH) {
      const scale = Math.min(maxW / image.width, maxH / image.height);
      ctx.drawImage(image, sx - image.width * scale / 2, sy - image.height * scale, image.width * scale, image.height * scale);
    }

    function card(round, videoTime) {
      ctx.fillStyle = '#081118e6';
      ctx.fillRect(0, 0, width, height);
      const accent = ['#e9b873','#a0e3e1'];
      const settle = Math.min(1, videoTime / .5);
      text('МЕХ НА МЕХ', 52, 73, {size:31, face:'Arial Black', color:'#f0c482'});
      text('БОЙ ' + String(round.index + 1).padStart(2,'0') + ' / ' + String(bouts.length), width - 49, 73,
        {size:23, color:'#a9c5c6', align:'right'});
      for (let side = 0; side < 2; side++) {
        const x = side === 0 ? 336 : 944;
        const y = 132;
        const fill = ctx.createLinearGradient(x-220,y,x+170,y+375);
        fill.addColorStop(0, side ? '#2b5962' : '#694939');
        fill.addColorStop(1, '#112126');
        ctx.fillStyle = fill;
        ctx.fillRect(x-222, y, 444, 410);
        ctx.strokeStyle = accent[side];
        ctx.lineWidth = 2;
        ctx.strokeRect(x-222, y, 444, 410);
        ctx.save();
        ctx.beginPath();
        ctx.rect(x-220, y+1, 440, 377);
        ctx.clip();
        portrait(portraits[round.pair[side]], x + (side ? 1 : -1) * (1-settle) * 29, y+375, 370, 357);
        ctx.restore();
        ctx.fillStyle = '#10212b';
        ctx.fillRect(x-220,y+372,440,36);
        text(fighterRoster[round.pair[side]].name.toUpperCase(), x, y+398,
          {size:24, color:accent[side], align:'center'});
      }
      text('VS', width/2, 355, {size:75, face:'Arial Black', align:'center', color:'#ffd28d'});
      text(arenas[round.arena].name.toUpperCase() + '  /  РЕШАЮЩИЙ РАУНД', width / 2, 623, {size:22,align:'center',color:'#b8dedc'});
      ctx.fillStyle = '#eabb7b';
      ctx.fillRect(294, 648, 692 * Math.min(1, videoTime/opening), 2);
    }

    function drawHealth(side) {
      const actor = fighters[side];
      const left = side ? width-45-495 : 45;
      const tint = side ? '#8eddd4' : '#f1bb74';
      const filled = 495 * actor.hp / maxHealth;
      const stamina = 495 * actor.stamina / mobilityMax;
      ctx.fillStyle = '#12232b';
      ctx.fillRect(left, canvasTop + 40, 495, 12);
      ctx.fillRect(left, canvasTop + 57, 495, 4);
      ctx.fillStyle = tint;
      ctx.fillRect(side ? left+495-filled : left, canvasTop+40, filled, 12);
      ctx.globalAlpha = .58;
      ctx.fillRect(side ? left+495-stamina : left, canvasTop+57, stamina, 4);
      ctx.globalAlpha = 1;
      text(actor.model.name.toUpperCase(), side ? width-45 : 45, canvasTop + 30,
        {size:21, color:tint, align:side?'right':'left'});
      text(String(actor.hp), side ? left : left+495, canvasTop+29,
        {size:16, color:'#c3d6d3', align:side?'left':'right'});
      text('◆'.repeat(wins[side]), side ? width-45 : 45, canvasTop+80,
        {size:14, color:tint, align:side?'right':'left'});
    }

    function render(round, videoTime, clock) {
      const stage = arenas[round.arena];
      ctx.fillStyle = '#090f15';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(background[round.arena], 0, canvasTop, width, fieldHeight);
      drawFight(context, canvas, floor, fighters, projectiles, hazards, effects, clock, shake, stage.snow, finale);
      ctx.drawImage(canvas, 0, canvasTop, width, fieldHeight);
      if (videoTime < opening) {
        card(round, videoTime);
        return;
      }
      const shade = ctx.createLinearGradient(0, canvasTop, 0, canvasTop + 142);
      shade.addColorStop(0, '#08121be8');
      shade.addColorStop(1, '#07101600');
      ctx.fillStyle = shade;
      ctx.fillRect(0, canvasTop, width, 142);
      drawHealth(0);
      drawHealth(1);
      text(String(Math.ceil(remaining)), width/2, canvasTop+53, {size:47, align:'center', face:'Arial'});
      text('МЕХ НА МЕХ', 40, 34, {size:21, color:'#eec087'});
      text('БОЙ ' + String(round.index+1).padStart(2,'0') + ' / 15', width/2, 34, {size:17, align:'center',color:'#accaCC'});
      text(stage.name.toUpperCase(), width-40, 34, {size:17,align:'right',color:'#accaCC'});
      if (videoTime < opening+.65 && screen === 'fight') {
        text('В БОЙ', width/2, 217, {size:57,align:'center',face:'Arial Black',color:'#f9c484'});
      }
      if (screen === 'finish' || screen === 'fatality') {
        const awaiting = screen === 'finish';
        const showName = finale.script.name;
        ctx.save();
        ctx.shadowColor = '#101019';
        ctx.shadowBlur = 18;
        text(awaiting ? 'ДОБИВАЙ!' : 'ФАТАЛИТИ', width/2, 177, {size:65,align:'center',face:'Arial Black',color:'#ffc485'});
        ctx.restore();
        ctx.fillStyle = '#09111ae8';
        ctx.fillRect(width/2-250, 192, 500, awaiting ? 73 : 43);
        text(showName, width/2, 221, {size:22,align:'center'});
        if (awaiting) {
          const command = Array.from(finishView.pad.children).map(child=>child.textContent).join('   ›   ');
          text(command, width/2, 248, {size:18,align:'center',color:'#a9e3dd'});
          ctx.fillStyle = '#eabb7b';
          ctx.fillRect(width/2-246, 260, 492 * (1-finale.elapsed/5.5), 3);
        }
      } else if (screen === 'match') {
        ctx.fillStyle = '#081018df';
        ctx.fillRect(width/2-355, 170, 710, 92);
        const winner = fighters.find(fighter => fighter.hp > 0);
        text(winner?.model.name.toUpperCase() + ' ПОБЕЖДАЕТ', width/2, 213,
          {size:34,align:'center',face:'Arial Black',color:'#ffcb92'});
        text(wins.join(' : '), width/2, 246, {size:21,align:'center',color:'#a9e3dd'});
      } else if (!view.lines.hidden) {
        const line = Array.from(view.lines.children).map(child=>child.textContent).join('   /   ');
        ctx.fillStyle = '#091019e8';
        ctx.fillRect(width/2-305, height-114, 610, 42);
        text(line, width/2, height-87, {size:19,align:'center'});
      }
    }

    async function upload(name, payload) {
      const response = await fetch('/_promo/'+name, {method:'POST',body:payload});
      if (!response.ok) throw new Error('Cannot save '+name+': '+response.status);
    }

    function ivf(chunks) {
      const header = new Uint8Array(32);
      header.set([68,75,73,70],0);
      header.set([86,80,56,48],8);
      const view = new DataView(header.buffer);
      view.setUint16(6,32,true);
      view.setUint16(12,width,true);
      view.setUint16(14,height,true);
      view.setUint32(16,fps,true);
      view.setUint32(20,1,true);
      view.setUint32(24,chunks.length,true);
      return new Blob([header,...chunks.flatMap((chunk,index)=>{
        const frame = new DataView(new ArrayBuffer(12));
        frame.setUint32(0,chunk.byteLength,true);
        frame.setUint32(4,index,true);
        return [frame.buffer,chunk];
      })]);
    }

    async function renderAudio(events, scale) {
      const sampleRate = 48000;
      const output = new OfflineAudioContext(1, duration * sampleRate, sampleRate);
      const previous = audio;
      let stamp = 0;
      audio = {
        get currentTime() {return stamp;}, state:'running', destination:output.destination,
        createOscillator: output.createOscillator.bind(output), createGain: output.createGain.bind(output),
        createBiquadFilter: output.createBiquadFilter.bind(output)
      };
      for (const [at, kind, slot, id, type, depth] of events) {
        stamp = opening + at * scale;
        if (stamp >= duration-.08) continue;
        if (kind === 'reaction') reaction({ model:{id}, index:slot }, type, depth);
        else sound(kind);
      }
      audio = previous;
      const buffer = await output.startRendering();
      const raw = buffer.getChannelData(0);
      const result = new Uint8Array(44 + raw.length * 2);
      for (const [name, offset] of [['RIFF',0],['WAVE',8],['fmt ',12],['data',36]]) {
        result.set(Array.from(name, character=>character.charCodeAt(0)),offset);
      }
      const header = new DataView(result.buffer);
      header.setUint32(4,result.length-8,true);
      header.setUint32(16,16,true);
      header.setUint16(20,1,true);
      header.setUint16(22,1,true);
      header.setUint32(24,sampleRate,true);
      header.setUint32(28,sampleRate*2,true);
      header.setUint16(32,2,true);
      header.setUint16(34,16,true);
      header.setUint32(40,raw.length*2,true);
      for (let i=0;i<raw.length;i++) header.setInt16(44+2*i, Math.round(Math.tanh(raw[i]*1.23)*32767), true);
      return new Blob([result], {type:'audio/wav'});
    }

    const done = [];
    for (const round of rounds.filter(round => round.pair.includes(4))) {
      const fragments = [];
      let failure;
      const encoder = new VideoEncoder({ output(chunk) {
        const data = new Uint8Array(chunk.byteLength);
        chunk.copyTo(data);
        fragments.push(data);
      }, error(error) { failure = error; }});
      encoder.configure(config);
      const live = makeSearch(round, round.seed);
      const scale = (56.1 - opening) / round.stop;
      let simulated = -1;
      for (let index=0; index<duration*fps; index++) {
        const at = index/fps;
        const simulatedClock = Math.max(0, (at-opening)/scale);
        const target = Math.floor(simulatedClock*fps);
        if (at >= opening) while (simulated < target) live.step(++simulated);
        render(round, at, simulatedClock);
        const frame = new VideoFrame(video, {timestamp: Math.round(at*1_000_000)});
        encoder.encode(frame, {keyFrame:index%60===0});
        frame.close();
        while (encoder.encodeQueueSize > 7 && !failure) await new Promise(resolve=>setTimeout(resolve,1));
        if (failure) throw failure;
      }
      await encoder.flush();
      encoder.close();
      live.unhook();
      if (live.phases.fatality === undefined) throw new Error('Missing finisher on deterministic replay: '+round.id);
      const victory = fighters.find(fighter=>fighter.hp > 0 && fighters[1-fighter.index].hp === 0);
      if (victory?.index !== round.winner) throw new Error('Replay mismatch: '+round.id);
      const details = {...round, extension, scale, matchAt:opening+live.phases.match*scale,
        finisherAt:opening+live.phases.fatality*scale, winnerName:victory.model.name,
        finishName:finishers[victory.model.id].name, names:round.pair.map(index=>fighterRoster[index].name),
        sceneName:arenas[round.arena].name, seconds:duration, frameCount:fragments.length};
      const sfx = await renderAudio(live.events,scale);
      await Promise.all([
        upload(round.id+'.'+extension, primary ? new Blob(fragments) : ivf(fragments)),
        upload(round.id+'.wav',sfx),
        upload(round.id+'.json',new Blob([JSON.stringify(details)]))
      ]);
      done.push({id:round.id, winner:details.winnerName, finish:details.finishName,
        frames:fragments.length, finishAt:Number(details.finisherAt.toFixed(2))});
    }
    return done;
  }, selected);
}

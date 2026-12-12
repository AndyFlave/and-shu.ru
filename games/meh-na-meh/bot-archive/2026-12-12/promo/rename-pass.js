async page => {
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto('http://127.0.0.1:18430/');
  await page.waitForFunction(() => [...fighterSprites.values()].flatMap(Object.values)
    .concat(Object.values(arthurSprites), [ouroborosSprite]).every(image => image.naturalWidth), undefined, { polling: 50 });
  return await page.evaluate(async () => {
    const fps = 30;
    const width = 1280;
    const height = 720;
    const video = new OffscreenCanvas(width, height);
    const ctx = video.getContext('2d', { alpha: false });
    const image = async src => {
      const bitmap = new Image();
      bitmap.src = 'assets/' + src + '.webp';
      await bitmap.decode();
      return bitmap;
    };
    const backgrounds = await Promise.all(arenas.map(arena => image(arena.id)));
    const roster = await Promise.all(fighterRoster.map(fighter => image((fighter.art ?? fighter.id) + '-portrait')));
    const names = Object.fromEntries([...attackButtons.map(button => [button.padLabel, button.pad]), ['D', xbox.down]]);
    const encodeConfig = { width, height, framerate: fps, bitrate: 3_900_000, latencyMode: 'quality' };
    const h264 = { ...encodeConfig, codec: 'avc1.42001f', avc: { format: 'annexb' }, hardwareAcceleration: 'prefer-software' };
    const vp8 = { ...encodeConfig, codec: 'vp8' };
    const useH264 = (await VideoEncoder.isConfigSupported(h264)).supported;
    const config = useH264 ? h264 : vp8;
    const codec = useH264 ? 'h264' : 'ivf';
    const blankPad = () => ({buttons: [], directions: {}, tap: () => false, directionTap: () => false});
    let activeEvents = [];
    let stamp = 0;
    const sound = playSound;
    playSound = key => { activeEvents.push([Number(stamp.toFixed(3)), key]); };

    const rosterNames = ['nikitos', 'shushun', 'katyukha', 'tanya', 'lyokha', 'sanya'];
    const shots = [
      { name: 'room-open', arena: 0, pair: [0, 1], seconds: 12, gap: 254,
        cues: [[.3,0,'F'],[.56,0,'X'],[.91,1,'X'],[1.4,1,'Y'],[2.2,0,'DFX'],[3.0,1,'G'],[3.5,1,'UF'],[4.2,1,'Y'],[5.0,0,'B'],[5.3,0,'Y'],[6.1,1,'DDY'],[7,0,'UF'],[8.3,0,'B'],[8.5,0,'AY'],[9.5,1,'DFB'],[10.6,0,'U']] },
      { name: 'room-counter', arena: 0, pair: [2,3], seconds: 12, gap: 94,
        cues: [[.28,1,'G'],[.45,0,'XY'],[1.16,1,'BA'],[1.29,1,'Y'],[2.16,0,'AB'],[2.84,1,'DDA'],[3.67,0,'DFA'],[4.65,0,'DBY'],[5.55,1,'UF'],[6.5,1,'B'],[6.75,1,'AYBX'],[8.2,0,'F'],[8.64,0,'YBXY'],[10.12,1,'BFY']] },
      { name: 'room-close', arena: 0, pair: [2,1], seconds: 12, gap: 100,
        cues: [[.24,0,'XBY'],[1.64,1,'G'],[1.86,0,'Y'],[2.52,1,'YB'],[3.21,0,'DBY'],[4.4,1,'DDY'],[5.4,0,'UF'],[6.4,1,'BF A'],[7.3,0,'BYXAY'],[9.04,1,'F'],[9.7,1,'DBX'],[10.22,0,'AB']] },
      { name: 'forest-main', arena: 1, pair: [4,5], seconds: 13, gap: 214,
        cues: [[.28,0,'DDY'],[1.13,1,'UF'],[1.6,1,'XY'],[2.7,1,'DDB'],[3.8,0,'DFX'],[4.65,1,'DFY'],[5.54,0,'F'],[6.0,0,'BFA'],[7.04,1,'YBXAX'],[8.4,0,'G'],[9.0,1,'DDB'],[10.1,0,'DDY'],[11.1,1,'BF X'],[12.25,1,'DFY']] },
      { name: 'forest-guard', arena: 1, pair: [1,0], seconds: 12, gap: 95,
        cues: [[.32,0,'G'],[.5,1,'AXY'],[1.25,0,'AX'],[1.96,1,'DFX'],[2.45,0,'GF'],[3.5,0,'BFA'],[4.8,1,'UF'],[5.42,1,'B'],[5.83,0,'DDY'],[6.8,1,'D'],[7.16,1,'BAYXB'],[8.84,0,'DBX'],[9.6,1,'DFX'],[10.5,0,'F'],[11.0,0,'YB']] },
      { name: 'forest-dash', arena: 1, pair: [3,0], seconds: 11, gap: 180,
        cues: [[.34,0,'BFY'],[1.44,1,'DFX'],[2.28,0,'DBX'],[3.08,1,'UF'],[3.43,1,'Y'],[4.2,0,'DDA'],[5.35,1,'DBB'],[6.38,0,'F'],[6.66,0,'XAB'],[8.14,1,'YBAX'],[9.57,0,'AYBX']] },
      { name: 'forest-switch', arena: 1, pair: [5,4], seconds: 10, gap: 91,
        cues: [[.1,0,'DDB'],[.92,1,'BFA'],[1.82,0,'DFY'],[2.54,1,'UF'],[3.25,0,'YAX'],[4.36,1,'AY'],[5.22,0,'BFX'],[6.15,1,'DDY'],[6.7,0,'U'],[7.8,0,'XBY'],[8.8,1,'DFX']] },
      { name: 'room-last', arena: 0, pair: [2,1], seconds: 14, gap: 97, score: [1,1], health: [125,76],
        cues: [[.32,1,'AX'],[1.18,0,'G'],[1.3,1,'YB'],[2.23,0,'XABY'],[3.8,1,'DDY'],[4.7,0,'UF'],[5.9,0,'DBY'],[6.9,1,'F'],[7.23,1,'XAB'],[8.42,0,'DFA'],[9.43,0,'F'],[9.8,1,'YB'],[10.46,0,'BYXAY'],[12.6,1,'BFA']] },
      { name: 'room-low', arena: 0, pair: [3,2], seconds: 9, gap: 112,
        cues: [[.27,0,'BFY'],[1.2,1,'DBY'],[2.3,0,'DDA'],[3.28,1,'G'],[3.45,0,'YB'],[4.6,1,'BAAX'],[6.09,0,'BAYXB'],[7.4,1,'F'],[7.7,1,'BFB']] },
      { name: 'noise-signal', arena: 0, pair: [5,0], seconds: 8, gap: 103,
        cues: [[.25,0,'DFY'],[1.17,1,'UF'],[1.45,1,'X'],[2.24,0,'DDB'],[3.1,0,'BFX'],[4.2,1,'DFX'],[5.4,0,'YAX'],[6.7,1,'DBB']] },
      ...rosterNames.map((id, index) => {
        const side = index % 2;
        const rival = index === 2 ? 1 : (index + 1) % fighterRoster.length;
        return {name: 'finish-' + id, arena: index === 1 || index === 4 ? 1 : 0, pair: side ? [rival,index] : [index,rival],
          seconds: index === 2 ? 8 : 5, gap: 78, finish: side, score: [1,1],
          health: index === 2 ? [40,8] : undefined, timer: index === 2 ? 47 : 60, cues: [[.30,side,'X']]};
      })
    ];

    const timers = { F: .32, G: .58, U: .06 };
    function schedule(shot) {
      const events = shot.cues.flatMap(([at, side, input]) => {
        const chars = input.replace(/\s/g, '').replace(/^DB/, 'DR').replace(/^BF/, 'RF').split('');
        return chars.map((command, index) => {
          const start = at + index * .085;
          const duration = chars.length === 1 ? timers[command] ?? .045 : .045;
          return { start, end: start + duration, side, command };
        });
      });
      if (shot.finish !== undefined) {
        const side = shot.finish;
        const code = { down: 'D', forward: 'F', back: 'R', highPunch: 'X', lowPunch: 'A', highKick: 'Y', lowKick: 'B' };
        finishers[fighterRoster[shot.pair[side]].id].input.forEach((key, index) => {
          const start = (shot.name === 'finish-katyukha' ? 3.35 : .94) + index * .18;
          events.push({ start, end: start + .05, side, command: code[key] });
        });
      }
      return events;
    }

    function padFor(events, side, clock, previous) {
      const pad = blankPad();
      for (const {start, end, side: owner, command} of events) {
        if (owner !== side || clock < start || clock >= end) continue;
        const face = fighters[side].face;
        const forward = face > 0 ? 'right' : 'left';
        const back = face > 0 ? 'left' : 'right';
        if (command === 'F' || command === 'R') pad.directions[command === 'F' ? forward : back] = true;
        else if (command === 'U') pad.directions.up = true;
        else if (command === 'G') pad.buttons[xbox.rt] = true;
        else if (command === 'D') pad.directions.down = true;
        else pad.buttons[names[command]] = true;
      }
      pad.directionTap = direction => pad.directions[direction] && !previous?.directions[direction];
      pad.tap = key => pad.buttons[key] && !previous?.buttons[key];
      return pad;
    }

    const mono = 'Consolas, monospace';
    const slate = 'rgba(2, 8, 12, .91)';
    function label(text, x, y, { size = 17, color = '#f2e4cf', align = 'left', weight = 700, family = mono } = {}) {
      ctx.fillStyle = color;
      ctx.font = weight + ' ' + size + 'px ' + family;
      ctx.textAlign = align;
      ctx.fillText(text, x, y);
    }

    function render(shot, elapsed) {
      const stage = arenas[shot.arena];
      const sceneTop = 55;
      const sceneHeight = height - 108;
      ctx.fillStyle = '#090f15';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(backgrounds[shot.arena], 0, sceneTop, width, sceneHeight);
      drawFight(context, canvas, floor, fighters, projectiles, hazards, effects, elapsed, shake, stage.snow, finale);
      ctx.drawImage(canvas, 0, sceneTop, width, sceneHeight);
      const shade = ctx.createLinearGradient(0, sceneTop, 0, sceneTop + 135);
      shade.addColorStop(0, '#08121be8');
      shade.addColorStop(1, '#07101600');
      ctx.fillStyle = shade;
      ctx.fillRect(0, sceneTop, width, 135);
      const tint = ['#e8b870', '#83d7d4'];
      fighters.forEach((fighter, side) => {
        const barWidth = 495;
        const x = side ? width - 49 - barWidth : 49;
        label(fighter.model.name.toUpperCase(), side ? width - 47 : 47, sceneTop + 34,
          { align: side ? 'right' : 'left', color: tint[side], size: 20 });
        ctx.fillStyle = '#112029';
        ctx.fillRect(x, sceneTop + 48, barWidth, 10);
        const current = barWidth * fighter.hp / maxHealth;
        ctx.fillStyle = tint[side];
        ctx.fillRect(side ? x + barWidth - current : x, sceneTop + 48, current, 10);
        if (wins[side]) label('◆'.repeat(wins[side]), side ? width - 49 : 49, sceneTop + 80,
          { align: side ? 'right' : 'left', color: tint[side], size: 13 });
      });
      label(String(Math.ceil(remaining)), width / 2, sceneTop + 54, { size: 43, align: 'center', family: 'Arial' });
      label('МЕХ НА МЕХ', 39, 34, { size: 19, color: '#ecc186' });
      label(stage.name.toUpperCase(), width - 39, 34, { size: 15, align: 'right', color: '#9ac5c7' });
      if (screen === 'finish' || screen === 'fatality') {
        const awaiting = screen === 'finish';
        const title = awaiting ? 'ДОБИВАЙ!' : 'ФАТАЛИТИ';
        ctx.save();
        ctx.shadowColor = '#101019';
        ctx.shadowBlur = 16;
        label(title, width / 2, 188, { size: 61, color: '#ffcb93', align: 'center', family: 'Arial Black' });
        ctx.restore();
        ctx.fillStyle = slate;
        ctx.fillRect(width / 2 - 210, 206, 420, awaiting ? 60 : 37);
        label(finale.script.name, width / 2, 232, { size: 19, align: 'center' });
        if (awaiting) {
          ctx.fillStyle = '#ebb870';
          ctx.fillRect(width / 2 - 204, 257, 408 * (1 - finale.elapsed / 5.5), 3);
        }
      } else if (screen === 'match') {
        const winner = fighters.find(fighter => fighter.hp > 0);
        label(winner ? winner.model.name.toUpperCase() + ' ПОБЕЖДАЕТ' : 'МАТЧ ОКОНЧЕН', width / 2, 195,
          { size: 35, color: '#ffcd96', align: 'center', family: 'Arial Black' });
      } else if (!view.lines.hidden) {
        const line = Array.from(view.lines.children).map(child => child.textContent).join('   /   ');
        ctx.fillStyle = slate;
        ctx.fillRect(width / 2 - 255, height - 121, 510, 34);
        label(line, width / 2, height - 98, { align: 'center', size: 16 });
      }
    }

    async function upload(name, blob) {
      const r = await fetch('/_promo/' + name, {method: 'POST', body: blob});
      if (!r.ok) throw new Error('Cannot save ' + name + ': ' + r.status);
    }

    function ivf(chunks) {
      const file = new Uint8Array(32);
      file.set([68, 75, 73, 70], 0);
      file.set([86, 80, 56, 48], 8);
      const header = new DataView(file.buffer);
      header.setUint16(6, 32, true);
      header.setUint16(12, width, true);
      header.setUint16(14, height, true);
      header.setUint32(16, fps, true);
      header.setUint32(20, 1, true);
      header.setUint32(24, chunks.length, true);
      const frames = chunks.flatMap((chunk, index) => {
        const marker = new ArrayBuffer(12);
        const view = new DataView(marker);
        view.setUint32(0, chunk.byteLength, true);
        view.setUint32(4, index, true);
        return [marker, chunk];
      });
      return new Blob([file, ...frames]);
    }

    ctx.fillStyle = '#0c1820';
    ctx.fillRect(0, 0, width, height);
    label('МЕХ НА МЕХ', 54, 80, {size: 57, family: 'Arial Black', color: '#f1bf80'});
    label('ШЕСТЬ БОЙЦОВ. ОДИН ЭКРАН.', 59, 129, {size: 20, color: '#9ed3d7'});
    roster.forEach((portrait, index) => {
      const x = 56 + index * 197;
      const y = 206 + (index % 2) * 50;
      const gradient = ctx.createLinearGradient(x, y, x + 172, y + 230);
      gradient.addColorStop(0, index % 2 ? '#34555b' : '#77543f');
      gradient.addColorStop(1, '#142333');
      ctx.fillStyle = gradient;
      ctx.fillRect(x, y, 172, 245);
      const h = Math.min(205, 168 * portrait.height / portrait.width);
      const w = h * portrait.width / portrait.height;
      ctx.drawImage(portrait, x + (172 - w) / 2, y + 212 - h, w, h);
      label(fighterRoster[index].name.toUpperCase(), x + 86, y + 231, {align:'center', size:17});
    });
    await upload('roster.png', await video.convertToBlob({type: 'image/png'}));

    const results = [];
    for (const shot of shots.filter(shot => ['forest-main', 'forest-switch', 'finish-lyokha', 'finish-tanya'].includes(shot.name))) {
      const chunks = [];
      let failed;
      const encoder = new VideoEncoder({ output(chunk) {
        const bytes = new Uint8Array(chunk.byteLength);
        chunk.copyTo(bytes);
        chunks.push(bytes);
      }, error(error) { failed = error; }});
      encoder.configure(config);
      activeEvents = [];
      const phases = {};
      lineup = shot.pair;
      wins = shot.score?.slice() ?? [0,0];
      revived = shot.finish === undefined ? [false,false] : [true,true];
      roundNumber = shot.score ? 3 : 1;
      roundFade = null;
      roundResult = null;
      finale = null;
      screen = 'fight';
      view.veil.inert = false;
      view.veil.hidden = true;
      resetArena();
      fighters[0].x = 550 - shot.gap / 2;
      fighters[1].x = 550 + shot.gap / 2;
      if (shot.timer) remaining = shot.timer;
      if (shot.finish !== undefined) fighters[1 - shot.finish].hp = 2;
      if (shot.health) fighters.forEach((fighter, index) => { fighter.hp = shot.health[index]; });
      const inputs = schedule(shot);
      let previous = [];
      for (let frame = 0; frame < shot.seconds * fps; frame++) {
        stamp = frame / fps;
        const pads = [0,1].map(side => padFor(inputs, side, stamp, previous[side]));
        if (screen === 'fight') tick(1 / fps, pads);
        else if (screen === 'finish' || screen === 'fatality') updateFinish(1 / fps, pads);
        else advanceRoundFlow(1 / fps);
        phases[screen] ??= stamp;
        render(shot, stamp);
        const picture = new VideoFrame(video, { timestamp: Math.round(stamp * 1_000_000) });
        encoder.encode(picture, {keyFrame: frame % 60 === 0});
        picture.close();
        previous = pads;
        while (encoder.encodeQueueSize > 6 && !failed) await new Promise(resolve => setTimeout(resolve, 1));
        if (failed) throw failed;
      }
      await encoder.flush();
      encoder.close();
      if (shot.finish !== undefined && phases.fatality === undefined) throw new Error('Missed real finisher ' + shot.name);
      const movie = useH264 ? new Blob(chunks) : ivf(chunks);
      await upload(shot.name + '.' + codec, movie);
      await upload(shot.name + '.json', new Blob([JSON.stringify({name: shot.name, codec, width, height, fps,
        seconds: shot.seconds, phases, events: activeEvents, hp: fighters.map(fighter => fighter.hp)})]));
      results.push({name: shot.name, frames: chunks.length, phases, hp: fighters.map(fighter => fighter.hp)});
    }
    playSound = sound;
    return results;
  });
}

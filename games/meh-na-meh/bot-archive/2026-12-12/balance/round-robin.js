async page => {
  await page.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  await page.goto('http://127.0.0.1:18429/');
  await page.addScriptTag({path:'artifacts/siamga-showdown/director.js'});
  return await page.evaluate(() => {
    const styles = [
      { id:'press', forward:.84, block:.31, power:.46, range:89, jump:.19 },
      { id:'neutral', forward:.64, block:.54, power:.59, range:112, jump:.14 },
      { id:'range', forward:.66, block:.67, power:.83, range:155, jump:.12 }
    ];
    const defenseDelay = .085;
    const seeds = 12;
    const fightersInfo = fighterRoster.map(fighter => ({
      name:fighter.name, id:fighter.id, speed:fighter.speed, air:fighter.airSpeed, jump:fighter.jump,
      width:fighter.width, height:fighter.height, revive:fighter.reviveHealth ?? 0,
      basics:['highPunch','lowPunch','highKick','lowKick'].map(id=>{
        const { startup, damage, reach, recovery } = fighter.moves[id];
        return {id,startup,damage,reach,recovery};
      }),
      abilities:fighter.abilities.map(({name, move, onlyAgainst})=>({name, move, onlyAgainst}))
    }));
    playSound = () => {};
    playFighterReaction = () => {};
    syncTracks = () => {};
    showLines = () => {};
    updateHud = () => {};
    showCue = () => {};
    const originalHit = applyHit;
    const outcomes = [];
    let activeHits;
    applyHit = packet => {
      const { target, strike, move } = packet;
      const before = target.hp;
      originalHit(packet);
      if (before - target.hp > 0) {
        const counter = activeHits[1 - target.index];
        counter.hits++;
        if (move.finisher && strike?.connected) counter.series++;
        if (strike?.ability || move.visual || move.hazard) counter.powers++;
      }
    };

    function decide(bot, time, style, random) {
      const actor = fighters[bot.side];
      const rival = fighters[1 - bot.side];
      const gap = Math.abs(actor.x - rival.x);
      const facing = actor.face;
      const buttons = [];
      const directions = {};
      const lateral = sign => { directions[sign > 0 ? 'right' : 'left'] = true; };
      const mobile = grounded(actor) && !actor.strike && !actor.stun && !actor.takeoff && !actor.landing && !actor.backstep && !actor.downed;

      if (rival.strike !== bot.threat) {
        bot.threat = rival.strike;
        const move = rival.strike?.move;
        if (move && !move.throw && gap < (move.reach ?? 160) + 35 && random() < style.block) {
          bot.guardFrom = time + defenseDelay + random() * .075;
          bot.guardUntil = bot.guardFrom + .17 + random() * .24;
          bot.guardLow = move.level === 'low';
        }
      }
      if (mobile && !bot.taps.length && time > bot.guardUntil) {
        const shot = projectiles.find(shot => shot.owner === rival.index && Math.abs(shot.x - actor.x) < 70);
        const danger = hazards.find(hazard => hazard.owner === rival.index &&
          ['portal', 'arthur', 'cloud'].includes(hazard.type) && Math.abs(hazard.x - actor.x) < 51);
        if ((shot || danger) && random() < style.block * .27) {
          if (random() < .29) {
            schedule(bot,time,['up']);
            bot.pendingAir = true;
          } else {
            bot.guardFrom = time;
            bot.guardUntil = time + .18;
            bot.guardLow = Boolean(danger) || shot.move.level === 'low';
          }
        }
      }
      const guarding = time >= (bot.guardFrom ?? Infinity) && time < bot.guardUntil && !bot.taps.length;
      if (guarding) {
        buttons[xbox.rt] = true;
        if (bot.guardLow) directions.down = true;
      }
      if (bot.pendingAir && actor.jumping && !actor.airSpent && !actor.strike && gap < 113 &&
        Math.abs(actor.y - rival.y) < 98) {
        schedule(bot, time, [random() < .7 ? 'highKick' : 'highPunch']);
        bot.pendingAir = false;
      }
      if (grounded(actor) && time > bot.engageAt + .65) bot.pendingAir = false;

      if (mobile && !guarding && !bot.taps.length && time >= bot.planAt) {
        const push = random() < style.forward;
        const powers = actor.model.abilities.filter(power => abilityFits(actor, rival, gap, power));
        const ranged = actor.model.abilities.some(power => ['hiccup','summon','anchor','arthur','portal','ouroboros'].includes(power.move.spawn)
          || power.move.projectile);
        const healthySpace = style.id === 'range' && ranged && time < 36;
        const pressure = actor.hp < rival.hp - 11 && time > 31;
        const power = pick(powers, random);
        if (!rival.downed && power && random() < style.power * (gap > 115 ? 1 : .53)) {
          schedule(bot, time, power.input);
          bot.planAt = time + .77 + random() * .27;
        } else if (gap < 128 && !rival.downed && (push || pressure)) {
          const routes = actor.model.combos.filter(route => {
            const first = actor.model.moves[route.input[0]];
            return gap < first.reach + rival.model.width * .79 - 3 && (!rival.crouch || first.level !== 'high');
          });
          if (gap < 78 && random() < (rival.guard ? .41 : .13)) buttons[xbox.lt] = true;
          else if (!grounded(rival) && gap < 104) schedule(bot, time, ['down','up']);
          else if (routes.length && grounded(rival) && random() < .70) {
            schedule(bot, time, pick(routes, random).input, .108);
          } else {
            const normal = gap > 111 ? 'lowKick' : pick(['lowPunch','highPunch','lowKick','highKick'],random);
            if (normal === 'lowKick' && random() < .25) schedule(bot,time,['back','lowKick']);
            else schedule(bot,time,[normal]);
          }
          bot.planAt = time + .52 + random() * .32;
        } else if (gap > 133 && gap < 235 && random() < style.jump) {
          schedule(bot,time,['forward','up'],.035);
          bot.pendingAir = true;
          bot.engageAt = time;
          bot.planAt = time + .78;
        } else if (!push && gap < 113 && random() < .21) {
          buttons[xbox.lb] = true;
          bot.planAt = time + .28;
        } else {
          bot.planAt = time + .105 + random() * .15;
        }
        bot.target = pressure ? 82 : (healthySpace ? style.range : Math.min(style.range,110)) + random()*20 - 10;
      }
      if (!guarding && bot.taps.length === 0 && mobile) {
        if (gap > bot.target + 10) {
          lateral(facing);
          if (gap > 230 && actor.stamina > 27) buttons[xbox.rb] = true;
        } else if (gap < bot.target - 16 &&
          (facing > 0 ? actor.x > 122 : actor.x < canvas.width-122)) lateral(-facing);
      }
      while (bot.taps.length && bot.taps[0].at <= time + .00001) {
        const {key} = bot.taps.shift();
        if (key === 'forward' || key === 'back') {
          bot.jumpDirection = key === 'forward' ? facing : -facing;
          bot.jumpDirectionAt = time;
          lateral(bot.jumpDirection);
        } else if (key === 'up' || key === 'down') {
          directions[key] = true;
          if (key === 'up' && bot.pendingAir && bot.jumpDirectionAt > time-.12) lateral(bot.jumpDirection);
        } else buttons[buttonFor[key]] = true;
      }
      const previous = bot.previous;
      bot.previous = {buttons,directions};
      return {buttons,directions,tap:key=>buttons[key]&&!previous?.buttons[key],
        directionTap:key=>directions[key]&&!previous?.directions[key]};
    }

    function playMatch(pair, style, seed) {
      const oldRandom = Math.random;
      Math.random = seeded(seed * 4109 + 103);
      const rng = pair.map(id=>seeded(seed*7237 + id*3559 + 5));
      lineup = pair;
      revived = [false,false];
      wins = [0,0];
      roundNumber = 0;
      roundFade = null;
      roundResult = null;
      finale = null;
      activeHits = pair.map(()=>({hits:0,powers:0,series:0}));
      const health = [];
      const lengths = [];
      while (wins.every(value=>value<2) && roundNumber < 6) {
        roundNumber++;
        screen = 'fight';
        roundResult = null;
        resetArena();
        const players = [driver(0),driver(1)];
        for (let frame=0; frame<2260 && screen==='fight'; frame++) {
          const time = frame/30;
          tick(1/30,players.map((bot,index)=>decide(bot,time,style,rng[index])));
        }
        health.push(fighters.map(actor=>actor.hp));
        lengths.push(Math.round(combatTime*10)/10);
      }
      Math.random = oldRandom;
      return { pair, mode:style.id, winner:wins[0]===wins[1] ? -1 : pair[wins[0]>wins[1]?0:1],
        wins:wins.slice(), health, lengths, hits:activeHits };
    }

    for (const style of styles) {
      for (let first=0;first<fighterRoster.length;first++) {
        for (let second=first+1;second<fighterRoster.length;second++) {
          for (let seed=1;seed<=seeds;seed++) {
            const matchSeed = seed*463 + first*7543 + second*12343;
            outcomes.push(playMatch([first,second],style,matchSeed));
            outcomes.push(playMatch([second,first],style,matchSeed));
          }
        }
      }
    }
    const count = (rows, id) => {
      const all = rows.filter(row=>row.pair.includes(id));
      return { wins:all.filter(match=>match.winner===id).length, total:all.length,
        draws:all.filter(match=>match.winner===-1).length };
    };
    const summary = fightersInfo.map((fighter,id)=>({
      name:fighter.name, ...count(outcomes,id), modes:Object.fromEntries(styles.map(style=>[style.id,count(outcomes.filter(row=>row.mode===style.id),id)])),
      against:Object.fromEntries(fightersInfo.flatMap((other,opponent)=>id===opponent ? [] :
        [[other.name,count(outcomes.filter(row=>row.pair.includes(opponent)),id).wins]]))
    }));
    return { matches:outcomes.length, summary,
      basics:fightersInfo.map(({name,speed,air,jump,width,height,revive,basics})=>({name,speed,air,jump,width,height,revive,basics})) };
  });
}

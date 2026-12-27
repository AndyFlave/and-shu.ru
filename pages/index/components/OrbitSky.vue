<template>
  <div ref="sky" class="sky" aria-hidden="true">
    <img
      ref="planet"
      class="planet"
      src="/orbit/giant.webp"
      alt=""
      fetchpriority="high"
    />
    <canvas ref="clouds" class="clouds" hidden />
    <canvas ref="starLayer" class="stars" />
  </div>
</template>

<script setup lang="ts">
  const sky = ref<HTMLElement>()
  const planet = ref<HTMLImageElement>()
  const clouds = ref<HTMLCanvasElement>()
  const starLayer = ref<HTMLCanvasElement>()
  let dispose: (() => void) | undefined

  onMounted(async () => {
    const hero = sky.value
    const photo = planet.value
    const canvas = clouds.value
    const starCanvas = starLayer.value
    if (!hero || !photo || !canvas || !starCanvas) {
      return
    }
    const starlight = starCanvas.getContext('2d')
    if (!starlight) {
      return
    }
    await photo.decode().catch(() => undefined)
    if (!hero.isConnected || !photo.naturalWidth) {
      return
    }
    dispose = animateSky(hero, photo, canvas, starCanvas, starlight)
  })

  onBeforeUnmount(() => dispose?.())

  function animateSky(
    hero: HTMLElement,
    photo: HTMLImageElement,
    canvas: HTMLCanvasElement,
    starCanvas: HTMLCanvasElement,
    starlight: CanvasRenderingContext2D
  ) {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    const stars: Array<{
      x: number
      y: number
      radius: number
      depth: number
      phase: number
      speed: number
      color: string
    }> = []
    let seed = 1342
    function random() {
      seed = (seed * 16807) % 2147483647
      return seed / 2147483647
    }
    for (let i = 0; i < 1650; i++) {
      const depth = random() ** 3
      stars.push({
        x: random(),
        y: random(),
        radius: 0.34 + depth * 0.95,
        depth,
        phase: random() * 6.28,
        speed: 0.32 + random() * 0.8,
        color: random() > 0.84 ? '#ffdab1' : '#c6e1ff',
      })
    }
    // A single grazing meteor. Its wake fades as the head burns out.
    let nextMeteor = 4.5
    let meteor:
      | {
          start: number
          duration: number
          x: number
          y: number
          angle: number
          strength: number
        }
      | undefined
    function drawMeteor(
      time: number,
      w: number,
      h: number,
      driftX: number,
      driftY: number
    ) {
      if (reduced.matches || time === 0) {
        meteor = undefined
        nextMeteor = 4.5
        return
      }
      if (!meteor && time >= nextMeteor) {
        meteor = {
          start: time,
          duration: 0.85 + Math.random() * 0.55,
          x: 0.89 + Math.random() * 0.06,
          y: Math.random(),
          angle: 0.32 + Math.random() * 0.24,
          strength: 0.65 + Math.random() * 0.28,
        }
        nextMeteor = time + 16 + Math.random() * 22
      }
      if (!meteor) {
        return
      }
      const t = (time - meteor.start) / meteor.duration
      if (t >= 1) {
        meteor = undefined
        return
      }
      const size = Math.min(w * 0.13, h * 0.14, 145)
      const distance = t * size
      const length = Math.min(distance, size * 0.49)
      if (length < 1) {
        return
      }
      const x = w * meteor.x + driftX
      const y =
        Math.min(125, h * 0.12) +
        Math.min(24, h * 0.03) +
        meteor.y * Math.min(48, h * 0.05) +
        driftY
      const intensity = Math.sin(Math.PI * t) ** 1.4 * meteor.strength
      const radius = Math.max(0.85, size * 0.011)
      const ctx = starlight
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(-meteor.angle)
      ctx.translate(-distance, 0)
      ctx.globalAlpha = intensity
      const tail = ctx.createLinearGradient(0, 0, length, 0)
      tail.addColorStop(0, '#fff8dc')
      tail.addColorStop(0.24, '#edc69caa')
      tail.addColorStop(1, '#c7d7f300')
      ctx.fillStyle = tail
      ctx.beginPath()
      ctx.moveTo(0, -radius * 0.68)
      ctx.lineTo(length, 0)
      ctx.lineTo(0, radius * 0.68)
      ctx.fill()
      const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, radius * 5)
      glow.addColorStop(0, '#fffef9')
      glow.addColorStop(0.2, '#ffe7c0bd')
      glow.addColorStop(1, '#f3bf8300')
      ctx.fillStyle = glow
      ctx.fillRect(-radius * 5, -radius * 5, radius * 10, radius * 10)
      ctx.restore()
    }
    function drawStars(time: number, px: number, py: number) {
      const w = hero.clientWidth,
        h = hero.clientHeight
      const ratio = Math.min(1.75, devicePixelRatio)
      const fw = Math.round(w * ratio),
        fh = Math.round(h * ratio)
      if (starCanvas.width !== fw || starCanvas.height !== fh) {
        starCanvas.width = fw
        starCanvas.height = fh
        starlight.setTransform(ratio, 0, 0, ratio, 0, 0)
      }
      starlight.clearRect(0, 0, w, h)
      const bounds = photo.getBoundingClientRect()
      const scale = Math.max(bounds.width / 1536, bounds.height / 864)
      const left =
        ((bounds.width - 1536 * scale) *
          parseFloat(getComputedStyle(photo).objectPosition)) /
        100
      const top =
        bounds.top -
        hero.getBoundingClientRect().top +
        (bounds.height - 864 * scale) / 2
      const count = Math.min(stars.length, Math.round(0.0014 * w * h))
      // A slow camera drift around a common point keeps the star patterns intact.
      const angle = time * 0.00056
      const cosine = Math.cos(angle),
        sine = Math.sin(angle)
      const centerX = w * 0.5,
        centerY = h * 0.7
      const sceneScale = Math.min(1, w / 1000)
      const driftX = px * 6 * sceneScale,
        driftY = py * 4 * sceneScale
      for (let i = 0; i < count; i++) {
        const s = stars[i]!

        const dx = s.x * w - centerX,
          dy = s.y * h - centerY
        const x = centerX + dx * cosine - dy * sine + driftX
        const y = centerY + dx * sine + dy * cosine + driftY
        const u = (x - left) / scale
        const limit = top + (924 - 0.94 * u + 0.00029 * u * u) * scale
        const mask = Math.max(0, Math.min(1, (limit - y) / 115))
        if (!mask) {
          continue
        }
        const light = 0.86 + 0.085 * Math.sin(time * s.speed * 0.55 + s.phase)
        const bright = s.depth > 0.86
        const glint = bright
          ? Math.pow(
              0.5 + 0.5 * Math.cos(time * (0.31 + 0.24 * s.speed) + s.phase),
              14
            )
          : 0
        const alpha = mask * light * (0.25 + 0.49 * s.depth)
        starlight.globalAlpha = alpha
        starlight.fillStyle = s.color
        starlight.fillRect(x, y, s.radius, s.radius)
        if (bright) {
          const size = 1.4 + glint * 2.8
          const cx = x + s.radius / 2,
            cy = y + s.radius / 2
          const glow = starlight.createRadialGradient(cx, cy, 0, cx, cy, size)
          glow.addColorStop(0, s.color)
          glow.addColorStop(1, '#00000000')
          starlight.globalAlpha = alpha * (0.22 + 0.48 * glint)
          starlight.fillStyle = glow
          starlight.fillRect(cx - size, cy - size, size * 2, size * 2)
        }
      }
      drawMeteor(time, w, h, driftX, driftY)
    }
    const vertex = `
  attribute vec2 position;
  varying vec2 uv;
  void main(){
    uv = position * 0.5 + 0.5;
    gl_Position = vec4(position, 0., 1.);
  }`
    const fragment = `
  precision highp float;
  varying vec2 uv;
  uniform sampler2D image;
  uniform float time;
  uniform vec2 pointer;
  const vec2 size = vec2(1536.,864.);
  void main(){
    vec2 p = vec2(uv.x,1.-uv.y)*size;
    float x = p.x;
    float limb = 924. - .94*x + .00029*x*x;
    float depth = p.y - limb;
    // A fixed atmospheric limb. Wind moves along the projected latitude bands.
    float mask = smoothstep(25.,100.,depth);
    float slope = -.94 + .00058*x;
    float speed = 1.65 + 1.1*cos(depth*.022);
    vec2 flow = vec2(1.,slope)*speed*mask;
    vec2 storm = p-vec2(1280.,655.);
    // The storm is foreshortened in the orbital view.
    mat2 projection = mat2(.985,.174,-.174,.985);
    vec2 local = (projection*storm)/vec2(143.,71.);
    float radius = length(local);
    float angle = time*.027;
    mat2 spin = mat2(cos(angle),sin(angle),-sin(angle),cos(angle));
    vec2 rotated = spin*local*vec2(143.,71.);
    vec2 vortex = vec2(1280.,655.) + vec2(dot(projection[0],rotated),dot(projection[1],rotated));
    float core = 1.-smoothstep(.85,1.22,radius);
    float edge = smoothstep(1.05,1.6,radius);
    // Overlap two advection phases to prevent an abrupt texture reset.
    float phase = fract(time/20.);
    float second = fract(phase+.5);
    vec2 start = p + pointer*2.;
    vec2 a = start + flow*(phase-.5)*20.*edge;
    vec2 b = start + flow*(second-.5)*20.*edge;
    vec3 layerA = texture2D(image,vec2(a.x/size.x,1.-a.y/size.y)).rgb;
    vec3 layerB = texture2D(image,vec2(b.x/size.x,1.-b.y/size.y)).rgb;
    vec3 color = mix(layerA,layerB,smoothstep(0.,1.,abs(2.*phase-1.)));
    vec2 center = vortex + pointer*2.;
    vec3 stormColor = texture2D(image,vec2(center.x/size.x,1.-center.y/size.y)).rgb;
    color = mix(color,stormColor,core);
    gl_FragColor = vec4(color,1.);
  }`

    const events = new AbortController()
    const { signal } = events
    let time = 0
    let x = 0
    let y = 0
    let tx = 0
    let ty = 0
    let last = 0
    let frame = 0
    let visible = true
    let paused = reduced.matches
    let renderer: ReturnType<typeof createRenderer> = null
    let drift: Animation | undefined

    function fallback() {
      canvas.hidden = true
      if (drift) {
        return
      }
      const veil = photo.cloneNode() as HTMLImageElement
      veil.className = 'veil'
      photo.after(veil)
      drift = veil.animate(
        [
          { transform: 'translateX(1%)', opacity: 0 },
          { transform: 'translateX(0%)', opacity: 0.65 },
          { transform: 'translateX(-1%)', opacity: 0 },
        ],
        { duration: 14000, iterations: Infinity }
      )
      drift.pause()
    }

    function createRenderer() {
      const gl = canvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        powerPreference: 'low-power',
      })
      if (!gl) {
        return null
      }
      const program = gl.createProgram()
      if (!program) {
        return null
      }
      for (const [type, source] of [
        [gl.VERTEX_SHADER, vertex],
        [gl.FRAGMENT_SHADER, fragment],
      ] as const) {
        const shader = gl.createShader(type)
        if (!shader) {
          return null
        }
        gl.shaderSource(shader, source)
        gl.compileShader(shader)
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw Error(gl.getShaderInfoLog(shader) ?? undefined)
        }
        gl.attachShader(program, shader)
        gl.deleteShader(shader)
      }
      gl.linkProgram(program)
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw Error(gl.getProgramInfoLog(program) ?? undefined)
      }
      gl.useProgram(program)
      const buffer = gl.createBuffer()
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 3, -1, -1, 3]),
        gl.STATIC_DRAW
      )
      const pos = gl.getAttribLocation(program, 'position')
      gl.enableVertexAttribArray(pos)
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0)
      const texture = gl.createTexture()
      gl.bindTexture(gl.TEXTURE_2D, texture)
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, photo)
      canvas.width = photo.naturalWidth
      canvas.height = photo.naturalHeight
      gl.viewport(0, 0, canvas.width, canvas.height)
      const clock = gl.getUniformLocation(program, 'time')
      const mouse = gl.getUniformLocation(program, 'pointer')

      return {
        draw() {
          gl.uniform1f(clock, time)
          gl.uniform2f(mouse, x, y)
          gl.drawArrays(gl.TRIANGLES, 0, 3)
          canvas.hidden = false
        },
        release() {
          gl.deleteTexture(texture)
          gl.deleteBuffer(buffer)
          gl.deleteProgram(program)
        },
      }
    }

    function draw(now: number) {
      if (now - last >= 1000 / 30) {
        time += Math.min(0.25, (now - last) / 1000)
        last = now
        x += (tx - x) * 0.065
        y += (ty - y) * 0.065
        renderer?.draw()
        drawStars(time, x, y)
      }
      frame = requestAnimationFrame(draw)
    }

    function update() {
      cancelAnimationFrame(frame)
      if (paused || !visible || document.hidden) {
        drift?.pause()
        return
      }
      if (!renderer && !drift) {
        try {
          renderer = createRenderer()
        } catch {
          renderer = null
        }
        if (!renderer) {
          fallback()
        }
      }
      drift?.play()
      last = performance.now()
      frame = requestAnimationFrame(draw)
    }

    const resize = new ResizeObserver(() => drawStars(time, x, y))
    resize.observe(hero)
    const intersection = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? false
      update()
    })
    intersection.observe(hero)
    hero.parentElement?.addEventListener(
      'pointermove',
      (event) => {
        if (event.pointerType !== 'mouse') {
          return
        }
        tx = event.clientX / hero.clientWidth - 0.5
        ty = event.clientY / hero.clientHeight - 0.5
      },
      { signal }
    )
    hero.parentElement?.addEventListener(
      'pointerleave',
      () => {
        tx = ty = 0
      },
      { signal }
    )
    document.addEventListener(
      'keydown',
      (event) => {
        if (
          event.code !== 'KeyP' ||
          event.repeat ||
          event.ctrlKey ||
          event.altKey ||
          event.metaKey
        ) {
          return
        }
        paused = !paused
        update()
      },
      { signal }
    )
    reduced.addEventListener(
      'change',
      () => {
        paused = reduced.matches
        if (paused) {
          canvas.hidden = true
          time = x = y = 0
          drawStars(0, 0, 0)
        }
        update()
      },
      { signal }
    )
    document.addEventListener('visibilitychange', update, { signal })
    canvas.addEventListener(
      'webglcontextlost',
      () => {
        renderer = null
        fallback()
        update()
      },
      { signal }
    )
    drawStars(0, 0, 0)
    update()

    return () => {
      events.abort()
      resize.disconnect()
      intersection.disconnect()
      cancelAnimationFrame(frame)
      drift?.cancel()
      renderer?.release()
    }
  }
</script>

<style scoped>
  .sky {
    position: absolute;
    z-index: -1;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
  }
  .sky .planet,
  .sky .clouds,
  .sky :deep(.veil) {
    position: absolute;
    bottom: 0;
    right: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    object-position: 82% center;
  }
  .sky::after {
    content: '';
    position: absolute;
    inset: 0;
    background:
      linear-gradient(90deg, #0308125c 0%, #0308125c 37%, transparent 63%),
      linear-gradient(
        #050a1314,
        transparent 65%,
        #0409140d 76%,
        #040913bd 91%,
        #040912 100%
      );
  }
  :deep(.veil) {
    mask-image: linear-gradient(
      145deg,
      transparent 42%,
      black 68%,
      transparent 99%
    );
    transform-origin: center;
  }
  .stars {
    width: 100%;
    height: 100%;
    position: absolute;
    inset: 0;
  }
  .stars {
    z-index: 3;
    mask-image: linear-gradient(
      to bottom,
      black 0%,
      black 58%,
      transparent 86%
    );
  }
  @media (max-width: 900px) {
    .sky .planet,
    .sky .clouds,
    .sky :deep(.veil) {
      height: 63%;
      width: 100%;
      object-position: 86% center;
    }
    .stars {
      mask-image: linear-gradient(black 38%, transparent 69%);
    }
    .sky::after {
      z-index: 2;
      background: linear-gradient(
        #07101b 33%,
        #07101bce 44%,
        transparent 59%,
        #04091336 73%,
        #040913db 92%,
        #040912
      );
    }
  }
  @media (max-height: 540px) and (orientation: landscape) {
    .sky .planet,
    .sky .clouds,
    .sky :deep(.veil) {
      height: 100%;
      width: 100%;
      object-position: 65% 50%;
    }
    .sky::after {
      background:
        linear-gradient(90deg, #030710ed, #03071099 31%, transparent 65%),
        linear-gradient(transparent 65%, #040913f2);
    }
  }
  @media (max-width: 900px) and (min-height: 541px) and (orientation: landscape) {
    .sky .planet,
    .sky .clouds,
    .sky :deep(.veil) {
      height: 100%;
      object-position: 65% center;
    }
    .sky::after {
      background:
        linear-gradient(90deg, #030710f0, #03071099 37%, transparent 68%),
        linear-gradient(transparent 65%, #040913f2);
    }
  }
  @media (min-width: 901px) and (min-height: 541px) and (max-aspect-ratio: 4/3) {
    .sky::after {
      background:
        linear-gradient(90deg, #030710de, #0307109c 36%, transparent 64%),
        linear-gradient(transparent 65%, #040913f2);
    }
    .sky .planet,
    .sky .clouds,
    .sky :deep(.veil) {
      object-position: 78% center;
    }
  }
</style>

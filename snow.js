(function () {
  const canvas = document.getElementById('snow-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = 0;
  let height = 0;
  let flakes = [];
  let enabled = true;
  let animId = null;

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function createFlake(startTop = false) {
    const isCrystal = Math.random() < 0.22;
    const radius = isCrystal ? 4 + Math.random() * 5 : 2 + Math.random() * 4.5;
    return {
      x: Math.random() * width,
      y: startTop ? -15 : Math.random() * height,
      r: radius,
      speedY: 0.55 + Math.random() * 1.25,
      speedX: (Math.random() - 0.5) * 0.45,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 0.012 + Math.random() * 0.02,
      alpha: 0.55 + Math.random() * 0.42,
      isCrystal,
      rotation: Math.random() * Math.PI * 2,
      spin: (Math.random() - 0.5) * 0.02,
      tilt: Math.random() * Math.PI * 2,
      tiltSpeed: 0.018 + Math.random() * 0.025,
    };
  }

  function initFlakes() {
    const count = Math.min(95, Math.max(40, Math.floor((width * height) / 14000)));
    flakes = [];
    for (let i = 0; i < count; i += 1) {
      flakes.push(createFlake(false));
    }
  }

  function drawCrystal(x, y, r, rotation, tilt, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.scale(Math.max(0.28, Math.abs(Math.cos(tilt))), 1);
    ctx.shadowColor = `rgba(90, 155, 225, ${alpha * 0.65})`;
    ctx.shadowBlur = 4;
    ctx.strokeStyle = `rgba(255, 255, 255, ${alpha})`;
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate(Math.PI / 3);
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.stroke();
    }
    ctx.restore();
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);
    if (!enabled) return;

    for (let i = 0; i < flakes.length; i += 1) {
      const f = flakes[i];
      f.wobble += f.wobbleSpeed;
      f.x += f.speedX + Math.sin(f.wobble) * 0.35;
      f.y += f.speedY;
      f.rotation += f.spin;
      f.tilt += f.tiltSpeed;

      if (f.y > height + 16) {
        flakes[i] = createFlake(true);
      } else if (f.x > width + 16) {
        f.x = -12;
      } else if (f.x < -16) {
        f.x = width + 12;
      }

      if (f.isCrystal) {
        drawCrystal(f.x, f.y, f.r, f.rotation, f.tilt, f.alpha);
      } else {
        ctx.save();
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.shadowColor = `rgba(90, 155, 225, ${f.alpha * 0.6})`;
        ctx.shadowBlur = 4;
        const grad = ctx.createRadialGradient(
          f.x - f.r * 0.3,
          f.y - f.r * 0.3,
          0.3,
          f.x,
          f.y,
          f.r
        );
        grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, f.alpha + 0.1)})`);
        grad.addColorStop(1, `rgba(220, 238, 255, ${f.alpha * 0.85})`);
        ctx.fillStyle = grad;
        ctx.fill();
        ctx.restore();
      }
    }

    animId = window.requestAnimationFrame(tick);
  }

  window.addEventListener('resize', () => {
    resize();
    initFlakes();
  });

  window.ChristmasSnow = {
    toggle() {
      enabled = !enabled;
      if (enabled) {
        if (!animId) animId = window.requestAnimationFrame(tick);
      } else {
        if (animId) {
          window.cancelAnimationFrame(animId);
          animId = null;
        }
        ctx.clearRect(0, 0, width, height);
      }
      return enabled;
    },
    isEnabled() {
      return enabled;
    },
  };

  resize();
  initFlakes();
  animId = window.requestAnimationFrame(tick);
})();

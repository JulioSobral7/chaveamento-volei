// Batalha de fogo: azul vem da esquerda, vermelho da direita, feitos de partículas.
(function () {
  const canvas = document.getElementById('batalha');
  const ctx = canvas.getContext('2d');
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');

  // Cada partícula reaproveita uma "mancha" pronta, o que é leve até em celular.
  function mancha(centro, borda) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d');
    const d = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    d.addColorStop(0, centro);
    d.addColorStop(0.45, borda);
    d.addColorStop(1, 'transparent');
    g.fillStyle = d;
    g.fillRect(0, 0, 64, 64);
    return c;
  }
  const lados = [
    { sentido: 1, fundo: ['#041238', '#0b3fb0'], manchas: [mancha('#b8f4ff', '#00b4ff'), mancha('#2f9bff', '#0a4dff')] },
    { sentido: -1, fundo: ['#320503', '#a3140c'], manchas: [mancha('#ffe14a', '#ff8a00'), mancha('#ff5a1f', '#f01000')] },
  ];

  let particulas = [];
  let frente = 0.5;
  let alvo = 0.5;
  let rodando = false;

  function soltar(lado, quantas, forca = 1) {
    const { width: w, height: h } = canvas;
    for (let i = 0; i < quantas; i++) {
      const { sentido, manchas } = lados[lado];
      particulas.push({
        x: frente * w - sentido * Math.random() * 30,
        y: Math.random() * (h + 80),
        vx: sentido * (1 + Math.random() * 6) * forca,
        vy: -(0.5 + Math.random() * 2.5),
        raio: (30 + Math.random() * 55) * Math.max(0.6, h / 700),
        vida: 1,
        perda: (0.012 + Math.random() * 0.022) / forca,
        imagem: manchas[Math.random() < 0.4 ? 0 : 1],
      });
    }
  }

  function quadro() {
    // Sai do laço quando o placar não está na tela.
    if (canvas.parentElement.hidden) { rodando = false; particulas = []; return; }
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    frente += (alvo - frente) * 0.08;
    const x = frente * w;

    ctx.globalCompositeOperation = 'source-over';
    lados.forEach((l, i) => {
      const d = ctx.createLinearGradient(i ? w : 0, 0, x, 0);
      d.addColorStop(0, l.fundo[0]);
      d.addColorStop(1, l.fundo[1]);
      ctx.fillStyle = d;
      ctx.fillRect(i ? x : 0, 0, i ? w - x : x, h);
    });

    const porQuadro = Math.ceil(h / 100);
    soltar(0, porQuadro);
    soltar(1, porQuadro);
    particulas = particulas.filter((p) => p.vida > 0);
    for (const p of particulas) {
      p.x += p.vx;
      p.y += p.vy + Math.sin((p.y + p.x) / 30);
      p.vida -= p.perda;
      const r = p.raio * Math.max(p.vida, 0);
      ctx.globalAlpha = Math.min(1, p.vida * 1.6) * 0.85;
      // Mais larga que alta, para virar uma língua de fogo deitada.
      ctx.drawImage(p.imagem, p.x - r * 2, p.y - r * 0.7, r * 4, r * 1.4);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(quadro);
  }

  window.Fogo = {
    // posicao: onde os dois fogos se encontram, de 0 (esquerda) a 1 (direita).
    mover(posicao) {
      alvo = posicao;
      if (semMovimento.matches) frente = posicao;
      if (!rodando) { rodando = true; frente = posicao; requestAnimationFrame(quadro); }
    },
    // Labareda do lado que acabou de pontuar.
    explodir(lado) { if (!semMovimento.matches && rodando) soltar(lado, 90, 2.2); },
  };
})();

// Duelo de energia: azul e vermelho se encontram em um raio que anda conforme o placar.
(function () {
  const canvas = document.getElementById('batalha');
  const ctx = canvas.getContext('2d');
  const semMovimento = matchMedia('(prefers-reduced-motion: reduce)');
  const CORES = ['#22a8ff', '#ff3b1f'];
  const TRECHOS = 16;

  // Três fios: o principal e dois mais finos em volta.
  const fios = [1, 2.2, 2.2].map((abertura) => ({ abertura, atual: [], destino: [] }));
  let faiscas = [];
  let frente = 0.5;
  let alvo = 0.5;
  let carga = 0; // sobe quando há ponto e vai baixando
  let espera = 0;
  let anterior;
  let rodando = false;
  let vitoria = null; // lado vencedor enquanto a tela de fim de jogo está aberta
  let explodiu = false;
  let ondas = [];

  function sortearFios() {
    for (const f of fios) {
      f.destino = Array.from({ length: TRECHOS + 1 }, () => (Math.random() - 0.5) * 30 * f.abertura);
      if (!f.atual.length) f.atual = f.destino.slice();
    }
  }

  function soltarFaiscas(lado, quantas) {
    const sentido = lado === 0 ? 1 : -1; // voam para o campo do adversário
    for (let i = 0; i < quantas; i++) {
      faiscas.push({
        x: frente * canvas.width,
        y: Math.random() * canvas.height,
        vx: sentido * (3 + Math.random() * 8),
        vy: (Math.random() - 0.5) * 6,
        vida: 1,
        cor: CORES[lado],
      });
    }
  }

  // Ondas de choque e estilhaços a partir do ponto em que o raio bate na borda.
  function explosao() {
    const x = frente * canvas.width;
    const y = canvas.height / 2;
    ondas = [0, 1, 2].map((i) => ({ x, y, raio: -i * 90, cor: i === 1 ? '#fff' : CORES[vitoria] }));
    for (let i = 0; i < 160; i++) {
      const angulo = Math.random() * Math.PI * 2;
      const forca = 4 + Math.random() * 16;
      faiscas.push({ x, y, vx: Math.cos(angulo) * forca, vy: Math.sin(angulo) * forca, vida: 1,
        cor: Math.random() < 0.25 ? '#ffd166' : CORES[vitoria] });
    }
    carga = 2.5;
    window.Som.impacto();
    canvas.parentElement.animate(
      [0, -22, 20, -16, 12, -8, 4, 0].map((d) => ({ transform: `translate(${d}px, ${-d / 2}px) scale(1.06)` })),
      { duration: 650 });
  }

  function tracar(pontos, x, h, deslocamento, largura, cor, brilho) {
    ctx.beginPath();
    pontos.forEach((dx, i) => ctx.lineTo(x + deslocamento + dx * (1 + carga), (i / TRECHOS) * h));
    ctx.lineWidth = largura;
    ctx.strokeStyle = cor;
    ctx.shadowColor = cor;
    ctx.shadowBlur = brilho;
    ctx.stroke();
  }

  function quadro(agora) {
    if (canvas.parentElement.hidden) { rodando = false; faiscas = []; ondas = []; vitoria = null; return; }
    // 1 passo = 1/60 s, para a velocidade ser a mesma em qualquer tela.
    const passo = agora && anterior ? Math.min((agora - anterior) / (1000 / 60), 3) : 1;
    anterior = agora;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (canvas.width !== w || canvas.height !== h) Object.assign(canvas, { width: w, height: h });
    // Na vitória o empurrão é mais forte.
    frente += (alvo - frente) * (1 - Math.pow(vitoria === null ? 0.975 : 0.93, passo));
    if (vitoria !== null && !explodiu && Math.abs(alvo - frente) < 0.02) { explodiu = true; explosao(); }
    carga *= Math.pow(0.95, passo);
    const x = frente * w;

    ctx.shadowBlur = 0;
    [['#041238', '#0b46c4'], ['#320503', '#b3160c']].forEach((fundo, i) => {
      const d = ctx.createLinearGradient(i ? w : 0, 0, x, 0);
      d.addColorStop(0, fundo[0]);
      d.addColorStop(1, fundo[1]);
      ctx.fillStyle = d;
      ctx.fillRect(i ? x : 0, 0, i ? w - x : x, h);
    });

    // O raio muda de forma poucas vezes por segundo e desliza entre uma forma e outra.
    espera -= passo;
    if (!semMovimento.matches && espera <= 0) { sortearFios(); espera = 7; }
    for (const f of fios) f.atual = f.atual.map((v, i) => v + (f.destino[i] - v) * Math.min(1, 0.3 * passo));

    ctx.lineJoin = 'round';
    tracar(fios[0].atual, x, h, -7, 10 + carga * 10, CORES[0], 30);
    tracar(fios[0].atual, x, h, 7, 10 + carga * 10, CORES[1], 30);
    tracar(fios[1].atual, x, h, -10, 2, '#9fe4ff', 12);
    tracar(fios[2].atual, x, h, 10, 2, '#ffc2a8', 12);
    tracar(fios[0].atual, x, h, 0, 4 + carga * 5, '#fff', 18);

    ondas = ondas.filter((o) => o.raio < Math.max(w, h) * 1.2);
    for (const o of ondas) {
      o.raio += 18 * passo;
      if (o.raio <= 0) continue;
      ctx.globalAlpha = Math.max(0, 1 - o.raio / (Math.max(w, h) * 1.2));
      ctx.strokeStyle = ctx.shadowColor = o.cor;
      ctx.shadowBlur = 30;
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(o.x, o.y, o.raio, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    ctx.shadowBlur = 8;
    ctx.lineWidth = 3;
    faiscas = faiscas.filter((f) => f.vida > 0);
    for (const f of faiscas) {
      f.x += f.vx * passo;
      f.y += f.vy * passo;
      f.vida -= 0.022 * passo;
      ctx.globalAlpha = Math.max(f.vida, 0);
      ctx.strokeStyle = ctx.shadowColor = f.cor;
      ctx.beginPath();
      ctx.moveTo(f.x, f.y);
      ctx.lineTo(f.x - f.vx * 3, f.y - f.vy * 3);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(quadro);
  }

  window.Raio = {
    // posicao: onde as duas energias se encontram, de 0 (esquerda) a 1 (direita).
    mover(posicao) {
      vitoria = null;
      ondas = [];
      alvo = posicao;
      if (semMovimento.matches) frente = posicao;
      if (!rodando) {
        rodando = true;
        frente = posicao;
        anterior = undefined;
        sortearFios();
        requestAnimationFrame(quadro);
      }
    },
    // Empurra o raio até a borda do perdedor; a explosão acontece quando ele chega.
    vencer(lado) {
      const borda = lado === 0 ? 0.98 : 0.02;
      if (vitoria === lado) return;
      this.mover(rodando ? alvo : 0.5);
      alvo = borda;
      vitoria = lado;
      explodiu = false;
      if (semMovimento.matches) { frente = borda; explodiu = true; }
    },
    // Descarga do lado que acabou de pontuar.
    explodir(lado) {
      if (semMovimento.matches || !rodando) return;
      carga = 1;
      soltarFaiscas(lado, 45);
    },
  };
})();

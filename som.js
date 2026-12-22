// Efeitos sonoros: o do ponto vem de ponto.mp3; os demais são criados na hora.
(function () {
  const botao = document.getElementById('som');
  let ligado = true;
  try { ligado = localStorage.getItem('volei-som') !== 'nao'; } catch { /* sem armazenamento */ }
  let ctx;
  const audioPonto = new Audio('ponto.mp3');
  audioPonto.preload = 'auto';

  function tocar(freq, inicio, duracao, tipo = 'square', volume = 0.12, fim = freq) {
    if (!ligado) return;
    const Contexto = window.AudioContext || window.webkitAudioContext;
    if (!Contexto) return;
    ctx = ctx || new Contexto();
    ctx.resume();
    const t = ctx.currentTime + inicio;
    const osc = ctx.createOscillator();
    const ganho = ctx.createGain();
    osc.type = tipo;
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(fim, t + duracao);
    ganho.gain.setValueAtTime(volume, t);
    ganho.gain.exponentialRampToValueAtTime(0.001, t + duracao);
    osc.connect(ganho).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duracao);
  }

  function rotulo() {
    botao.textContent = ligado ? '🔊' : '🔇';
    botao.ariaLabel = ligado ? 'Desligar o som' : 'Ligar o som';
  }
  botao.onclick = () => {
    ligado = !ligado;
    if (!ligado) audioPonto.pause();
    try { localStorage.setItem('volei-som', ligado ? 'sim' : 'nao'); } catch { /* segue */ }
    rotulo();
    window.Som.toque();
  };
  rotulo();

  window.Som = {
    toque() { tocar(520, 0, 0.09, 'triangle', 0.2, 780); },
    sorteio() { tocar(659, 0, 0.5, 'sine', 0.12); tocar(988, 0.12, 0.7, 'sine', 0.1); },
    // Toca o trecho de ponto.mp3; um novo ponto reinicia o áudio em vez de sobrepor.
    ponto() {
      if (!ligado) return;
      audioPonto.currentTime = 0;
      audioPonto.play().catch(() => { /* navegador bloqueou ou não carregou */ });
    },
    apito() { [0, 0.28].forEach((t) => { tocar(2300, t, 0.22); tocar(2350, t, 0.22); }); },
    // Estrondo grave. A onda triangular ajuda a ser ouvido em alto-falante de celular.
    impacto() {
      tocar(150, 0, 0.9, 'sine', 0.45, 35);
      tocar(260, 0, 0.45, 'triangle', 0.3, 50);
      tocar(90, 0.08, 0.7, 'square', 0.06, 30);
    },
    vitoria() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tocar(f, i * 0.14, i === 5 ? 0.6 : 0.14)); },
  };
})();

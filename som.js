// Efeitos sonoros criados na hora, sem arquivos de áudio.
(function () {
  const botao = document.getElementById('som');
  let ligado = true;
  try { ligado = localStorage.getItem('volei-som') !== 'nao'; } catch { /* sem armazenamento */ }
  let ctx;

  function tocar(freq, inicio, duracao, tipo = 'square', volume = 0.12, fim = freq) {
    if (!ligado) return;
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    ctx = ctx || new Audio();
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
    try { localStorage.setItem('volei-som', ligado ? 'sim' : 'nao'); } catch { /* segue */ }
    rotulo();
    window.Som.toque();
  };
  rotulo();

  window.Som = {
    toque() { tocar(520, 0, 0.09, 'triangle', 0.2, 780); },
    sorteio() { [392, 494, 587, 784].forEach((f, i) => tocar(f, i * 0.08, 0.12, 'triangle', 0.2)); },
    // Cada lado tem um tom: azul mais agudo, vermelho mais grave. Seguido da descarga do raio.
    ponto(lado) {
      tocar(lado === 0 ? 660 : 440, 0, 0.18, 'square', 0.12, lado === 0 ? 1320 : 880);
      tocar(1800, 0.05, 0.22, 'sawtooth', 0.05, 90);
    },
    apito() { [0, 0.28].forEach((t) => { tocar(2300, t, 0.22); tocar(2350, t, 0.22); }); },
    vitoria() { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tocar(f, i * 0.14, i === 5 ? 0.6 : 0.14)); },
  };
})();

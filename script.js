const V = window.Volei;
const $ = (id) => document.getElementById(id);
const CHAVE_SALVA = 'volei-areia';

let estado = { tela: 'jogadores', nomes: '', times: [], rodadas: [], supers: [], escolhas: [], k: 0, tamanho: 4, meta: 15, atual: null };
try {
  estado = { ...estado, ...JSON.parse(localStorage.getItem(CHAVE_SALVA)) };
} catch { /* sem dados salvos ou armazenamento bloqueado */ }

// Torneios salvos no formato antigo (eliminatória) são descartados; os times ficam.
if (estado.rodadas.flat().some((p) => 'folga' in p)) {
  Object.assign(estado, { rodadas: [], atual: null, tela: 'times' });
}

function salvar() {
  try { localStorage.setItem(CHAVE_SALVA, JSON.stringify(estado)); } catch { /* segue sem salvar */ }
}

// Cria elementos usando texto puro, para nomes nunca virarem HTML.
function el(tag, props = {}, ...filhos) {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos);
  return e;
}

function mostrar(tela) {
  estado.tela = tela;
  document.body.dataset.tela = tela;
  salvar();
  for (const t of ['jogadores', 'escolha', 'times', 'chave', 'placar']) $('tela-' + t).hidden = t !== tela;
  ({ jogadores: telaJogadores, escolha: telaEscolha, times: telaTimes, chave: telaChave, placar: telaPlacar })[tela]();
}

function telaJogadores() {
  $('nomes').value = estado.nomes;
  $('tamanho').value = estado.tamanho;
  atualizarContagem();
}

function atualizarContagem() {
  const nomes = V.lerJogadores($('nomes').value);
  $('campo-supers').hidden = nomes.length === 0;
  $('supers').replaceChildren(...[...new Set(nomes)].map((nome) => el('label', {},
    el('input', { type: 'checkbox', checked: estado.supers.includes(nome),
      onchange(e) {
        estado.supers = estado.supers.filter((s) => s !== nome);
        if (e.target.checked) estado.supers.push(nome);
        salvar();
        atualizarBotao(nomes);
      } }),
    ' ' + nome)));
  atualizarBotao(nomes);
}

// Times de 4 usam o maior número de times possível; times de 5, o menor.
const quantidadeDeTimes = (opcoes) => (estado.tamanho === 4 ? opcoes.at(-1) : opcoes[0]);

function opcoesPara(nomes) {
  const fortes = nomes.filter((n) => estado.supers.includes(n)).length;
  return V.opcoesDeTimes(nomes.length).filter((k) => k >= fortes);
}

function atualizarBotao(nomes) {
  const fortes = nomes.filter((n) => estado.supers.includes(n)).length;
  const porTamanho = V.opcoesDeTimes(nomes.length);
  const opcoes = porTamanho.filter((k) => k >= fortes);
  const repetido = nomes.find((n, i) => nomes.indexOf(n) !== i);
  $('sortear').disabled = $('escolher').disabled = opcoes.length === 0 || Boolean(repetido);
  let problema = '';
  if (repetido) problema = `Nome repetido: ${repetido}. Diferencie, por exemplo com o sobrenome.`;
  else if (!porTamanho.length) problema = 'Não dá para formar pelo menos 2 times de 4 ou 5.';
  else if (!opcoes.length) problema = `Cabem no máximo ${porTamanho.at(-1)} super jogadores.`;
  if (!problema) {
    // Divide o mais igualmente possível; quando não fecha, alguns times ficam com 4 e outros com 5.
    const k = quantidadeDeTimes(opcoes);
    const tamanhos = Array.from({ length: k }, (_, i) => Math.floor(nomes.length / k) + (i < nomes.length % k ? 1 : 0));
    problema = `Serão ${k} times, com ${tamanhos.join(', ')} jogadores.`;
  }
  $('contagem').textContent = `${nomes.length} jogador(es), ${fortes} super. ${problema}`;
}

function sortear() {
  const nomes = V.lerJogadores(estado.nomes);
  const k = quantidadeDeTimes(opcoesPara(nomes));
  estado.times = V.sortearTimes(nomes, estado.supers, k);
  window.Som.sorteio();
  mostrar('times');
}

function telaEscolha() {
  const nomes = V.lerJogadores(estado.nomes);
  const { k, escolhas, supers } = estado;
  const acabou = escolhas.length === nomes.length;
  const vez = escolhas.length % k;
  const rotulo = (n) => (supers.includes(n) ? `${n} (super)` : n);
  $('vez').textContent = acabou ? 'Times completos'
    : `Vez do Time ${vez + 1} (faltam ${nomes.length - escolhas.length})`;
  $('disponiveis').replaceChildren(...nomes.filter((n) => !escolhas.includes(n)).map((n) => el('button', {
    textContent: rotulo(n),
    disabled: !V.podeEscolher(nomes, supers, k, escolhas, n),
    onclick() { estado.escolhas.push(n); window.Som.toque(); mostrar('escolha'); } })));
  $('escolhidos').replaceChildren(...V.montarEscolhidos(k, escolhas).map((t, i) => el('div',
    { className: 'cartao' + (!acabou && i === vez ? ' da-vez' : '') },
    el('strong', { textContent: t.nome }),
    ...t.jogadores.map((j) => el('div', { textContent: rotulo(j) })))));
  $('revisar').hidden = !acabou;
  $('desfazer').disabled = escolhas.length === 0;
}

function telaTimes() {
  $('erro-times').textContent = '';
  $('meta').value = estado.meta;
  $('times').replaceChildren(...estado.times.map((t, n) => {
    const boxJogador = (nome, i) => {
      const box = el('div', { className: 'jogador', onpointerdown: arrastar,
        textContent: estado.supers.includes(nome) ? `${nome} (super)` : nome });
      Object.assign(box.dataset, { t: n, i });
      return box;
    };
    const cartao = el('div', { className: 'cartao' },
      el('input', { value: t.nome, ariaLabel: 'Nome do time', oninput(e) { t.nome = e.target.value; salvar(); } }),
      ...t.jogadores.map(boxJogador));
    cartao.dataset.t = n;
    return cartao;
  }));
}

// Usa eventos de ponteiro porque o "arrastar e soltar" nativo falha em telas de toque.
function arrastar(inicio) {
  if (inicio.button !== 0) return;
  inicio.preventDefault();
  const box = inicio.currentTarget;
  let alvo = null;
  const mover = (e) => {
    if (e.pointerId !== inicio.pointerId) return;
    box.classList.add('arrastando');
    box.style.transform = `translate(${e.clientX - inicio.clientX}px, ${e.clientY - inicio.clientY}px)`;
    const sob = document.elementFromPoint(e.clientX, e.clientY);
    alvo?.classList.remove('alvo');
    alvo = sob?.closest('#times .jogador') || sob?.closest('#times .cartao') || null;
    if (alvo === box) alvo = null;
    alvo?.classList.add('alvo');
  };
  const soltar = (e) => {
    if (e.pointerId !== inicio.pointerId) return;
    removeEventListener('pointermove', mover);
    removeEventListener('pointerup', soltar);
    removeEventListener('pointercancel', soltar);
    box.classList.remove('arrastando');
    box.style.transform = '';
    alvo?.classList.remove('alvo');
    if (!alvo || e.type === 'pointercancel') return;
    const posicao = (x) => ({ t: Number(x.dataset.t), i: x.dataset.i === undefined ? null : Number(x.dataset.i) });
    const erro = V.trocar(estado.times, estado.supers, posicao(box), posicao(alvo));
    salvar();
    telaTimes();
    $('erro-times').textContent = erro || '';
  };
  addEventListener('pointermove', mover);
  addEventListener('pointerup', soltar);
  addEventListener('pointercancel', soltar);
}

function gerar() {
  const errado = estado.times.find((t) => t.jogadores.length < 4 || t.jogadores.length > 5);
  if (errado) {
    $('erro-times').textContent = `${errado.nome} está com ${errado.jogadores.length} jogador(es).`;
    return;
  }
  const duplo = estado.times.find((t) => t.jogadores.filter((j) => estado.supers.includes(j)).length > 1);
  if (duplo) {
    $('erro-times').textContent = `${duplo.nome} está com mais de um super jogador.`;
    return;
  }
  estado.meta = Number($('meta').value);
  estado.rodadas = V.gerarTabela(estado.times.length);
  mostrar('chave');
}

const nomeDoTime = (i) => estado.times[i].nome || `Time ${i + 1}`;

function cartaoPartida(p, r, i) {
  const cartao = el('div', { className: 'cartao' });
  p.times.forEach((t, lado) => {
    cartao.append(el('div', { className: 'lado' + (p.vencedor === lado ? ' venceu' : '') },
      el('span', { textContent: nomeDoTime(t) }),
      el('span', { textContent: p.pontos[lado] })),
    el('small', { textContent: estado.times[t].jogadores.join(', ') }));
  });
  const corrigir = p.vencedor !== null;
  cartao.append(el('button', { textContent: corrigir ? 'Corrigir' : 'Marcar placar',
    className: corrigir ? 'secundario' : '',
    onclick() { p.vencedor = null; estado.atual = [r, i]; mostrar('placar'); } }));
  return cartao;
}

function telaChave() {
  $('chave').replaceChildren(...estado.rodadas.map((rodada, r) => el('div', { className: 'rodada' },
    el('h2', { textContent: `Rodada ${r + 1}` }),
    ...rodada.map((p, i) => cartaoPartida(p, r, i)))));

  const k = estado.times.length;
  const linha = (tag, valores) => el('tr', {}, ...valores.map((v) => el(tag, { textContent: v })));
  $('tabela').replaceChildren(linha('th', ['#', 'Time', 'Jogos', 'Vitórias', 'Saldo']),
    ...V.classificacao(k, estado.rodadas).map((l, i) =>
      linha('td', [i + 1, nomeDoTime(l.t), l.jogos, l.vitorias, l.pro - l.contra])));

  const primeiros = V.campeoes(k, estado.rodadas);
  $('campeao').hidden = primeiros.length === 0;
  if (primeiros.length) {
    $('campeao').replaceChildren(primeiros.length > 1 ? 'Empate em 1º lugar' : '🏆 Campeão',
      el('strong', { textContent: primeiros.map(nomeDoTime).join(' e ') }),
      primeiros.length > 1 ? '' : estado.times[primeiros[0]].jogadores.join(', '));
  }
}

// Número que "pula" e um +1 subindo, a cada ponto marcado.
function animarPonto(painel) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  painel.querySelector('.pontos').animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }],
    { duration: 350, easing: 'ease-out' });
  // A tela inteira treme e o lado que pontuou dá um clarão.
  $('tela-placar').animate(
    [0, -14, 12, -8, 5, 0].map((x) => ({ transform: `translateX(${x}px) scale(1.03)` })), { duration: 350 });
  painel.animate([{ filter: 'brightness(2.2)' }, { filter: 'brightness(1)' }], { duration: 450, easing: 'ease-out' });
  const voa = el('span', { className: 'voa', textContent: '+1' });
  painel.append(voa);
  voa.animate([{ transform: 'translate(-50%, 0)', opacity: 1 }, { transform: 'translate(-50%, -160px)', opacity: 0 }],
    { duration: 700, easing: 'ease-out' }).onfinish = () => voa.remove();
}

// Atualiza os painéis sem recriá-los, para a frente de energia se mover de forma contínua.
function telaPlacar() {
  const [r, i] = estado.atual;
  const p = estado.rodadas[r][i];
  const vencedor = V.ladoVencedor(p.pontos, estado.meta);
  $('info').textContent = `Rodada ${r + 1}: até ${estado.meta}, com 2 pontos de vantagem`;
  // Empate fica no meio; a vantagem empurra a frente para o lado de quem está atrás.
  const avanco = 50 + (p.pontos[0] - p.pontos[1]) / estado.meta * 50;
  window.Raio.mover(Math.min(95, Math.max(5, avanco)) / 100);
  document.querySelectorAll('.lado-placar').forEach((painel, lado) => {
    const parte = (classe) => painel.querySelector('.' + classe);
    parte('nome').textContent = nomeDoTime(p.times[lado]);
    parte('pontos').textContent = p.pontos[lado];
    painel.classList.toggle('venceu', vencedor === lado);
    parte('mais').disabled = vencedor !== null;
    parte('mais').ariaLabel = `Ponto para ${nomeDoTime(p.times[lado])}`;
    parte('mais').onclick = () => { p.pontos[lado]++; mostrar('placar'); animarPonto(painel); window.Raio.explodir(lado);
      window.Som.ponto();
      if (V.ladoVencedor(p.pontos, estado.meta) !== null) window.Som.apito();
    };
    parte('menos').disabled = p.pontos[lado] === 0;
    parte('menos').onclick = () => { p.pontos[lado]--; mostrar('placar'); };
  });
  $('aviso').textContent = vencedor !== null
    ? `Fim de jogo: ${nomeDoTime(p.times[vencedor])} venceu!` : '';
  $('confirmar').hidden = vencedor === null;
}

$('nomes').oninput = () => { estado.nomes = $('nomes').value; salvar(); atualizarContagem(); };
$('sortear').onclick = sortear;
$('tamanho').onchange = () => {
  estado.tamanho = Number($('tamanho').value);
  salvar();
  atualizarContagem();
};
$('escolher').onclick = () => {
  estado.k = quantidadeDeTimes(opcoesPara(V.lerJogadores(estado.nomes)));
  estado.escolhas = [];
  mostrar('escolha');
};
$('desfazer').onclick = () => { estado.escolhas.pop(); mostrar('escolha'); };
$('cancelar').onclick = () => mostrar('jogadores');
$('revisar').onclick = () => {
  estado.times = V.montarEscolhidos(estado.k, estado.escolhas);
  mostrar('times');
};
$('resortear').onclick = () => {
  const k = estado.times.length;
  const nomes = V.lerJogadores(estado.nomes);
  estado.times = V.sortearTimes(nomes, estado.supers, k);
  window.Som.sorteio();
  mostrar('times');
};
$('voltar').onclick = () => mostrar('jogadores');
$('gerar').onclick = gerar;
$('fechar').onclick = () => mostrar('chave');
$('confirmar').onclick = () => {
  const [r, i] = estado.atual;
  V.confirmarVencedor(estado.rodadas[r][i], estado.meta);
  if (V.campeoes(estado.times.length, estado.rodadas).length) window.Som.vitoria();
  mostrar('chave');
};
$('novo').onclick = () => {
  if (!confirm('Apagar o torneio atual? A lista de nomes será mantida.')) return;
  estado.times = [];
  estado.rodadas = [];
  estado.atual = null;
  mostrar('jogadores');
};

mostrar(estado.tela);

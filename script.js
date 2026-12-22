const V = window.Volei;
const $ = (id) => document.getElementById(id);
const CHAVE_SALVA = 'volei-areia';

let estado = { tela: 'jogadores', nomes: '', times: [], rodadas: [], supers: [], escolhas: [], k: 0, meta: 15, atual: null };
try {
  estado = { ...estado, ...JSON.parse(localStorage.getItem(CHAVE_SALVA)) };
} catch { /* sem dados salvos ou armazenamento bloqueado */ }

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
  salvar();
  for (const t of ['jogadores', 'escolha', 'times', 'chave', 'placar']) $('tela-' + t).hidden = t !== tela;
  ({ jogadores: telaJogadores, escolha: telaEscolha, times: telaTimes, chave: telaChave, placar: telaPlacar })[tela]();
}

function telaJogadores() {
  $('nomes').value = estado.nomes;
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

function atualizarBotao(nomes) {
  const fortes = nomes.filter((n) => estado.supers.includes(n)).length;
  const porTamanho = V.opcoesDeTimes(nomes.length);
  const opcoes = porTamanho.filter((k) => k >= fortes);
  const repetido = nomes.find((n, i) => nomes.indexOf(n) !== i);
  const anterior = Number($('qtd').value);
  $('qtd').replaceChildren(...opcoes.map((k) => el('option', { textContent: k })));
  if (opcoes.includes(anterior)) $('qtd').value = anterior;
  $('campo-qtd').hidden = opcoes.length < 2;
  $('sortear').disabled = $('escolher').disabled = opcoes.length === 0 || Boolean(repetido);
  let problema = '';
  if (repetido) problema = `Nome repetido: ${repetido}. Diferencie, por exemplo com o sobrenome.`;
  else if (!porTamanho.length) problema = 'Não dá para formar pelo menos 2 times de 4 ou 5.';
  else if (!opcoes.length) problema = `Cabem no máximo ${porTamanho.at(-1)} super jogadores.`;
  $('contagem').textContent = `${nomes.length} jogador(es), ${fortes} super. ${problema}`;
}

function sortear() {
  const nomes = V.lerJogadores(estado.nomes);
  const k = Number($('qtd').value);
  estado.times = V.sortearTimes(nomes, estado.supers, k);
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
    onclick() { estado.escolhas.push(n); mostrar('escolha'); } })));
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
  estado.rodadas = V.gerarChave(estado.times.length);
  mostrar('chave');
}

const nomeDoTime = (i) => (i === null ? 'A definir' : estado.times[i].nome || `Time ${i + 1}`);

function nomeDaRodada(r) {
  const faltam = estado.rodadas.length - r;
  return ['Final', 'Semifinal', 'Quartas de final'][faltam - 1] || `Rodada ${r + 1}`;
}

function cartaoPartida(p, r, i) {
  const cartao = el('div', { className: 'cartao' });
  p.times.forEach((t, lado) => {
    if (p.folga && t === null) return;
    cartao.append(el('div', { className: 'lado' + (p.vencedor === lado ? ' venceu' : '') },
      el('span', { textContent: nomeDoTime(t) }),
      el('span', { textContent: p.folga ? '' : p.pontos[lado] })));
    if (t !== null) cartao.append(el('small', { textContent: estado.times[t].jogadores.join(', ') }));
  });
  const abrir = () => { estado.atual = [r, i]; mostrar('placar'); };
  if (p.folga) {
    cartao.append(el('small', { textContent: 'Folga: avança direto' }));
  } else if (p.vencedor === null && !p.times.includes(null)) {
    cartao.append(el('button', { textContent: 'Marcar placar', onclick: abrir }));
  } else if (V.podeReabrir(estado.rodadas, r, i)) {
    cartao.append(el('button', { textContent: 'Corrigir', className: 'secundario',
      onclick() { V.reabrir(estado.rodadas, r, i); abrir(); } }));
  }
  return cartao;
}

function telaChave() {
  $('chave').replaceChildren(...estado.rodadas.map((rodada, r) => el('div', { className: 'rodada' },
    el('h2', { textContent: nomeDaRodada(r) }),
    ...rodada.map((p, i) => cartaoPartida(p, r, i)))));
  const final = estado.rodadas.at(-1)[0];
  $('campeao').hidden = final.vencedor === null;
  if (final.vencedor !== null) {
    const t = final.times[final.vencedor];
    $('campeao').replaceChildren('🏆 Campeão', el('strong', { textContent: nomeDoTime(t) }),
      estado.times[t].jogadores.join(', '));
  }
}

function telaPlacar() {
  const [r, i] = estado.atual;
  const p = estado.rodadas[r][i];
  const vencedor = V.ladoVencedor(p.pontos, estado.meta);
  $('info').textContent = `${nomeDaRodada(r)}: até ${estado.meta}, com 2 pontos de vantagem`;
  $('placar').replaceChildren(...p.times.map((t, lado) => el('div', { className: 'cartao' },
    el('div', { textContent: nomeDoTime(t) }),
    el('div', { className: 'pontos', textContent: p.pontos[lado] }),
    el('button', { textContent: '+1', className: 'mais', disabled: vencedor !== null,
      onclick() { p.pontos[lado]++; mostrar('placar'); } }),
    el('button', { textContent: '-1', className: 'secundario', disabled: p.pontos[lado] === 0,
      onclick() { p.pontos[lado]--; mostrar('placar'); } }))));
  $('aviso').textContent = vencedor !== null
    ? `Fim de jogo: ${nomeDoTime(p.times[vencedor])} venceu!` : '';
  $('confirmar').hidden = vencedor === null;
}

$('nomes').oninput = () => { estado.nomes = $('nomes').value; salvar(); atualizarContagem(); };
$('sortear').onclick = sortear;
$('escolher').onclick = () => {
  estado.k = Number($('qtd').value);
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
  mostrar('times');
};
$('voltar').onclick = () => mostrar('jogadores');
$('gerar').onclick = gerar;
$('fechar').onclick = () => mostrar('chave');
$('confirmar').onclick = () => {
  V.confirmarVencedor(estado.rodadas, ...estado.atual, estado.meta);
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

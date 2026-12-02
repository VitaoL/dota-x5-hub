/**
 * Banco de frases da zoeira. O número/fato vem calculado em zoeira.ts;
 * daqui sai só a piada, sorteada por jogador e por dia.
 * Quer mudar ou acrescentar? É só editar as listas (sem números nas piadas,
 * pra nunca ficar errado).
 */

export type Categoria =
  | "diaUtil"
  | "fimDeSemana"
  | "hoje"
  | "derrotas"
  | "madrugada"
  | "horas"
  | "winrate"
  | "mortes"
  | "sumiu"
  | "casual"
  | "normal";

export const FRASES: Record<Categoria, string[]> = {
  /** Muitas partidas num dia de semana (segunda a sexta). */
  diaUtil: [
    "Tá trabalhando bem, hein KKKK 💼",
    "O home office tá rendendo, só não sei pra quem 🏠",
    "O chefe acha que a VPN caiu de novo 🫣",
    "Reunião de alinhamento marcada no Roshan 📅",
    "Bateu o ponto no Dota e esqueceu de sair 🕘",
    "A planilha ficou aberta, o Dota ficou maximizado 📊",
    "\"Tô em call\". A call: Discord da PT 🎧",
    "A PLR desse ano vai sair em MMR 💸",
    "Produtividade recorde… no servidor da Valve 📈",
    "O RH quer saber onde você estava 🕵️",
    "CLT de dia, Imortal de dia também 😎",
    "Colocou o status \"ausente\" e foi pra lane 🟡",
    "Entregou zero tarefas e várias torres 🗂️",
    "O Teams tá verde mas a cabeça tá no mid 🟢",
    "Daqui a pouco pede adicional de insalubridade 🧯",
  ],

  /** Muitas partidas num sábado ou domingo. */
  fimDeSemana: [
    "A família ainda lembra de você? 👀",
    "Churrasco? Não, obrigado, tô na fila da ranqueada 🍖",
    "Sol lá fora e ele no escuro farmando 🌞",
    "Fim de semana é pra descansar… da vida real 🛋️",
    "A namorada mandou mensagem de tarde, ele viu de madrugada 📵",
    "Passeio no parque? Só se for na selva do mapa 🌳",
    "Saiu do quarto só pra pegar água e voltou 🚰",
    "O cachorro já esqueceu a cara dele 🐶",
    "Sábado de balada: balada de teamfight 🪩",
    "Os vizinhos acham que ele viajou ✈️",
    "Fim de semana ON, vida social OFF 🔌",
    "Pediu delivery sem levantar da cadeira 🍕",
    "Feriado prolongado da sociabilidade 📆",
    "A mãe ligou e ele respondeu \"só mais uma\" 📞",
    "Tocar grama tá fora do patch atual 🌱",
  ],

  /** Muitas partidas hoje. */
  hoje: [
    "O chefe tá sabendo? 🫣",
    "E o dia nem acabou ainda ⏳",
    "Alguém liga pra ver se ele tá vivo ☎️",
    "Já pode mudar o cargo pra Dota em tempo integral 🕰️",
    "O café já foi trocado por energético ⚡",
    "Hoje é dia de fazer história (ou de chorar) 📜",
    "Tá batendo a meta diária de partidas 🎯",
    "Dia de folga? Não, dia de fila 🧍",
    "Ninguém viu ele almoçar hoje 🍽️",
    "Tá tentando zerar o Dota hoje 🏁",
    "Hoje ele acordou com fome de MMR 🍔",
    "O mouse já pediu férias 🖱️",
    "Se continuar assim vira maratona 🏃",
    "O dia rendeu… só não pro trabalho 💼",
    "\"Mais uma e vou dormir\" (mentira) 😴",
  ],

  /** Sequência grande de derrotas. */
  derrotas: [
    "Chegou a desinstalar ou só chorou? 📉",
    "O MMR tá descendo de tobogã 🛝",
    "Projeto filantropia: doando MMR pra comunidade 🎁",
    "Já pensou em mudar de hobby? Crochê é ótimo 🧶",
    "O teclado tá pedindo socorro ⌨️",
    "Culpa do suporte, com certeza 🙄",
    "Ladeira abaixo e sem freio 🚲",
    "A Valve mandou um abraço solidário 🤗",
    "Tilt nível chaleira apitando 🫖",
    "\"Só mais uma pra recuperar\". Não recuperou 🔁",
    "Precisa de um abraço e de um coach 🫂",
    "Perdeu mais que time rebaixado ⚽",
    "O botão de buscar partida devia ter cooldown ⏱️",
    "Respira, bebe água e não clica em Jogar 💧",
    "Até o creep ficou com pena 🥲",
  ],

  /** Partidas entre 1h e 5h da manhã. */
  madrugada: [
    "Dormir é pra fraco 🦉",
    "Coruja oficial da galera 🦉",
    "O sol nasceu e ele ainda tava no mid 🌅",
    "Olheira patrocinada pela Valve 👁️",
    "Fila de madrugada só tem russo e ele 🐻",
    "A essa hora até o Roshan tá dormindo 💤",
    "Amanhã vai trabalhar de óculos escuros 🕶️",
    "O despertador e o Dota se cruzaram no corredor ⏰",
    "Insônia ou vício? Os dois 🌙",
    "Vampiro do Dota: só aparece no escuro 🧛",
    "A tela é a única luz acesa da casa 💡",
    "\"Hoje eu durmo cedo\", disse ele, mentindo 🤥",
    "Café da manhã servido no lobby ☕",
    "O galo cantou e ele deu GG 🐓",
    "Amanhã a produtividade vai ser zero, de novo 🥱",
  ],

  /** Muitas horas jogadas no período. */
  horas: [
    "Isso já é emprego de meio período ⏰",
    "Dava pra ter aprendido inglês nesse tempo 📚",
    "Carteira assinada pela Valve 🖋️",
    "Dava pra maratonar umas três séries inteiras 📺",
    "Já pode pedir vale-refeição pra Valve 🍱",
    "A cadeira já tem o formato das costas 🪑",
    "Hora extra sem remuneração 💼",
    "O relógio de ponto do Dota não para ⏲️",
    "Isso é dedicação ou pedido de ajuda? 🆘",
    "Tempo de tela digno de recorde mundial 🏆",
    "Dava pra ter tirado a habilitação nesse tempo 🚗",
    "A conta de luz agradece 💡",
    "Mais horas de Dota que de sono 😪",
    "Investimento de tempo com retorno duvidoso 📉",
    "A Steam já considera ele móvel da casa 🛋️",
  ],

  /** Taxa de vitória alta no mês. */
  winrate: [
    "Comprou a conta ou achou um carregador? 🤨",
    "Tá iluminado, tá on fire 🔥",
    "Ligaram o monitor dele essa semana 🖥️",
    "Alguém confere se não é smurf 🕵️",
    "Ou é bom, ou tá jogando contra bot 🤖",
    "Pediu pra Valve o modo fácil? 🎮",
    "Tá mais quente que ult de Phoenix ☀️",
    "Tá carregando a PT nas costas 🎒",
    "Até o próprio time desconfia 🤔",
    "Mão abençoada, teclado ungido 🙏",
    "Diz que é sorte, mas a gente sabe que é tryhard 💪",
    "Assim fica difícil zoar, hein 😒",
    "Daqui a pouco vira coach da galera 🧢",
    "Joga com dois monitores e um terceiro olho 👁️",
    "Pode parar de humilhar os pubs 😤",
  ],

  /** Média alta de mortes por partida. */
  mortes: [
    "Turista da fonte 🪦",
    "Passa mais tempo esperando nascer que jogando ⏳",
    "O inimigo agradece o ouro grátis 💰",
    "Feed com sabor de quem tá tentando 🍲",
    "O botão de buyback já tá gasto 🔘",
    "Morreu tanto que virou fantasminha 👻",
    "Patrocinador oficial do placar adversário 📋",
    "Corre pro inimigo como se fosse abraço 🤗",
    "A fonte já tem o nome dele gravado 🏛️",
    "Vida curta, tela cinza longa ⚫",
    "Kamikaze de carteirinha 🪂",
    "Deu mais ouro que agiota 💸",
    "Cartão fidelidade do cemitério 💳",
    "Vê herói inimigo e vai cumprimentar 👋",
    "Morrer é só o começo… de novo e de novo 🔁",
  ],

  /** Nenhuma partida no período. */
  sumiu: [
    "Virou CLT exemplar? 👻",
    "Casou, né? 💍",
    "Alguém liga pra ele 📞",
    "Desinstalou e ninguém avisou a gente 🗑️",
    "Tá jogando escondido na smurf, confessa 🕶️",
    "Foi comprar pão e não voltou 🥖",
    "Tá vivo? Pisca duas vezes 👀",
    "Trocou o Dota por LoL? Traição 😱",
    "Foi tocar grama e gostou 🌱",
    "A conta tá pegando poeira 🕸️",
    "Aposentou e não avisou ninguém 🧓",
    "Sumiu igual Roshan depois do Aegis 🐉",
    "Desaparecido em ação. Recompensa: um Aegis 🛡️",
    "Achou uma vida? Conta pra gente como é 🤔",
    "Tá dando ghosting na galera 👻",
  ],

  /** Pouquíssimas partidas no período. */
  casual: [
    "Jogador de fim de ano ☕",
    "Entrou só pra matar a saudade 🥲",
    "Joga Dota igual visita: rapidinho 🚪",
    "Tá fazendo dieta de Dota 🥗",
    "Abriu, jogou, chorou, fechou 🫠",
    "Tem vida social, que inveja 😒",
    "Turista no mapa do Dota 📸",
    "Partidinha só pra não perder o costume 🍵",
    "Joga mais paciência que Dota 🃏",
    "Dota homeopático: gotinhas por mês 💧",
    "Lembrou a senha da Steam, parabéns 🔑",
    "Modo econômico ativado 🔋",
    "O Dota manda lembranças 💌",
    "Respeitando a saúde mental, né 🧘",
    "A Steam até mandou e-mail de saudade 📧",
  ],

  /** Nada de especial: nem muito, nem pouco. */
  normal: [
    "Normal demais, sem graça nenhuma 😐",
    "Nem pra dar uma zoada, hein 🙄",
    "Equilíbrio perfeito da Valve ⚖️",
    "Ganha uma pra não chorar, perde outra pra não ficar soberbo 🎭",
    "Jogador bege 🟫",
    "Mediano com orgulho 🥈",
    "Nada pra ver aqui, circulando 🚶",
    "Estável igual salário mínimo 💵",
    "O algoritmo da zoeira não achou nada 🤖",
    "Até as estatísticas bocejaram 🥱",
    "Jogando pra cumprir tabela 📋",
    "Morno igual café esquecido ☕",
    "Nem herói, nem vilão: figurante 🎬",
    "Tão discreto que ninguém viu ele jogar 🫥",
    "Médio-médio, nota cinco 📝",
  ],
};

/** Título do top 3 na página inicial (troca todo dia). */
export const TITULOS: string[] = [
  "Dia de home office? 🏠💻",
  "Quem tá trabalhando de verdade? 💼",
  "Ranking dos CLTs do Dota 🎮",
  "Reunião? Só se for no Roshan 📅",
  "O chefe não pode ver essa lista 🤫",
  "Produtividade (no Dota) em alta 📈",
  "Quem bateu ponto na Steam 🕘",
  "Os viciados da semana 🎧",
  "Tocar grama? Nunca ouvi falar 🌱",
  "Funcionários do mês da Valve 🏅",
  "Pódio do sedentarismo 🛋️",
  "Quem mais fugiu do trabalho 🏃",
  "Os que nunca saem do lobby 🚪",
  "Vida social: offline 📵",
  "Medalha de ouro em ficar sentado 🥇",
];

/** Sorteio estável: a mesma semente sempre dá a mesma frase (muda quando a semente muda). */
export function sortear(lista: string[], semente: string): string {
  let h = 2166136261;
  for (let i = 0; i < semente.length; i++) {
    h ^= semente.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return lista[(h >>> 0) % lista.length];
}

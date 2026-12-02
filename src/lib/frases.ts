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
  | "normal"
  // Prêmios da partida (página da partida)
  | "mvp"
  | "feeder"
  | "arvore"
  | "garcom"
  | "farm"
  | "torre"
  | "turista";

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

  /** Partida: melhor do time que ganhou. */
  mvp: [
    "Carregou o time nas costas e ainda pediu desculpa 🎒",
    "Joga como se tivesse lido o patch inteiro 📜",
    "O resto do time só assistiu de camarote 🍿",
    "Alguém confere se não é smurf 🕵️",
    "Pode cobrar ingresso pelo replay 🎟️",
    "Hoje a mão tava abençoada 🙏",
    "Fez o básico: ganhou o jogo sozinho 👑",
    "O time adversário pediu autógrafo ✍️",
    "Merece estátua na base 🗿",
    "Jogou de olho fechado e mesmo assim amassou 😎",
    "O coach que nunca cobrou nada 🧢",
    "Foi lá e resolveu, sem mimimi ✅",
    "Hoje ninguém segurou 🚀",
    "Se tivesse salário pedia aumento 💰",
    "Tá liberado pra se achar até a próxima partida 😤",
  ],

  /** Partida: quem mais morreu. */
  feeder: [
    "Patrocinador oficial do time inimigo 💰",
    "A fonte já reserva o lugar dele 🪦",
    "Passou mais tempo na tela cinza que no mapa ⚫",
    "O inimigo comprou os itens com o ouro dele 🛍️",
    "Morreu tanto que virou fantasminha 👻",
    "Corre pro inimigo como se fosse abraço 🤗",
    "Delivery de ouro, entrega grátis 🛵",
    "Kamikaze de carteirinha 🪂",
    "O botão de buyback pediu férias 🔘",
    "Cartão fidelidade do cemitério 💳",
    "Feed com sabor de quem tava tentando 🍲",
    "Doação de MMR com recibo e tudo 🧾",
    "Ajudou bastante… o outro time 🙃",
    "Vê herói inimigo e vai cumprimentar 👋",
    "O respawn já sabe o nome dele 🔁",
  ],

  /** Partida: quem menos participou das abates do time. */
  arvore: [
    "Contador oficial de árvores da selva 🌳",
    "Tava farmando a jungle enquanto o time brigava 🪓",
    "Teamfight? Nunca ouvi falar 🤷",
    "Chegou na briga quando já tinha acabado 🐢",
    "Tá de home office dentro do Dota 🏠",
    "Jogou outro jogo no mesmo mapa 🎮",
    "Ficou de espectador com o herói na mão 👀",
    "Conheceu cada árvore pelo nome 🌲",
    "O minimapa ele nem abriu 🗺️",
    "Tava no banheiro? Pode falar 🚽",
    "Participação especial, bem especial mesmo 🎬",
    "Lenhador profissional, guerreiro amador 🪵",
    "Se escondeu tão bem que o time também não achou 🫥",
    "Foi buscar o courier e não voltou 🐴",
    "Farmou paz e tranquilidade 🧘",
  ],

  /** Partida: mais assistências. */
  garcom: [
    "Serviu a mesa inteira e não comeu nada 🍽️",
    "Garçom de restaurante cinco estrelas 🤵",
    "Entrega o abate na bandeja 🛎️",
    "Fez o trabalho sujo e os outros levaram a fama 🧹",
    "Suporte raiz, sem ego 🫶",
    "Toda abate do time tinha a digital dele 🖐️",
    "Coração de mãe: sempre cabe mais um ❤️",
    "Assistência é o novo abate 🤝",
    "O time agradece, o placar nem tanto 📋",
    "Passe de calcanhar a partida toda ⚽",
    "Ajudou todo mundo menos a si mesmo 🙏",
    "Serviço de quarto o dia inteiro 🛏️",
    "Gorjeta merecida, ninguém pagou 💸",
    "Sem ele ninguém matava ninguém 🧩",
    "Humildade em forma de herói 🙇",
  ],

  /** Partida: maior patrimônio. */
  farm: [
    "Farmou como se o jogo fosse de fazenda 🚜",
    "Ficou rico e esqueceu dos pobres do time 💰",
    "Banco central do Radiant e do Dire 🏦",
    "Inventário de milionário 💎",
    "O ouro sobrou, a vontade de lutar faltou? 🤔",
    "Agronegócio forte nessa partida 🌾",
    "Se o Dota tivesse imposto ele pagava mais 🧾",
    "Lane farm, jungle farm, farm farm 🧑‍🌾",
    "Rico de dar inveja no Alchemist 🧪",
    "Juntou ouro igual tio no fim de ano 🎅",
    "O creep via ele e já se entregava 🐑",
    "Quem tem farm tem tudo 🤑",
    "Comprou o mapa inteiro e ainda sobrou troco 🗺️",
    "Investidor de longo prazo 📈",
    "Ouro não traz felicidade, mas traz item 🛒",
  ],

  /** Partida: mais dano em torre. */
  torre: [
    "Demolidor oficial da galera 🏗️",
    "Odeia torre mais que segunda-feira 🗼",
    "Empreiteira de demolição contratada 🚧",
    "Push é vida, teamfight é opcional 🏃",
    "Ninguém viu, mas a torre caiu 🤫",
    "Derrubou mais prédio que terremoto 🌋",
    "Arquiteto do caos 🧱",
    "Torre em pé é afronta pessoal 😤",
    "Engenheiro civil ao contrário 👷",
    "Rat Dota com orgulho 🐀",
    "Bateu na torre até ela pedir arrego 🔨",
    "Objetivo acima de tudo 🎯",
    "O Ancient já tava com medo 😨",
    "Mestre de obras, só que destruindo 🚜",
    "Pegou a planta da base e foi derrubando 📐",
  ],

  /** Partida: menos dano em herói. */
  turista: [
    "Veio passear e tirar foto do mapa 📸",
    "Dano de travesseiro 🛏️",
    "Bateu no inimigo com carinho 🥰",
    "Pacifista convicto ☮️",
    "O inimigo nem percebeu que ele tava lá 🫥",
    "Dano de pena de galinha 🪶",
    "Turista com pulseirinha de hotel 🏨",
    "Veio de excursão e voltou cedo 🚌",
    "Assinou tratado de paz com o time inimigo 🕊️",
    "Batia igual criança no jardim de infância 👶",
    "Abraço de urso sem o urso 🧸",
    "Dano simbólico, presença simbólica 🎭",
    "Tava de férias e ninguém avisou 🏖️",
    "Herói decorativo da partida 🪴",
    "Se dano fosse dinheiro tava falido 💸",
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

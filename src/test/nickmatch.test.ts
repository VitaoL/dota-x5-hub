import { describe, expect, it } from 'vitest'
import {
  jaroWinkler,
  matchNicknames,
  normalizeName,
  scoreName,
  stripGuildTag,
  type PlayerAlias,
} from '../lib/scoreboard/nickmatch'

const cur = (playerId: string, alias: string): PlayerAlias => ({ playerId, alias, source: 'steam_current' })
const hist = (playerId: string, alias: string): PlayerAlias => ({ playerId, alias, source: 'steam_history' })
const conf = (playerId: string, alias: string): PlayerAlias => ({ playerId, alias, source: 'confirmed' })

describe('normalizeName', () => {
  it('tira acento, pontuação, símbolos e espaços, e põe em minúsculas', () => {
    expect(normalizeName('1,2,NãOlhePratrás_|_.水')).toBe('12naolhepratras水')
    expect(normalizeName('Mr. Crowley')).toBe('mrcrowley')
  })
  it('remove reticências no fim', () => {
    expect(normalizeName('Aquinozord - Não adicionem a conta…')).toBe('aquinozordnaoadicionemaconta')
    expect(normalizeName('Aquinozord...')).toBe('aquinozord')
  })
  it('nome só de símbolos não vira vazio', () => {
    expect(normalizeName('★★★')).toBe('★★★')
  })
})

describe('jaroWinkler', () => {
  it('é 1 para iguais e 0 para vazios', () => {
    expect(jaroWinkler('abc', 'abc')).toBe(1)
    expect(jaroWinkler('', 'abc')).toBe(0)
  })
  it('conta por code point (CJK e cirílico)', () => {
    expect(jaroWinkler('неизбежный', 'неизбежный')).toBe(1)
    expect(jaroWinkler('避けられない', '避けられない')).toBe(1)
    expect(jaroWinkler('避けられない', '避けられなし')).toBeGreaterThan(0.85)
    expect(jaroWinkler('неизбежный', 'inevitable')).toBeLessThan(0.5)
  })
  it('conta emoji fora do plano básico como um caractere só', () => {
    expect(jaroWinkler('a😀b', 'a😀b')).toBe(1)
    expect(jaroWinkler('a😀b', 'a😀c')).toBeCloseTo(0.822, 2)
  })
})

describe('scoreName', () => {
  it('1.0 quando igual depois de normalizar', () => {
    expect(scoreName('1,2,NaOlhePratras_|_.水', '1,2,NãOlhePratrás_|_.水')).toBe(1)
  })
  it('0.95 quando o nome lido é prefixo (corte do placar), com ou sem reticências', () => {
    expect(scoreName('Aquinozord - Não adicio…', 'Aquinozord - Não adicionem a conta')).toBe(0.95)
    expect(scoreName('Aquinozord - Não adicio...', 'Aquinozord - Não adicionem a conta')).toBe(0.95)
  })
  it('prefixo curto (menos de 5 pontos de código) não vale', () => {
    expect(scoreName('Mr.', 'Mr. Crowley')).toBeLessThan(0.95)
  })
  it('nome do histórico cortado em 32 caracteres pela Steam vira prefixo do nome lido inteiro', () => {
    const cut = 'Aquinozord - Não adicionem a con'
    expect(Array.from(cut)).toHaveLength(32)
    expect(scoreName('Aquinozord - Não adicionem a conta', cut)).toBe(0.95)
  })
  it('conta CJK e cirílico por code point no prefixo mínimo', () => {
    expect(scoreName('Неизб…', 'Неизбежный')).toBe(0.95)
    expect(scoreName('避けられな…', '避けられない')).toBe(0.95)
    expect(scoreName('避けら', '避けられない')).toBeLessThan(0.95)
  })
  it('vazio dá 0', () => {
    expect(scoreName('', 'x')).toBe(0)
    expect(scoreName('…', 'Maria')).toBe(0)
  })
})

describe('matchNicknames', () => {
  it('nome atual igual é exact', () => {
    const [m] = matchNicknames(
      [{ name: 'BRITNEY AFRONTOSA 水' }],
      [{ id: 'p1', nickname: 'Britney' }],
      [cur('p1', 'BRITNEY AFRONTOSA 水')],
    )
    expect(m).toMatchObject({ playerId: 'p1', level: 'exact', score: 1, source: 'steam_current' })
  })

  it('acentos e pontuação não atrapalham', () => {
    const [m] = matchNicknames(
      [{ name: '1,2,NaOlhePratras_|_.水' }],
      [{ id: 'p1', nickname: 'Pratras' }],
      [cur('p1', '1,2,NãOlhePratrás_|_.水')],
    )
    expect(m.playerId).toBe('p1')
    expect(m.level).toBe('exact')
  })

  it('nome confirmado antes conta como exact', () => {
    const [m] = matchNicknames([{ name: 'Mr. Crowley' }], [{ id: 'p1', nickname: 'Crow' }], [conf('p1', 'Mr. Crowley')])
    expect(m).toMatchObject({ level: 'exact', source: 'confirmed' })
  })

  it('nome do histórico cortado pela Steam e lido inteiro no placar é alias', () => {
    const [m] = matchNicknames(
      [{ name: 'Aquinozord - Não adicionem a conta' }],
      [{ id: 'p1', nickname: 'Aquino' }],
      [hist('p1', 'Aquinozord - Não adicionem a con')],
    )
    expect(m).toMatchObject({ playerId: 'p1', level: 'alias', score: 0.95 })
  })

  it('nome lido cortado pelo placar com reticências casa com o nome atual completo (alias)', () => {
    const [m] = matchNicknames(
      [{ name: 'Aquinozord - Não adicio…', nameTruncated: true }],
      [{ id: 'p1', nickname: 'Aquino' }],
      [cur('p1', 'Aquinozord - Não adicionem a conta')],
    )
    expect(m).toMatchObject({ playerId: 'p1', level: 'alias', score: 0.95, source: 'steam_current' })
  })

  it('jogador com 10 nomes antigos casa por um deles (alias)', () => {
    const old = Array.from({ length: 10 }, (_, i) => hist('p1', `Apelido Antigo ${i * 7}x${i}`))
    old.push(hist('p1', 'Mr. Crowley'))
    const rows = [{ name: 'Mr. Crowley' }]
    const players = [
      { id: 'p1', nickname: 'Crow' },
      { id: 'p2', nickname: 'Outro' },
    ]
    const [m] = matchNicknames(rows, players, [...old, cur('p1', 'Corvo Atual'), cur('p2', 'Xuxa')])
    expect(m).toMatchObject({ playerId: 'p1', level: 'alias', matchedAlias: 'Mr. Crowley', source: 'steam_history' })
  })

  it('cirílico e CJK: nomes alternativos do mesmo jogador', () => {
    const aliases = [cur('p1', 'Inevitable'), hist('p1', 'Неизбежный'), hist('p1', '避けられない')]
    const players = [{ id: 'p1', nickname: 'Thanos' }]
    const [a, b, c] = matchNicknames(
      [{ name: 'Неизбежный' }, { name: '避けられない' }, { name: 'Inevitable' }],
      // três linhas, um jogador só: só uma pode ficar com ele, as outras sem par
      players,
      aliases,
    )
    const got = [a, b, c].filter((m) => m.playerId === 'p1')
    expect(got).toHaveLength(1)
    expect([a, b, c].filter((m) => m.level === 'none')).toHaveLength(2)
  })

  it('cada nome em cirílico/CJK casa com o seu jogador', () => {
    const res = matchNicknames(
      [{ name: 'Неизбежный' }, { name: '避けられない' }],
      [
        { id: 'p1', nickname: 'A' },
        { id: 'p2', nickname: 'B' },
      ],
      [hist('p1', 'Неизбежный'), hist('p2', '避けられない')],
    )
    expect(res.map((m) => [m.playerId, m.level])).toEqual([
      ['p1', 'alias'],
      ['p2', 'alias'],
    ])
  })

  it('atribuição global: o guloso erraria, o Hungarian acerta', () => {
    // "marcoz" parece mais com "marcos" (0.933) do que com "marcus" (0.867), mas o jogador
    // p1 também é o único dono de "Zeca Brabo", lido exatamente na linha 2.
    // O guloso daria p1 à linha 1 e deixaria a linha 2 sem par.
    const res = matchNicknames(
      [{ name: 'marcoz' }, { name: 'Zeca Brabo' }],
      [
        { id: 'p1', nickname: 'x1' },
        { id: 'p2', nickname: 'x2' },
      ],
      [cur('p1', 'Zeca Brabo'), hist('p1', 'marcos'), cur('p2', 'marcus')],
    )
    expect(res[0]).toMatchObject({ playerId: 'p2', level: 'fuzzy' })
    expect(res[1]).toMatchObject({ playerId: 'p1', level: 'exact' })
  })

  it('linha de quem não é cadastrado fica sem par', () => {
    const res = matchNicknames(
      [{ name: 'BRITNEY AFRONTOSA 水' }, { name: 'Desconhecido Total' }, { name: '' }],
      [{ id: 'p1', nickname: 'Britney' }],
      [cur('p1', 'BRITNEY AFRONTOSA 水')],
    )
    expect(res[0].level).toBe('exact')
    expect(res[1]).toEqual({ playerId: null, level: 'none', score: 0, matchedAlias: null, source: null })
    expect(res[2].level).toBe('none')
  })

  it('dois jogadores parecidos: ambiguidade rebaixa para fuzzy', () => {
    const [m] = matchNicknames(
      [{ name: 'Mr. Crowley' }],
      [
        { id: 'p1', nickname: 'a' },
        { id: 'p2', nickname: 'b' },
      ],
      [cur('p1', 'Mr. Crowley'), cur('p2', 'Mr Crowley2')],
    )
    expect(m.playerId).toBe('p1')
    expect(m.level).toBe('fuzzy')
    expect(m.score).toBe(1)
  })

  it('apelido do hub nunca passa de fuzzy, mesmo igual', () => {
    const [m] = matchNicknames([{ name: 'Britney' }], [{ id: 'p1', nickname: 'Britney' }], [])
    expect(m).toMatchObject({ playerId: 'p1', level: 'fuzzy', source: 'nickname', score: 1 })
  })

  it('nome fraco demais (< 0.85) fica sem par', () => {
    const [m] = matchNicknames([{ name: 'Zeca' }], [{ id: 'p1', nickname: 'Britney' }], [cur('p1', 'Marcos')])
    expect(m.level).toBe('none')
    expect(m.playerId).toBeNull()
  })

  it('é determinístico e independe da ordem dos jogadores', () => {
    const rows = [{ name: 'Mr. Crowley' }]
    const aliases = [cur('a', 'Mr. Crowley'), cur('b', 'Mr. Crowley')]
    const one = matchNicknames(rows, [{ id: 'a', nickname: '1' }, { id: 'b', nickname: '2' }], aliases)
    const two = matchNicknames(rows, [{ id: 'b', nickname: '2' }, { id: 'a', nickname: '1' }], aliases)
    expect(one).toEqual(two)
    expect(one[0].playerId).toBe('a')
  })

  it('10 linhas x 30 jogadores rodam rápido', () => {
    const players = Array.from({ length: 30 }, (_, i) => ({ id: `p${String(i).padStart(2, '0')}`, nickname: `Nick${i}` }))
    const aliases = players.map((p, i) => cur(p.id, `Jogador Numero ${i} ${'abcdefghij'[i % 10]}`))
    const rows = Array.from({ length: 10 }, (_, i) => ({ name: `Jogador Numero ${i} ${'abcdefghij'[i % 10]}` }))
    const t = performance.now()
    const res = matchNicknames(rows, players, aliases)
    expect(performance.now() - t).toBeLessThan(500)
    res.forEach((m, i) => expect(m.playerId).toBe(`p${String(i).padStart(2, '0')}`))
  })

  it('sem linhas devolve lista vazia', () => {
    expect(matchNicknames([], [{ id: 'p1', nickname: 'a' }], [])).toEqual([])
  })
})

describe('tag de guild entre colchetes', () => {
  const players = [{ id: 'p1', nickname: 'Boca Fofa' }]
  const aliases = [cur('p1', 'Mr. Crowley')]

  it('stripGuildTag tira a tag do fim ou do começo, com espaços estranhos', () => {
    expect(stripGuildTag('Mr. Crowley [NQS+]')).toBe('Mr. Crowley')
    expect(stripGuildTag('Mr. Crowley[NQS+]')).toBe('Mr. Crowley')
    expect(stripGuildTag('  [NQS+]  ApitoKZ')).toBe('ApitoKZ')
  })
  it('não tira quando só sobraria nada, nem tag longa demais ou sem fechar', () => {
    expect(stripGuildTag('[NQS+]')).toBe('[NQS+]')
    expect(stripGuildTag('Nome [123456789]')).toBe('Nome [123456789]')
    expect(stripGuildTag('Nome [abc')).toBe('Nome [abc')
  })
  it('scoreName ignora a tag do nome lido', () => {
    expect(scoreName('Mr. Crowley [NQS+]', 'Mr. Crowley')).toBe(1)
  })
  it('linha lida com tag casa exato com o Steam atual', () => {
    const [m] = matchNicknames([{ name: 'Mr. Crowley [NQS+]' }], players, aliases)
    expect(m.playerId).toBe('p1')
    expect(m.level).toBe('exact')
    expect(m.score).toBe(1)
  })
})

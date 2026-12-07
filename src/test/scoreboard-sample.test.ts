import { describe, expect, it } from 'vitest'
import type { HeroInfo } from '../lib/opendota'
import { matchNicknames, type PlayerAlias } from '../lib/scoreboard/nickmatch'
import { buildReviewState, killSumMismatch, reviewProblem } from '../lib/scoreboard/review'
import type { Scoreboard } from '../lib/scoreboard/types'

// Placar real (cliente em inglês) com tags de guild; elenco e apelidos da consulta real da Steam.

type Row = [string, string, number, number, number, number, number, number, number, number]
// nome, herói, nível, K, D, A, patrimônio, LH, DN, GPM
const RADIANT: Row[] = [
  ['Mr. Crowley [NQS+]', 'Lina', 25, 12, 3, 17, 26459, 384, 7, 705],
  ['ApitoKZ', 'Nyx Assassin', 20, 7, 8, 23, 10895, 38, 0, 313],
  ['1,2,NãOlhePratrás_|_.水', 'Abaddon', 23, 4, 7, 27, 17728, 215, 6, 486],
  ['Gorilash 木 =)', 'Lion', 20, 5, 6, 20, 9804, 37, 2, 301],
  ['LULATROM PINGA REACTOR', 'Tiny', 26, 14, 3, 11, 28614, 399, 11, 756],
]
const DIRE: Row[] = [
  ['Inevitable', 'Invoker', 18, 4, 4, 13, 12137, 127, 6, 321],
  ['Kylian Dictador', 'Riki', 19, 6, 11, 9, 13615, 186, 10, 393],
  ['Furacao_2000', 'Dawnbreaker', 18, 4, 6, 12, 10552, 152, 0, 312],
  ['BRITNEY AFRONTOSA 水', 'Dark Willow', 17, 1, 11, 20, 6140, 18, 2, 219],
  ['LULATRON PINGAREACTOR', 'Lycan', 21, 9, 10, 11, 17146, 213, 8, 484],
]

const toPlayers = (team: 'radiant' | 'dire', rows: Row[]): Scoreboard['players'] =>
  rows.map(([name, hero, level, kills, deaths, assists, netWorth, lastHits, denies, gpm], i) => ({
    team,
    position: i + 1,
    name,
    nameTruncated: false,
    nameConfidence: 'high',
    hero,
    level,
    kills,
    deaths,
    assists,
    netWorth,
    lastHits,
    denies,
    gpm,
    xpm: null,
    heroDamage: null,
    towerDamage: null,
    healing: null,
    uncertain: [],
  }))

const sb: Scoreboard = {
  matchId: null,
  durationSec: null,
  radiantScore: 42,
  direScore: 27,
  winner: 'radiant',
  headerUncertain: [],
  notes: null,
  players: [...toPlayers('radiant', RADIANT), ...toPlayers('dire', DIRE)],
}

const nicks = [
  'Aquino',
  'Barney Barney',
  'Boca Fofa',
  'Delevedove',
  'Gashowza',
  'Giandonha',
  'LancheiraX',
  'Purrrga',
  'Thiago',
]
const players = nicks.map((id) => ({ id, nickname: id }))
const cur = (playerId: string, alias: string): PlayerAlias => ({ playerId, alias, source: 'steam_current' })
const hist = (playerId: string, alias: string): PlayerAlias => ({ playerId, alias, source: 'steam_history' })
const aliases: PlayerAlias[] = [
  cur('Aquino', 'Aquinozord'),
  hist('Aquino', 'Aquinozord - LULA13'),
  hist('Aquino', 'Balatensa'),
  hist('Aquino', 'Aquino'),
  cur('Barney Barney', 'BRITNEY AFRONTOSA 水'),
  cur('Boca Fofa', 'Mr. Crowley'),
  cur('Delevedove', 'B14ckjack'),
  hist('Delevedove', 'CAÇAMBRAA'),
  cur('Gashowza', 'Gorilash 木 =)'),
  cur('Giandonha', '1,2,NãOlhePratrás_|_.水'),
  cur('LancheiraX', 'Inevitable'),
  hist('LancheiraX', 'Inevitável'),
  hist('LancheiraX', 'Vaz 空'),
  cur('Purrrga', 'ApitoKZ'),
  cur('Thiago', 'Kylian Dictator'),
]

const heroes: Record<number, HeroInfo> = Object.fromEntries(
  ['Lina', 'Nyx Assassin', 'Abaddon', 'Lion', 'Tiny', 'Invoker', 'Riki', 'Dawnbreaker', 'Dark Willow', 'Lycan'].map(
    (name, i) => [i + 1, { id: i + 1, name, img: null, slug: name.toLowerCase().replace(/ /g, '_') }],
  ),
)

describe('placar real de exemplo', () => {
  const matches = matchNicknames(
    sb.players.map((p) => ({ name: p.name })),
    players,
    aliases,
  )

  it('casa cada linha com o jogador certo', () => {
    const got = matches.map((m) => [m.playerId, m.level])
    expect(got).toEqual([
      ['Boca Fofa', 'exact'],
      ['Purrrga', 'exact'],
      ['Giandonha', 'exact'],
      ['Gashowza', 'exact'],
      [null, 'none'],
      ['LancheiraX', 'exact'],
      ['Thiago', 'fuzzy'],
      [null, 'none'],
      ['Barney Barney', 'exact'],
      [null, 'none'],
    ])
  })

  it('revisão: abates, heróis casados, e falta XPM/dano/duração para salvar', () => {
    const state = buildReviewState(sb, heroes)
    // Radiant: 12+7+4+5+14 = 42 bate. Dire: 4+6+4+1+9 = 24, mas o placar do print diz 27. Não é
    // erro de leitura: o placar do time também conta abates de torres, tropas e neutros, que não
    // são creditados a nenhum jogador. A revisão ainda assim sinaliza a divergência como incerta.
    expect(killSumMismatch(state)).toEqual({ radiant: false, dire: true })
    expect(state.headerUncertain).toEqual(['direScore'])
    expect(state.rows).toHaveLength(10)
    expect(state.rows.every((r) => r.heroId > 0)).toBe(true)

    const links: Record<number, string> = {}
    matches.forEach((m, i) => {
      if (m.playerId) links[state.rows[i].slot] = m.playerId
    })
    expect(Object.keys(links)).toHaveLength(7)
    expect(reviewProblem(state, links)).toMatch(/Faltou a duração/)
    const withDuration = { ...state, durationSec: 2400 }
    expect(reviewProblem(withDuration, links)).toMatch(/XPM.*dano em heróis.*dano em torres/)
  })
})

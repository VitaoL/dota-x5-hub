// Casa os nomes lidos no print com os jogadores cadastrados. Módulo puro: sem rede, sem DOM.
// Os nomes conhecidos de cada jogador vêm da Steam (atual + histórico), dos apelidos já
// confirmados e do apelido do hub (que nunca passa de "fuzzy").

import type { MatchLevel, NickMatch, PlayerAlias as FullPlayerAlias } from './types'

export type { MatchLevel, NickMatch }
export type AliasSource = FullPlayerAlias['source']
export type NickSource = AliasSource | 'nickname'

/** Entrada mínima do casamento: um PlayerAlias completo (com seenAt) também serve. */
export type PlayerAlias = Pick<FullPlayerAlias, 'playerId' | 'alias' | 'source'>

export type NickRow = { name: string; nameTruncated?: boolean }
export type NickPlayer = { id: string; nickname: string }

const FUZZY_MIN = 0.85
const PREFIX_SCORE = 0.95
const PREFIX_MIN_LEN = 5
const AMBIGUITY_GAP = 0.05
const NOBODY_COST = 0.15
const FORBIDDEN = 1e6
const EPS = 1e-9
// A Steam corta o histórico de nomes em 32 caracteres.
const STEAM_CUT_LEN = 32

const ELLIPSIS_TAIL = /(?:…|\.{3})\s*$/u
const DROP = /[\p{P}\p{S}\p{Z}\p{Cc}]/gu

const TAIL_TAG = /\s*\[[^[\]]{1,8}\]\s*$/u
const HEAD_TAG = /^\s*\[[^[\]]{1,8}\]\s*/u

/** Tira a tag de guild do Dota ("Nome [NQS+]") do fim ou do começo; só se sobrar algo. */
export function stripGuildTag(s: string): string {
  for (const re of [TAIL_TAG, HEAD_TAG]) {
    if (!re.test(s)) continue
    const out = s.replace(re, '').trim()
    if (out !== '') return out
  }
  return s
}

export function normalizeName(s: string): string {
  const base = s.normalize('NFKC')
  const out = base
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(ELLIPSIS_TAIL, '')
    .replace(DROP, '')
  return out === '' ? base.toLowerCase() : out
}

export function jaroWinkler(a: string, b: string): number {
  const s = Array.from(a)
  const t = Array.from(b)
  if (s.length === 0 || t.length === 0) return 0
  if (s.length === t.length && s.every((c, i) => c === t[i])) return 1
  const window = Math.max(0, Math.floor(Math.max(s.length, t.length) / 2) - 1)
  const sFlags = new Array<boolean>(s.length).fill(false)
  const tFlags = new Array<boolean>(t.length).fill(false)
  let matches = 0
  for (let i = 0; i < s.length; i++) {
    const lo = Math.max(0, i - window)
    const hi = Math.min(t.length - 1, i + window)
    for (let j = lo; j <= hi; j++) {
      if (!tFlags[j] && s[i] === t[j]) {
        sFlags[i] = true
        tFlags[j] = true
        matches++
        break
      }
    }
  }
  if (matches === 0) return 0
  let transpositions = 0
  let k = 0
  for (let i = 0; i < s.length; i++) {
    if (!sFlags[i]) continue
    while (!tFlags[k]) k++
    if (s[i] !== t[k]) transpositions++
    k++
  }
  const m = matches
  const jaro = (m / s.length + m / t.length + (m - transpositions / 2) / m) / 3
  let prefix = 0
  while (prefix < 4 && prefix < s.length && prefix < t.length && s[prefix] === t[prefix]) prefix++
  return jaro + prefix * 0.1 * (1 - jaro)
}

function isPrefix(shorter: string[], longer: string[]): boolean {
  if (shorter.length >= longer.length) return false
  return shorter.every((c, i) => c === longer[i])
}

/** 1.0 igual; 0.95 quando o nome lido é prefixo do conhecido (corte do placar); senão Jaro-Winkler. */
export function scoreName(read: string, known: string): number {
  const r = normalizeName(stripGuildTag(read.replace(ELLIPSIS_TAIL, '')))
  const k = normalizeName(stripGuildTag(known))
  if (r === '' || k === '') return 0
  if (r === k) return 1
  const rc = Array.from(r)
  const kc = Array.from(k)
  if (rc.length >= PREFIX_MIN_LEN && isPrefix(rc, kc)) return PREFIX_SCORE
  // Nome do histórico cortado pela Steam em 32 caracteres e lido inteiro no placar.
  if (kc.length >= PREFIX_MIN_LEN && Array.from(known).length === STEAM_CUT_LEN && isPrefix(kc, rc)) {
    return PREFIX_SCORE
  }
  return jaroWinkler(r, k)
}

const LEVEL_RANK: Record<MatchLevel, number> = { none: 0, fuzzy: 1, alias: 2, exact: 3 }

type Pair = { score: number; level: MatchLevel; alias: string | null; source: NickSource | null }

const NO_PAIR: Pair = { score: 0, level: 'none', alias: null, source: null }

function levelFor(source: NickSource, score: number): MatchLevel {
  if (score < FUZZY_MIN) return 'none'
  if (source === 'nickname') return 'fuzzy'
  if (score >= 1) return source === 'steam_history' ? 'alias' : 'exact'
  if (score >= PREFIX_SCORE - EPS && score <= PREFIX_SCORE + EPS) return 'alias'
  return 'fuzzy'
}

function bestPair(read: string, names: { alias: string; source: NickSource }[]): Pair {
  let best = NO_PAIR
  for (const n of names) {
    const score = scoreName(read, n.alias)
    const level = levelFor(n.source, score)
    if (level === 'none') {
      // Guarda o melhor score abaixo do limite só para diagnóstico; nunca vira par.
      if (best.level === 'none' && score > best.score) {
        best = { score, level, alias: n.alias, source: n.source }
      }
      continue
    }
    if (
      best.level === 'none' ||
      LEVEL_RANK[level] > LEVEL_RANK[best.level] ||
      (level === best.level && score > best.score + EPS)
    ) {
      best = { score, level, alias: n.alias, source: n.source }
    }
  }
  return best
}

/**
 * Hungarian (Kuhn-Munkres) para n linhas e m >= n colunas. Devolve, para cada linha,
 * o índice da coluna escolhida.
 */
function hungarian(cost: number[][], n: number, m: number): number[] {
  const u = new Array<number>(n + 1).fill(0)
  const v = new Array<number>(m + 1).fill(0)
  const p = new Array<number>(m + 1).fill(0)
  const way = new Array<number>(m + 1).fill(0)
  for (let i = 1; i <= n; i++) {
    p[0] = i
    let j0 = 0
    const minv = new Array<number>(m + 1).fill(Infinity)
    const used = new Array<boolean>(m + 1).fill(false)
    do {
      used[j0] = true
      const i0 = p[j0]
      let delta = Infinity
      let j1 = 0
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j]
        if (cur < minv[j]) {
          minv[j] = cur
          way[j] = j0
        }
        if (minv[j] < delta) {
          delta = minv[j]
          j1 = j
        }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) {
          u[p[j]] += delta
          v[j] -= delta
        } else {
          minv[j] -= delta
        }
      }
      j0 = j1
    } while (p[j0] !== 0)
    do {
      const j1 = way[j0]
      p[j0] = p[j1]
      j0 = j1
    } while (j0)
  }
  const result = new Array<number>(n).fill(-1)
  for (let j = 1; j <= m; j++) if (p[j] > 0) result[p[j] - 1] = j - 1
  return result
}

export function matchNicknames(
  rows: NickRow[],
  players: NickPlayer[],
  aliases: PlayerAlias[],
): NickMatch[] {
  const none = (): NickMatch => ({ playerId: null, level: 'none', score: 0, matchedAlias: null, source: null })
  const n = rows.length
  if (n === 0) return []

  // Ordem estável por id: desempate determinístico.
  const sorted = [...players].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  const names = new Map<string, { alias: string; source: NickSource }[]>()
  for (const p of sorted) names.set(p.id, p.nickname ? [{ alias: p.nickname, source: 'nickname' }] : [])
  for (const a of aliases) {
    if (!a.alias) continue
    names.get(a.playerId)?.push({ alias: a.alias, source: a.source })
  }

  const P = sorted.length
  const pairs: Pair[][] = rows.map((row) => {
    const read = stripGuildTag(row.name.replace(ELLIPSIS_TAIL, '').trim())
    if (read === '' || normalizeName(read) === '') return sorted.map(() => NO_PAIR)
    return sorted.map((p) => bestPair(read, names.get(p.id) ?? []))
  })

  const cost: number[][] = pairs.map((rowPairs) => {
    const line = new Array<number>(P + n).fill(NOBODY_COST + EPS)
    rowPairs.forEach((pr, j) => {
      line[j] = pr.level === 'none' ? FORBIDDEN : 1 - pr.score
    })
    return line
  })

  const assignment = hungarian(cost, n, P + n)

  return rows.map((_, i) => {
    const col = assignment[i]
    if (col < 0 || col >= P) return none()
    const pr = pairs[i][col]
    if (pr.level === 'none') return none()
    let level = pr.level
    if (level !== 'fuzzy') {
      let second = 0
      pairs[i].forEach((other, j) => {
        if (j !== col && other.level !== 'none' && other.score > second) second = other.score
      })
      if (second > 0 && pr.score - second <= AMBIGUITY_GAP + EPS) level = 'fuzzy'
    }
    return { playerId: sorted[col].id, level, score: pr.score, matchedAlias: pr.alias, source: pr.source }
  })
}

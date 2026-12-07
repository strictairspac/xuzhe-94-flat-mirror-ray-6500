import { meta } from './workspace'
import type { Handoff, Item, Parameters, Result, Snapshot, State } from './types'

/** 校样包的格式标识，导入时用于识别本应用导出的包。 */
export const PACKAGE_KIND = 'zhejing-proof-package'
export const PACKAGE_FORMAT = 1

/** 校样包中的一条交接条目：一份演算、可选的签发单，以及该演算使用的记录读数。 */
export type PackageEntry = {
  run: Snapshot
  handoff: Handoff | null
  readings: Item[]
}

/** 跨电脑交接的校样包：一份已签发布置单 + 若干演算（含未签发演算）+ 每份演算的读数。 */
export type ProofPackage = {
  kind: typeof PACKAGE_KIND
  format: number
  workspace: string
  slug: string
  packageId: string
  exportedAt: string
  entries: PackageEntry[]
}

export type PackageImportResult = {
  error: string
  addedRuns: number
  addedHandoffs: number
  skippedRuns: number
  addedIds: string[]
  selectedRunId?: string
}

type EntryShape = { run: unknown; handoff: unknown; readings: unknown }

const BUCKET_KEYS = [
  'signed', 'issued', 'voucher', 'assignment', 'sheet', 'signedSheet', 'handoffSheet',
  'handoff', 'trial', 'unsigned', 'calculation', 'trialRun', 'unsignedRun', 'run', 'entry',
]
const WRAPPER_KEYS = ['entry', 'voucher', 'sheet', 'assignment', 'package', 'payload', 'data', ...BUCKET_KEYS]

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function cloneItems(items: Item[]): Item[] {
  return items.map(item => ({ ...item, values: { ...item.values } }))
}

/**
 * 取一份演算实际使用的记录读数：
 * 优先使用演算自带的读数快照；旧版演算没有快照时，按 inputs 末尾的记录编号回查当前台账。
 */
export function resolveReadings(run: Snapshot, items: Item[]): Item[] {
  if (Array.isArray(run.readings) && run.readings.length > 0) return cloneItems(run.readings)
  const ids = run.inputs.map(label => {
    const separator = label.lastIndexOf(' · ')
    return separator >= 0 ? label.slice(separator + 3) : label
  })
  return ids
    .map(id => items.find(item => item.id === id))
    .filter((item): item is Item => Boolean(item))
    .map(item => ({ ...item, values: { ...item.values } }))
}

/** 用当前工作区（或指定演算）构建校样包；每份演算都附上读数快照与对应签发单。 */
export function buildProofPackage(state: State, runIds?: string[]): ProofPackage {
  const runs = runIds && runIds.length > 0 ? state.runs.filter(run => runIds.includes(run.id)) : state.runs
  const entries: PackageEntry[] = runs.map(run => {
    const readings = resolveReadings(run, state.items)
    return {
      run: { ...run, readings: cloneItems(readings) },
      handoff: state.handoffs.find(handoff => handoff.runId === run.id) ?? null,
      readings: cloneItems(readings),
    }
  })
  return {
    kind: PACKAGE_KIND,
    format: PACKAGE_FORMAT,
    workspace: meta.title,
    slug: meta.slug,
    packageId: 'pkg-' + crypto.randomUUID(),
    exportedAt: new Date().toISOString(),
    entries,
  }
}

function normalizeItem(raw: unknown): Item | null {
  if (!isRecord(raw)) return null
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id : ''
  const name = typeof raw.name === 'string' && raw.name.trim() ? raw.name : ''
  if (!id || !name) return null
  const rawValues = isRecord(raw.values) ? raw.values : {}
  const values: Item['values'] = {}
  for (const key of ['x', 'y', 'angle']) {
    const value = rawValues[key]
    if (typeof value === 'number' && Number.isFinite(value)) values[key] = value
    else if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) values[key] = Number(value)
  }
  // 保留其余字段，兼容字段扩展或外部生成的包。
  for (const [key, value] of Object.entries(rawValues)) {
    if (!(key in values) && (typeof value === 'string' || typeof value === 'number')) values[key] = value
  }
  return {
    id,
    name,
    group: typeof raw.group === 'string' ? raw.group : '',
    values,
    note: typeof raw.note === 'string' ? raw.note : '',
  }
}

function looksLikeRun(node: Record<string, unknown>): boolean {
  return typeof node.id === 'string' && node.id.length > 0 && isRecord(node.result)
    && typeof node.result.headline === 'string' && Array.isArray(node.result.findings)
}

function normalizeRun(raw: unknown, index: number): Snapshot {
  if (!isRecord(raw)) throw new Error(`校样包第 ${index + 1} 份演算格式不正确，导入已取消。`)
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id : ''
  if (!id) throw new Error(`校样包第 ${index + 1} 份演算缺少编号，导入已取消。`)
  const result = raw.result
  if (!isRecord(result) || typeof result.headline !== 'string' || !Array.isArray(result.findings)) {
    throw new Error(`校样包第 ${index + 1} 份演算的结论数据不完整，原批次已保留。`)
  }
  const parameters: Parameters = {}
  if (isRecord(raw.parameters)) {
    for (const [key, value] of Object.entries(raw.parameters)) {
      if (typeof value === 'number' || typeof value === 'string') parameters[key] = value
    }
  }
  const inputs = Array.isArray(raw.inputs) ? raw.inputs.filter((value): value is string => typeof value === 'string') : []
  const at = typeof raw.at === 'string' && !Number.isNaN(Date.parse(raw.at)) ? raw.at : new Date().toISOString()
  const scenario = typeof raw.scenario === 'string' && raw.scenario.trim() ? raw.scenario : '校样包演算'
  const run: Snapshot = { id, at, scenario, parameters, inputs, result: result as unknown as Result }
  if (Array.isArray(raw.readings)) {
    const readings = raw.readings.map(normalizeItem).filter((item): item is Item => item !== null)
    if (readings.length > 0) run.readings = readings
  }
  return run
}

function normalizeHandoff(raw: unknown, runId: string): Handoff | null {
  if (raw === null || raw === undefined) return null
  if (!isRecord(raw)) return null
  return {
    runId: typeof raw.runId === 'string' && raw.runId ? raw.runId : runId,
    at: typeof raw.at === 'string' && !Number.isNaN(Date.parse(raw.at)) ? raw.at : new Date().toISOString(),
    note: typeof raw.note === 'string' && raw.note.trim() ? raw.note : '校样包签发的课堂布置单。',
  }
}

/** 把任意常见的包内节点归一成 { run, handoff, readings } 形状；无法识别时返回 null。 */
function readingsOf(node: Record<string, unknown>, runNode?: unknown): unknown {
  if (Array.isArray(node.readings)) return node.readings
  if (Array.isArray(node.records)) return node.records
  if (isRecord(runNode) && Array.isArray(runNode.readings)) return runNode.readings
  if (isRecord(runNode) && Array.isArray(runNode.records)) return runNode.records
  return null
}

function toEntryShape(node: unknown): EntryShape | null {
  if (!isRecord(node)) return null
  if (isRecord(node.run)) {
    return {
      run: node.run,
      handoff: node.handoff ?? null,
      readings: readingsOf(node, node.run),
    }
  }
  if (looksLikeRun(node)) return { run: node, handoff: node.handoff ?? null, readings: readingsOf(node) }
  for (const key of WRAPPER_KEYS) {
    const child = node[key]
    if (isRecord(child)) {
      const shape = toEntryShape(child)
      if (shape) return shape
    }
  }
  return null
}

function collectShapes(data: unknown): EntryShape[] {
  if (Array.isArray(data)) {
    return data.map(toEntryShape).filter((shape): shape is EntryShape => shape !== null)
  }
  if (!isRecord(data)) return []

  // 标准校样包：{ kind, entries: [...] }，或嵌套在 package 字段下。
  const bundleNodes: unknown[] = []
  if (Array.isArray(data.entries)) bundleNodes.push(...data.entries)
  if (isRecord(data.package) && Array.isArray(data.package.entries)) bundleNodes.push(...data.package.entries)
  if (bundleNodes.length > 0) {
    return bundleNodes.map(toEntryShape).filter((shape): shape is EntryShape => shape !== null)
  }

  // 状态片段：{ runs: [...], handoffs: [...], readingsByRun?: { [runId]: Item[] } }
  if (Array.isArray(data.runs)) {
    const handoffs = Array.isArray(data.handoffs) ? data.handoffs : []
    const readingsByRun = isRecord(data.readingsByRun) ? data.readingsByRun
      : isRecord(data.readingsMap) ? data.readingsMap : null
    return data.runs.map(run => {
      const runId = isRecord(run) && typeof run.id === 'string' ? run.id : ''
      const handoff = handoffs.find(value => isRecord(value) && value.runId === runId) ?? null
      const embedded = isRecord(run) ? (Array.isArray(run.readings) ? run.readings : Array.isArray(run.records) ? run.records : null) : null
      const readings = readingsByRun?.[runId] ?? embedded ?? null
      return { run, handoff, readings }
    })
  }

  // 旧版单凭证导出：{ workspace, run, handoff }
  if (isRecord(data.run)) {
    return [{ run: data.run, handoff: data.handoff ?? null, readings: readingsOf(data, data.run) }]
  }

  // 叙事中的扁平结构：{ signed: { handoff, run, readings }, trial: { run, readings } }
  const buckets: EntryShape[] = []
  for (const key of BUCKET_KEYS) {
    const shape = toEntryShape(data[key])
    if (shape) buckets.push(shape)
  }
  if (buckets.length > 0) return buckets

  const self = toEntryShape(data)
  return self ? [self] : []
}

/**
 * 解析并整包校验校样包文本。任何一条演算不完整都会抛错，且不产生任何状态变更。
 * 同时兼容标准校样包、单凭证导出和多种扁平/片段写法。
 */
export function parseProofPackageText(text: string): PackageEntry[] {
  if (!text || !text.trim()) throw new Error('请选择校样包 JSON 文件。')
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error('校样包不是有效的 JSON 文件，导入已取消，原批次保留。')
  }
  const shapes = collectShapes(data)
  if (shapes.length === 0) {
    throw new Error('校样包中没有找到可导入的演算与记录读数，导入已取消。')
  }
  return shapes.map((shape, index) => {
    const run = normalizeRun(shape.run, index)
    const entryReadings = Array.isArray(shape.readings) ? shape.readings : run.readings ?? []
    const readings = entryReadings.map(normalizeItem).filter((item): item is Item => item !== null)
    if (readings.length > 0) run.readings = readings
    const handoff = normalizeHandoff(shape.handoff, run.id)
    return {
      run,
      handoff: handoff && handoff.runId === run.id ? handoff : handoff ? { ...handoff, runId: run.id } : null,
      readings,
    }
  })
}

/**
 * 纯函数合并：本机台账 items 一律不动（本机修改与补测记录优先保留）；
 * 演算按编号去重，签发单按 runId 去重。返回新状态与计数，调用方一次性提交。
 */
export function mergePackage(current: State, entries: PackageEntry[]): { next: State; result: PackageImportResult } {
  const next: State = {
    ...current,
    items: current.items,
    runs: [...current.runs],
    handoffs: [...current.handoffs],
    role: current.role,
  }
  const result: PackageImportResult = {
    error: '',
    addedRuns: 0,
    addedHandoffs: 0,
    skippedRuns: 0,
    addedIds: [],
  }
  for (const entry of entries) {
    if (next.runs.some(run => run.id === entry.run.id)) {
      result.skippedRuns += 1
      continue
    }
    next.runs.push(entry.run)
    result.addedRuns += 1
    result.addedIds.push(entry.run.id)
    if (entry.handoff && !next.handoffs.some(handoff => handoff.runId === entry.handoff?.runId)) {
      next.handoffs.push(entry.handoff)
      result.addedHandoffs += 1
    }
  }
  const signedEntry = entries.find(entry => entry.handoff !== null)
  result.selectedRunId = signedEntry?.run.id ?? result.addedIds[0]
  return { next, result }
}

import type { Finding, Item, Parameters, PlotPath, Result } from '../core/types'

type Vec = [number, number]
const width = 160
const height = 120
const center: Vec = [80, 44]
const eps = 1e-8
const read = (value: unknown) => typeof value === 'number' && Number.isFinite(value) ? value : NaN
const inRange = (value: number, min: number, max: number) => value >= min && value <= max
const plus = ([x, y]: Vec, [a, b]: Vec): Vec => [x + a, y + b]
const minus = ([x, y]: Vec, [a, b]: Vec): Vec => [x - a, y - b]
const scale = ([x, y]: Vec, value: number): Vec => [x * value, y * value]
const cross = ([x, y]: Vec, [a, b]: Vec) => x * b - y * a
const dot = ([x, y]: Vec, [a, b]: Vec) => x * a + y * b
const unit = (angle: number): Vec => [Math.cos(angle * Math.PI / 180), Math.sin(angle * Math.PI / 180)]
const pointText = ([x, y]: Vec) => `(${x.toFixed(1)}, ${y.toFixed(1)})`

function intersection(origin: Vec, direction: Vec, start: Vec, end: Vec) {
  const span = minus(end, start)
  const determinant = cross(direction, span)
  if (Math.abs(determinant) <= eps) return undefined
  const difference = minus(start, origin)
  return { ray: cross(difference, span) / determinant, segment: cross(difference, direction) / determinant }
}

function viewportEnd(origin: Vec, direction: Vec): Vec {
  const limits = [width, height]
  const travels = direction.flatMap((velocity, axis) => {
    if (Math.abs(velocity) <= eps) return []
    const edge = velocity > 0 ? limits[axis] : 0
    return [(edge - origin[axis]) / velocity]
  })
  return plus(origin, scale(direction, Math.max(0, Math.min(...travels))))
}

export function evaluate(items: Item[], parameters: Parameters): Result {
  const mirrorAngle = read(parameters.mirrorAngle)
  const mirrorWidth = read(parameters.mirrorWidth)
  const screenX = read(parameters.screenX)
  const screenY = read(parameters.screenY)
  const halfScreen = read(parameters.screenWidth) / 2
  const settingsValid = inRange(mirrorAngle, -45, 45) && inRange(mirrorWidth, 10, 100) &&
    inRange(screenY, 1, height - 1) && inRange(halfScreen, 1, 75) &&
    screenX - halfScreen >= 0 && screenX + halfScreen <= width
  const paths: PlotPath[] = []
  const findings: Finding[] = []
  const marks: Result['plot']['marks'] = []
  let hits = 0
  let bounced = 0
  let valid = 0
  if (settingsValid) {
    const tangent = unit(mirrorAngle)
    const normal: Vec = [-tangent[1], tangent[0]]
    const halfMirror = scale(tangent, mirrorWidth / 2)
    const mirrorStart = minus(center, halfMirror)
    const mirrorEnd = plus(center, halfMirror)
    const screenStart: Vec = [screenX - halfScreen, screenY]
    const screenEnd: Vec = [screenX + halfScreen, screenY]
    paths.push({ points: [mirrorStart, mirrorEnd], color: '#23254d' }, { points: [screenStart, screenEnd], color: '#28705b' })

    for (const item of items) {
      const origin: Vec = [read(item.values.x), read(item.values.y)]
      const angle = read(item.values.angle)
      const base = { id: item.id, title: item.name }
      if (!(inRange(origin[0], 0, width) && inRange(origin[1], 0, height) && inRange(angle, -180, 180))) {
        findings.push({ ...base, detail: '核查起点坐标与入射方向。', value: '射线数据无效', tone: 'neutral' })
        continue
      }
      valid++
      const direction = unit(angle)
      const mirror = intersection(origin, direction, mirrorStart, mirrorEnd)
      if (!mirror || mirror.ray <= eps || mirror.segment < -eps || mirror.segment > 1 + eps) {
        const detail = !mirror ? '入射线与镜段平行或共线。' : mirror.ray <= eps ? '镜面交点位于起点或起点后方。' : '入射线延长后交于镜段之外。'
        paths.push({ points: [origin, viewportEnd(origin, direction)], tone: 'warn' })
        findings.push({ ...base, detail, value: '未触及镜面', tone: 'warn' })
        continue
      }
      bounced++
      const bounce = plus(origin, scale(direction, mirror.ray))
      const outgoing = minus(direction, scale(normal, 2 * dot(direction, normal)))
      const target = intersection(bounce, outgoing, screenStart, screenEnd)
      if (!target || target.ray <= eps) {
        const detail = !target ? '反射线与靶面平行或共线。' : '接收靶所在直线位于反射起点或后方。'
        paths.push({ points: [origin, bounce, viewportEnd(bounce, outgoing)], tone: 'warn' })
        findings.push({ ...base, detail: `镜面交点 ${pointText(bounce)}。${detail}`, value: '未射向接收靶', tone: 'warn' })
        continue
      }
      const offset = 2 * halfScreen * (target.segment - 0.5)
      const targetHit = target.segment >= -eps && target.segment <= 1 + eps
      if (targetHit) hits++
      const landing = plus(bounce, scale(outgoing, target.ray))
      const last = landing[0] >= 0 && landing[0] <= width ? landing : viewportEnd(bounce, outgoing)
      paths.push({ points: [origin, bounce, last], tone: targetHit ? 'good' : 'warn' })
      findings.push({
        ...base, detail: `镜面交点 ${pointText(bounce)}，靶线交点 ${pointText(landing)}，横向偏移 ${offset.toFixed(1)} 格。`,
        value: targetHit ? '命中接收靶' : '偏出接收靶', tone: targetHit ? 'good' : 'warn',
      })
      marks.push({ label: item.name, value: Math.abs(offset), limit: halfScreen, group: item.group })
    }
  }

  const headline = !settingsValid ? '镜段或靶位需调整' : !valid ? '暂无有效射线' : !hits ? '所有光路均未入靶' : hits < valid ? '部分光路未入靶' : findings.length > valid ? '部分射线数据待补全' : '测试光路均命中接收靶'
  return {
    headline, summary: `登记 ${items.length} 条射线，其中 ${valid} 条可计算、${bounced} 条触及镜面、${hits} 条命中接收靶。`,
    metrics: [
      { label: '命中接收靶', value: `${hits} 条`, detail: '接收靶的两个端点计入' },
      { label: '未触及镜面', value: `${valid - bounced} 条`, detail: '含平行、向后及超出镜段的射线' },
      { label: '最大落点偏移', value: marks.length ? `${Math.max(...marks.map(mark => mark.value)).toFixed(1)} 格` : '暂无落点', detail: '穿过靶所在直线的光线到靶心的横向距离' },
    ],
    findings,
    plot: { title: '纸面光路与靶心偏移', unit: '格', variant: 'bars', marks, layout: { width, height, paths } },
  }
}

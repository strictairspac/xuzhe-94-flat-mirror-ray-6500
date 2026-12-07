import type { Field, Item } from '../core/types'

export const fields: Field[] = [
  { key: 'x', label: '起点横坐标', type: 'number', min: 0, max: 160, step: 0.1, unit: '格' },
  { key: 'y', label: '起点纵坐标', type: 'number', min: 0, max: 120, step: 0.1, unit: '格' },
  { key: 'angle', label: '入射角（向右为零，顺时针）', type: 'number', min: -180, max: 180, step: 0.1, unit: '°' },
]

export const seedRecords: Item[] = [
  { id: 'left', name: '左区外侧线', group: '左区', values: { x: 39, y: 78, angle: -82 }, note: '对准镜段左半边的边测线。' },
  { id: 'inner-left', name: '左区靠内线', group: '左区', values: { x: 59, y: 79, angle: -87 }, note: '与外侧线使用相同纸面刻度。' },
  { id: 'middle-a', name: '中区垂入线', group: '中区', values: { x: 75, y: 82, angle: -90 }, note: '复核垂直入射的返向落点。' },
  { id: 'middle-b', name: '中区比对线', group: '中区', values: { x: 87, y: 77, angle: -94 }, note: '与垂入线的落点一起读数。' },
  { id: 'inner-right', name: '右区靠内线', group: '右区', values: { x: 101, y: 81, angle: -92 }, note: '观察靠右光线的落点余量。' },
  { id: 'right', name: '右区外侧线', group: '右区', values: { x: 118, y: 78, angle: -97 }, note: '照到镜段右半边。' },
]

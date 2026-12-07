import type { Field, Scenario } from '../core/types'

export const controls: Field[] = [
  { key: 'mirrorAngle', label: '镜段转角', type: 'number', unit: '°', min: -45, max: 45, step: 0.5 },
  { key: 'mirrorWidth', label: '镜段长度', type: 'number', unit: '格', min: 10, max: 100, step: 1 },
  { key: 'screenX', label: '靶心横坐标', type: 'number', unit: '格', min: 5, max: 155, step: 1 },
  { key: 'screenY', label: '接收靶纵坐标', type: 'number', unit: '格', min: 1, max: 119, step: 1 },
  { key: 'screenWidth', label: '接收靶宽度', type: 'number', unit: '格', min: 2, max: 150, step: 1 },
]

export const scenarios: Scenario[] = [
  { name: '宽靶校样档', description: '镜面水平，先确认课堂用的六条测试光线。', values: { mirrorAngle: 0, mirrorWidth: 100, screenX: 80, screenY: 107, screenWidth: 94 } },
  { name: '窄靶读数档', description: '镜位保持水平，换成窄靶，读取超出靶面的光线。', values: { mirrorAngle: 0, mirrorWidth: 100, screenX: 80, screenY: 107, screenWidth: 20 } },
  { name: '旋镜示范档', description: '镜段向右下旋转 20°，把接收靶向左移近镜面。', values: { mirrorAngle: 20, mirrorWidth: 84, screenX: 40, screenY: 86, screenWidth: 64 } },
]

import type { Handoff, Snapshot } from './types'
import type { ProofPackage } from './package'
import { meta } from './workspace'

function downloadJson(filename: string, data: unknown) {
  const text = JSON.stringify(data, null, 2)
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json;charset=utf-8' }))
  const anchor = Object.assign(document.createElement('a'), {
    href: url,
    download: filename,
  })
  document.body.append(anchor)
  anchor.click()
  anchor.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** 导出单份签发凭证（演算快照现在自带使用的记录读数）。 */
export function exportHandoff(run: Snapshot, handoff?: Handoff) {
  downloadJson(meta.slug + '-' + run.id.slice(0, 8) + '.json', {
    workspace: meta.title,
    kind: 'zhejing-handoff-voucher',
    run,
    handoff: handoff ?? null,
  })
}

/** 导出跨电脑交接的校样包：签发单、未签发演算与每份演算的记录读数。 */
export function exportProofPackage(pack: ProofPackage) {
  const shortId = pack.packageId.replace(/^pkg-/, '').slice(0, 8)
  downloadJson(meta.slug + '-proof-package-' + shortId + '.json', pack)
}

<script setup lang="ts">
import { computed, ref } from 'vue'
import { exportHandoff, exportProofPackage } from '../core/exports'
import { buildProofPackage, resolveReadings } from '../core/package'
import { meta, rowTime } from '../core/workspace'
import { useWorkspace, workspace } from '../store'
import { fields } from '../domain/records'
import type { Item } from '../core/types'
import ResultPanel from '../components/ResultPanel.vue'
import RecordTable from '../components/RecordTable.vue'
import SectionHead from '../components/SectionHead.vue'

const app = useWorkspace()
const selected = ref('')
const note = ref('')
const error = ref('')
const packageFile = ref<File | null>(null)
const packageFeedback = ref<{ kind: 'ok' | 'error'; text: string } | null>(null)

const run = computed(() => app.state.runs.find(row => row.id === selected.value) ?? app.state.runs[0])
const signed = computed(() => app.state.handoffs.find(item => item.runId === run.value?.id))
const readings = computed<Item[]>(() => (run.value ? resolveReadings(run.value, app.state.items) : []))
const canExchange = computed(() => app.state.role !== 'reader')

function choose(id: string) {
  selected.value = id
  note.value = ''
  error.value = ''
}
function onFileChange(event: Event) {
  const input = event.target as HTMLInputElement
  packageFile.value = input.files && input.files.length > 0 ? input.files[0] : null
  packageFeedback.value = null
}
async function onImportPackage() {
  if (!packageFile.value) {
    packageFeedback.value = { kind: 'error', text: '请先选择校样包 JSON 文件。' }
    return
  }
  let text = ''
  try {
    text = await packageFile.value.text()
  } catch {
    packageFeedback.value = { kind: 'error', text: '无法读取所选文件，请重新选择校样包。' }
    return
  }
  const outcome = workspace.importPackageText(text)
  if (outcome.error) {
    packageFeedback.value = { kind: 'error', text: outcome.error }
    return
  }
  packageFeedback.value = {
    kind: 'ok',
    text: `校样包导入成功：新增演算 ${outcome.addedRuns} 份、签发布置单 ${outcome.addedHandoffs} 份。`
      + (outcome.skippedRuns > 0 ? `已存在的 ${outcome.skippedRuns} 份演算按编号跳过，未重复新增。` : '本机台账记录保持原样。'),
  }
  if (outcome.selectedRunId) choose(outcome.selectedRunId)
}
function onExportPackage() {
  exportProofPackage(buildProofPackage(app.state))
}
</script>

<template>
  <main>
    <SectionHead :title="meta.modules[3]" hint="核对输入快照与演算结论，签发课堂布置单，并通过校样包在两台电脑之间交接。" />
    <div v-if="run" class="work-grid">
      <div class="result-stack">
        <section class="panel"><h2>演算历史</h2><div class="run-list">
          <button v-for="row in app.state.runs" :key="row.id" class="run-choice" :aria-pressed="run.id === row.id" @click="choose(row.id)">
            <strong>{{ row.scenario }}</strong><small>{{ rowTime(row.at) }} · {{ row.inputs.length }} 条输入<template v-if="row.readings && row.readings.length"> · 读数快照</template></small>
          </button>
        </div></section>
        <section class="panel">
          <div class="actions"><h2>交接凭证</h2><StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '已签发' : '待签发' }}</StatusPill></div>
          <p v-if="signed" class="signed-note">{{ signed.note }}<br /><small>{{ rowTime(signed.at) }}</small></p>
          <label v-else class="field"><span>交接说明</span><textarea v-model="note" rows="3" :disabled="app.state.role !== 'reviewer'" /></label>
          <div class="actions action-row">
            <AppButton v-if="!signed" primary :disabled="app.state.role !== 'reviewer'" @click="error = workspace.sign(run.id, note)">{{ meta.handoff }}</AppButton>
            <AppButton :disabled="!signed || !canExchange" @click="exportHandoff(run, signed)">导出凭证</AppButton>
          </div>
          <p v-if="error" class="feedback" role="alert">{{ error }}</p>
          <p v-if="!signed && app.state.role !== 'reviewer'">请切换到复核员签发。</p>
        </section>
        <section class="panel" data-testid="handoff-readings">
          <div class="readings-title">
            <h2>本次演算的记录读数</h2>
            <StatusPill :tone="signed ? 'good' : 'neutral'">{{ signed ? '布置单签发快照' : '演算使用读数' }}</StatusPill>
          </div>
          <p class="readings-note">读数随演算一并保存为快照；台账之后的录入或修改不会改动这份快照，签发表的六条读数与结论始终以签发或导入时的内容为准。</p>
          <RecordTable :items="readings" :fields="fields" :editable="false" />
        </section>
      </div>
      <ResultPanel :result="run.result" />
    </div>
    <section v-else class="empty">暂无结果。<RouterLink class="app-link" to="/workbench">前往{{ meta.modules[2] }}</RouterLink></section>

    <section class="panel package-panel" data-testid="package-panel">
      <h2>校样包交接</h2>
      <p class="package-lead">校样包是单个 JSON 文件，包含一份已签发的课堂布置单、一份未签发演算，以及两次演算各自使用的记录读数。导入时整包校验后一次性写入：失败保留原批次；同一份包重复导入按演算编号去重，不会新增演算；本机台账里的修改与补测线不受影响。</p>
      <div class="package-grid">
        <div class="package-card">
          <h3>导出校样包</h3>
          <p>把当前工作区的全部演算、签发记录与每份演算的读数快照打包，交给另一台电脑的助教导入；包内每份演算的读数都随包导出。</p>
          <div class="actions">
            <AppButton primary data-testid="export-package" :disabled="!canExchange || app.state.runs.length === 0" @click="onExportPackage">导出校样包 JSON</AppButton>
          </div>
        </div>
        <div class="package-card">
          <h3>导入校样包</h3>
          <p>选择对方带来的校样包文件后导入。已存在的演算与签发单自动跳过，本机记录页面的读数与新增补测线保持不变。</p>
          <label class="field package-file-field"><span>校样包文件</span>
            <input type="file" accept="application/json,.json" data-testid="package-file-input" :disabled="!canExchange" @change="onFileChange" />
          </label>
          <div class="actions action-row">
            <AppButton primary data-testid="import-package" :disabled="!canExchange || !packageFile" @click="onImportPackage">导入校样包</AppButton>
            <span v-if="packageFile" class="package-file-name" data-testid="package-file-name">{{ packageFile.name }}</span>
          </div>
          <p v-if="packageFeedback" :class="['feedback', packageFeedback.kind === 'ok' ? 'feedback-ok' : '']" :role="packageFeedback.kind === 'error' ? 'alert' : 'status'" data-testid="import-feedback">{{ packageFeedback.text }}</p>
          <p v-if="!canExchange" class="feedback">访客身份不能导入或导出校样包，请切换到录入员或复核员。</p>
        </div>
      </div>
    </section>
  </main>
</template>

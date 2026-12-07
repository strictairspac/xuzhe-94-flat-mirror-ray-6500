# 折镜课堂·反射落点校样

折镜课堂的助教在课前试排纸面光路教具。小组把六条测试光线的起点与方向登记在坐标纸上，复核光线有没有碰到镜面、反射后有没有落在接收靶。

## 业务模块

1. 课堂光路总览
2. 入射光线台账
3. 反射落点试摆
4. 助教布置交接
5. 演算对照

核心数据包括 测试射线、有限反射镜、接收靶段。

## 浏览器计算

在二维纸面先求入射射线与有限镜段的交点，再按镜面法线求反射方向。反射线与靶所在直线相交才报告横向偏移，并用有限靶宽判定命中。坐标图显示镜面、靶面与相关射线路径。

预置方案和演示资料由 `src/domain/` 提供。记录、演算快照和交接凭证存入当前站点的浏览器存储。每次演算保存输入名称、参数、结果以及当时引用的记录读数快照；已有签发记录可随结果导出 JSON。首次打开时装载样例，刷新时保留浏览器状态。

## 校样包跨机交接

「助教布置交接」页提供校样包的导出与导入，用于两台电脑之间交换六条测试光线的校样：

- **导出校样包**：单个 JSON（`kind: zhejing-proof-package`）包含当前工作区的全部演算、每份演算对应的签发单（如有），以及每份演算各自使用的记录读数。包内一份已签发的课堂布置单与一份未签发演算即为演练中的两件交接物。
- **导入校样包**：先整包解析与结构校验，再在内存中合并，最后一次性写入浏览器存储。任一条演算不完整或 JSON 无法解析都会取消导入，原批次保持不变。
- **合并口径**：本机台账（含中区比对线 -94 改 -96、新增右区补测线等本机修改）一律不被包内记录覆盖；包内演算与签发单按编号（`run.id` / `runId`）去重，同一份包重复导入不会新增演算或签发。
- **快照一致性**：签发表展示的是演算携带的读数快照与结论，因此导入后签发单的六条读数（含中区比对线 -94）和结论保持原样，而本机台账与新补测演算继续使用改后的 -96。
- 导入同时兼容旧版单凭证导出 `{ workspace, run, handoff }`、`{ runs, handoffs }` 状态片段以及 `signed` / `trial` 扁平写法；访客身份不可导入或导出。

## 使用方式

```sh
docker compose up -d --build --wait
```

访问 http://localhost:18878。可在命令前添加 `FRONTEND_PORT=其他端口`。容器运行生产版静态页面，NGINX 对前端路由做回落。结束使用后执行 `docker compose down`。

本地开发使用 Node.js 22.23.4。执行 `npm ci` 和 `npm run dev`，生产构建执行 `npm run build`。

| 演示身份 | 录入记录 | 运行演算 | 签发 | 导出签发凭证 |
|---|---|---|---|---|
| 录入员 | 是 | 是 | 否 | 是 |
| 复核员 | 否 | 是 | 是 | 是 |
| 访客 | 否 | 否 | 否 | 否 |

这些身份用于离线演示流程和页面权限。同一浏览器站点上的人可通过页面切换身份，生产部署需要另行引入身份验证才能强制实施访问控制。

## 业务演练

1. 在坐标纸上核对横向向右、纵向向下的读数方向。
2. 逐条登记模拟入射光的起点和顺时针角度。
3. 用宽靶校样档复核镜上交点和靶面偏移。
4. 切到窄靶读数档，找出落到接收靶外的光线。
5. 旋转试摆镜段，核对射线是否仍向接收靶传播。
6. 签发包含镜位、靶位和逐条结果的课堂布置单。

## 技术栈

Vue 3.5.47, Vue Router 5.6.1, Pinia 4.1.0, Element Plus 2.14.9, Vite 8.4.1, TypeScript 6.0.3, Node.js 22.23.4, Web Storage, NGINX, Docker Compose

## 目录结构

```text
src/                         浏览器端应用
  main.ts                    挂载 Vue、Pinia、路由和 Element Plus 组件
  Shell.vue                  全局导航与演示身份切换
  router.ts                  五个业务页面的路由与默认跳转
  store.ts                   Pinia 工作区状态与更新订阅
  library.ts                 Element Plus 按钮与状态标签封装
  library-components.d.ts    全局组件的模板类型声明
  domain/                    本项目的业务数据和计算
    records.ts               「入射光线台账」的录入字段与初始样例
    controls.ts              「反射落点试摆」的参数与对比方案
    analysis.ts              按镜面几何反射光线并校核有限镜宽和接收靶落点
  pages/                     路由页面
    Overview.vue             「课堂光路总览」的示例图与当前进度
    Records.vue              「入射光线台账」的维护、检索和分组筛选
    Workbench.vue            「反射落点试摆」的参数调整、选样与复核结果
    Handoff.vue              「助教布置交接」的历史、签发与凭证下载
    Compare.vue              「演算对照」对照两次演算的参数、输入、指标和发现
  components/                跨页面的界面组件
    FieldInput.vue           按字段类型显示数值、文本或选项输入
    MetricsStrip.vue         显示关键指标及读数口径
    PlotPanel.vue            把计算结果绘制成条形图或几何图
    RecordEditor.vue         编辑记录与确认删除
    RecordTable.vue          显示业务明细并进入编辑
    ResultPanel.vue          组织计算结论、指标、图表与逐项发现
    ScenarioPicker.vue       切换业务预设
    SectionHead.vue          统一页面标题与操作区
  core/                      共享数据模型与本地工作流
    types.ts                 录入记录、计算结果、快照和身份类型
    workspace.ts             项目信息、路由路径、角色权限与数字显示
    state.ts                 协调记录更新、演算与交接签发
    storage.ts               站点隔离存储、样例装载与读写保护
    validation.ts            字段范围、选项和输入转换规则
    records.ts               记录查找、分组与选样
    exports.ts               创建和下载交接凭证与校样包 JSON
    package.ts               校样包构建、容错解析、整包校验与幂等合并
  styles/                    界面样式
    base.css                 配色、字体、表单元素与通用样式
    layout.css               导航、页面栅格和响应式布局
    results.css              指标、分析图和复核结果的样式
brief.json                   场景信息、页面标题、主题色与演示流程
index.html                   Vite 应用入口文档
package.json                 运行脚本与锁定的直接依赖
package-lock.json            npm ci 使用的完整依赖锁
vite.config.ts               Vue 插件及生产构建配置
tsconfig.json                TypeScript 和 Vue 模板类型检查配置
Dockerfile                   Node.js 构建与 NGINX 静态发布
compose.yaml                 前端服务、监听端口与健康检查
nginx.conf                   静态资源缓存、健康检查和前端路由回落
.env.example                 前端端口 FRONTEND_PORT 的配置样例
.dockerignore                排除依赖、日志和本地构建目录
.gitignore                   排除本地开发产物与环境文件
```

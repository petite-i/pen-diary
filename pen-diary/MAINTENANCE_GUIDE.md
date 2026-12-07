# 拾日功能缺陷修改教程

适用项目：当前仓库中的 QuietDiary / 拾日 Windows 离线应用。本文根据现有源码编写，示例是后续修改的操作参考，**并不表示这些改动已经应用到程序中**。

文档中的文件名和命令均相对于项目根目录 `C:\Users\petite i\Desktop\pen`。可在编辑器中按文件名打开，再搜索给出的函数名或选择器；不要依赖容易变化的行号。

## 1. 先判断问题属于哪一层

| 想修改的内容 | 首先查看 | 相关测试 |
| --- | --- | --- |
| 全局字体、基础文字颜色、左侧导航 | `src/renderer/styles.css` | `tests/e2e/layout.spec.ts` |
| 日历字号、格子高度、按钮、弹窗外观 | `src/renderer/ui.css` | `tests/e2e/layout.spec.ts`、`calendar.spec.ts` |
| 日历标题数量、月份切换、日期跳转 | `src/renderer/features/Calendar.tsx` | `tests/e2e/calendar.spec.ts` |
| 月历日期生成、干支年份 | `src/shared/rules.ts`、`src/shared/calendar.ts` | `tests/unit/calendar.test.ts` |
| 页面导航、日期列表、详情、删除确认 | `src/renderer/App.tsx` | `tests/e2e/crud.spec.ts`、`calendar.spec.ts` |
| 弹窗关闭、焦点、遮罩 | `src/renderer/components/Modal.tsx` | `tests/e2e/calendar.spec.ts`、`crud.spec.ts` |
| 编辑表单、保存提示、未保存提醒 | `src/renderer/features/Editor.tsx` | `tests/e2e/crud.spec.ts` |
| 数据字段和格式校验 | `src/shared/contracts.ts` | `tests/unit/rules.test.ts`、集成测试 |
| 日期顺序、全天、搜索、排序 | `src/shared/rules.ts` | `tests/unit/rules.test.ts` |
| 事件保存、Tag 创建及关联 | `src/main/services/events.ts` | `tests/integration/store.test.ts` |
| Tag 管理、检索页面 | `TagsPage.tsx`、`SearchPage.tsx`，位于 features 目录 | `tests/e2e/search-tags.spec.ts` |
| 图片选择、缩略图、全屏查看 | `MediaInput.tsx`、`Attachments.tsx`，位于 features 目录 | `tests/e2e/media*.spec.ts` |
| 图片格式、路径、暂存和清理 | `src/main/services/media.ts` | `tests/integration/media.test.ts`、`tests/e2e/security.spec.ts` |
| 导出日期范围和按钮 | `src/renderer/features/ExportPage.tsx` | `tests/e2e/export.spec.ts` |
| Word 字体、字段、图片和去重 | `src/main/services/export.ts` | `tests/integration/export.test.ts` |
| 本地 JSON、事务和恢复 | `src/main/storage/store.ts` | `tests/integration/store.test.ts`、`recovery.test.ts` |
| 数据文件夹位置 | `src/main/paths.ts`、`src/main/index.ts` | `tests/unit/paths.test.ts`、`tests/e2e/portable.spec.ts` |
| 前后端调用、系统文件选择框 | `src/shared/contracts.ts`、`src/preload/index.ts`、`src/main/index.ts` | 对应集成测试及 E2E |

原则：外观问题先改 CSS；页面交互改对应组件；共用规则改 shared；文件读写留在 main。不要为修复文字颜色去改存储，也不要让 React 页面直接读写文件。

## 2. 每次修改的标准流程

1. 写下复现步骤、实际结果、预期结果，记录窗口尺寸和缩放比例。
2. 关闭应用后备份整个数据目录，包括 JSON、media 及可能存在的事务文件。开发默认是 `dev-data`，打包应用默认是可执行文件同级 `data`；以应用左下角显示的实际位置为准。
3. 若目录已纳入 Git，执行 `git status --short`，辨认已有修改，不能覆盖他人的工作。当前交付目录未检测到 Git 仓库，请先备份待修改源码；不要将 Git 命令失败误认为应用故障。
4. 先运行有关测试，确认修改前的基线。缺陷修复应补一个修改前失败、修改后通过的回归测试。
5. 一次只修改一类问题，保留原始业务约束。
6. 运行该阶段测试，失败则定位并修复，成功后再做下一类修改。
7. 全部完成后执行 `pnpm test:all`，记录结果及未能验证的环境事项。

PowerShell 常用命令，逐行执行：

```powershell
Set-Location 'C:\Users\petite i\Desktop\pen'
pnpm dev
```

`pnpm dev` 用于启动 Electron 开发应用，保持该终端运行；测试命令另开终端执行。若依赖未安装，先执行 `pnpm install --frozen-lockfile`，失败时排查网络及锁文件，不随意升级依赖。

```powershell
pnpm typecheck
pnpm lint
pnpm test
pnpm test:integration
pnpm build
pnpm test:e2e
pnpm test:all
```

`test:all` 当前依次运行类型检查、ESLint、全部 Vitest 测试、构建、Windows 目录打包、Playwright E2E。它不等同于最终 ZIP 发布，也不等同于人工打开 Word 检查排版。生成发布 ZIP 使用 `pnpm dist:win`。

单独运行一组测试：

```powershell
pnpm exec vitest run tests/unit/calendar.test.ts
pnpm exec vitest run tests/integration/export.test.ts
pnpm build
pnpm exec playwright test tests/e2e/calendar.spec.ts tests/e2e/layout.spec.ts
```

E2E 使用 `electron.launch({ args: ['.'] })` 启动构建后的应用，**修改源码后必须先构建**，否则可能测到旧产物。`portable.spec.ts` 还涉及打包应用，完整回归优先使用 `test:all`。

## 3. 字体、颜色与常见外观修改

### 3.1 全局字体和默认文字颜色

现象：正文看起来太小、字体不合适，或者默认文字颜色偏淡。

打开 `src/renderer/styles.css`，搜索 `body`。当前字体是 `"Segoe UI","Microsoft YaHei",sans-serif`，文字色为 `#263531`，页面背景为 `#f5f7f6`。

例如，在原有 body 规则中调整这些属性：

```css
body {
  font-family: "Microsoft YaHei", "Segoe UI", sans-serif;
  font-size: 15px;
  color: #202824;
  background: #f4f6f5;
  letter-spacing: 0;
}
```

这不是让你替换整个 body 规则，原来的 `margin:0` 等属性应保留。只有继承默认字体和颜色的元素会跟随变化；写了独立 `font-size` 或 `color` 的元素不会自动改变。

检查：中文、英文、数字、表单、导航，分别在 100%、125%、150%、200% 缩放下观察。字体只应使用系统已有字体或合法随应用提供的字体，不依赖联网加载。

### 3.2 只改某一类文字

在 `src/renderer/ui.css` 中定位：

| 文字位置 | 选择器 | 当前值得注意的属性 |
| --- | --- | --- |
| 页面副标题、日期提示 | `.page-heading p,.secondary` | `font-size:13px`、`color:#78847e` |
| 月历顶部星期 | `.weekdays span` | `font-size:12px` |
| 日期数字 | `.day-number` | `font-size:13px` |
| 月历中的事件标题 | `.day-event` | `font-size:11px`、单行省略 |
| 搜索结果标题 | `.event-card strong` | `font-size:16px` |
| 搜索结果摘要 | `.event-card .excerpt` | `font-size:13px`、三行截断 |
| 详情正文 | `.prose` | `line-height:1.8`、保留换行 |
| 弹窗标题 | `.modal h2` | `font-size:20px` |
| 表单标签 | `label` | `font-size:13px` |

只想让详情正文变大，可修改 `.prose`，例如增加 `font-size:16px`，不要修改所有 `p`。只想改变搜索页时间颜色，可新增更精确的 `.event-card .secondary` 规则，不要把全局提示都一起改色。

### 3.3 主按钮、悬停、危险操作

默认按钮在 `styles.css` 的 `button`、`button:hover`；主按钮在 `ui.css` 的 `.primary`、`.primary:hover`；危险操作搜索 `.danger`。

例如调整主按钮：

```css
.primary { background: #216d58; color: #fff; border-color: #216d58; }
.primary:hover { background: #195442; }
```

同时检查普通、hover、focus-visible、disabled 状态。不要去掉焦点轮廓，不能只凭颜色区分危险操作和普通操作；继续保留明确按钮名称及确认弹窗。

### 3.4 边框、圆角、阴影和导航

- 普通按钮边框及圆角：`styles.css` 中的 `button`。
- 输入框：`ui.css` 中的 `input,textarea,select`。
- 日历分隔线：`.calendar-grid` 和 `.day`，两处颜色需协调。
- 普通弹窗：`.modal` 的 `border-radius`、`box-shadow`。
- 左侧宽度：`styles.css` 中 `.shell` 的 `grid-template-columns:210px 1fr`。
- 导航选中项：`nav button.active`；站点名称：`h1`；英文小字：`h1 span`。

不要把日历按钮改成圆角卡片导致网格断裂，也不要通过固定页面宽度解决文字挤压。修改侧栏宽度后，要一起核对 `ui.css` 的 1000px、760px、600px 断点。

### 3.5 改了没有效果的排查顺序

1. 是否改到了实际加载的文件，而不是 `out` 或发布目录中的生成文件？
2. 同一选择器是否在文件后面再次定义？当前 CSS 多为压缩单行，用搜索定位比行号可靠。
3. 是否被 `@media(max-width:760px)` 或 `@media(max-width:600px)` 覆盖？
4. 是否存在更高优先级选择器或 React `style={{ ... }}`？Tag 的文字颜色就是内联样式。
5. 是否重新构建并重新启动了打包应用？开发应用与发布应用的数据和产物不是同一份。

不要直接添加 `!important` 掩盖问题。先查计算样式及匹配规则，再修正真正生效的位置。

## 4. 日历修改教程

### 4.1 日期数字由 13px 调大到 16px

文件：`src/renderer/ui.css`，搜索 `.day-number`。

1. 将桌面基础规则中的 `font-size:13px` 改为 `16px`。
2. 查找 600px 断点中的 `.day-number{font-size:11px}`；根据窄屏目标明确设置，例如 `13px`。只改基础值不会改变这个断点下的效果。
3. 检查 `.day.today .day-number`：当前有圆形边框和 padding，放大字体后可能使圆形变扁。
4. 若需要稳定圆形，可将今日数字改为固定尺寸的居中盒子，同时保留原有颜色、边框与阴影：

```css
.day.today .day-number {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 30px;
  height: 30px;
  padding: 0;
  border-radius: 50%;
}
```

示例尺寸需要按最终字号验证，不是所有字号通用。今日徽标变高后，还需检查日期下方三条标题是否能容纳。

验收：一位数和两位数、今日、选中日期、跨月日期均无遮挡；日历仍是 7 列 42 格。运行 `calendar.spec.ts` 与 `layout.spec.ts`，再补具体字号或元素边界断言。

### 4.2 日期格高度和内部间距

定位 `.calendar-grid` 的 `grid-auto-rows:minmax(100px,1fr)`，以及 `.day` 的 `padding:9px`、`gap:3px`。

例如桌面最小高度改为 116px：

```css
.calendar-grid { grid-auto-rows: minmax(116px, 1fr); }
```

同时核对 1000px 断点中的 94px 和 600px 断点中的固定 86px。窄屏固定高度尤其容易在字号增大后裁切标题。

验收不只是“页面没有横向滚动条”：还要检查六行日历的纵向滚动、底部日期可访问、标题未被格子裁掉、鼠标点击目标未错位。

### 4.3 事件标题字号、数量和省略方式

标题样式在 `.day-event`，目前基础 11px，760px 下 10px，600px 下 9px。单行省略由 `white-space:nowrap`、`overflow:hidden`、`text-overflow:ellipsis` 实现。

预览数量在 `src/renderer/features/Calendar.tsx`：搜索 `list.slice(0, 3)`、`list.length > 3`、`list.length - 3`。若已确认需求从 3 条改为 4 条，三处必须一致；建议组件内定义一个 `previewLimit`，三处引用它，避免漏改。

注意：当前 `tests/e2e/calendar.spec.ts` 明确要求三条预览。只有产品验收标准确实改变时才能同步改成四条，并保留“完整日期列表仍有全部事件”“超出数量显示正确”的断言。不能为了让代码通过而删掉原测试。

若改为两行标题，格子高度也要增加；日期弹窗中完整标题必须保留，不能把长标题直接截断后存进 JSON。

### 4.4 今日、选中、有事件、跨月状态颜色

| 状态 | 选择器 |
| --- | --- |
| 今日数字圈 | `.day.today .day-number` |
| 选中日期背景与内边框 | `.day.selected` |
| 有事件日期背景 | `.day.has-events` |
| 非当前月份日期 | `.day.muted` |

一个日期可以同时具有这些类。当前 `.day.selected` 出现在 `.day.has-events` 后，选中背景会覆盖有事件背景；今日圈单独作用于数字，不会被格子背景替代。

测试组合：今日且有事件、今日且选中、选中且有事件、跨月且有事件。若需要特殊组合，增加明确的组合选择器，不要随意调换全局规则导致其他状态退化。

### 4.5 月份导航、跳转和“今日”

文件：`Calendar.tsx`。月份状态是 `month`，选中状态是 `selected`；切月使用 `addMonths`，跳转弹窗用 `dateSchema` 校验日期。

当前“今日”只回到当前月份并选中今天，不自动打开日期详情；跳转也只切换月份和选中日期。若希望点击后打开事件列表，需要在需求确认后调用 `onDay`，并测试弹窗关闭后的返回位置。

边界为 1900-01 至 2099-12。修改边界不能只改按钮的 `disabled`：还要同步 `contracts.ts` 的 `dateSchema`、所有日期输入框 min/max、生成日历中边界外日期禁用和测试。

月历日期由 `rules.ts` 的 `monthDays` 生成，目前周一开头、固定 42 格。修改周起始日时，要一起调整页面星期标题和单元测试，不要只交换“一二三四五六日”的显示文本。

### 4.6 干支年份显示

文件：`src/shared/calendar.ts` 中的 `ganzhi`，调用处在 `Calendar.tsx`，测试在 `tests/unit/calendar.test.ts`。

当前按展示月份第一天计算农历干支，春节前后可能与公历年份不同。不要简单用公历年份取模替换农历库。若要改为“按选中日期计算”，需要明确改变调用参数，并增加同一年春节前后的测试。

## 5. 弹窗、层级返回与详情

### 5.1 弹窗宽度和高度

普通弹窗定位 `ui.css` 的 `.modal`：宽度为 `min(660px,calc(100vw - 48px))`，最大高度为 `85vh`，内容可滚动。要加宽编辑表单，可将 660px 改成目标值，但应保留视口约束。

`.modal.full` 是图片全屏模式，不应跟普通编辑弹窗一起改。窄屏断点还有单独 width 和 padding，需要同时检查。

如果只想加宽某一种弹窗，应给 Modal 增加可选样式参数并仅在该调用处使用，不要修改所有弹窗的公共宽度。参数扩展后运行类型检查，并覆盖普通、嵌套和全屏弹窗测试。

### 5.2 Escape、关闭按钮与未保存提醒

`Modal.tsx` 使用 Radix Dialog 管理焦点，关闭按钮使用 Lucide 的 X；点击外部默认不关闭。`onCloseAutoFocus` 会尝试恢复先前焦点。

编辑器的关闭回调不是直接 close，而是 `Editor.tsx` 的 `requestClose`：保存/导入中拦截关闭，有未保存内容则弹出放弃确认。修改关闭行为时，X、Escape、取消按钮必须走一致规则，不能绕过提醒。

验证：打开编辑器后修改文字，分别用 X、Escape、取消关闭；点击“继续编辑”内容仍在；放弃后返回上一层；键盘 Tab 不跑到背景页面；关闭后焦点恢复到合理位置。

### 5.3 层级返回、删除和详情刷新

`App.tsx` 的 `stack` 保存 day/detail/edit/delete 层，`push` 添加、`pop` 返回。不要通过关闭整个 stack 修复某层关闭问题，否则会丢失日期列表上下文。

删除成功后会移除与事件 ID 相关的详情和删除层。验证新建、编辑、删除后日期列表和搜索结果均更新；重启后数据一致；不要只让当前界面隐藏记录而不真正调用主进程删除。

详情正文在 `App.tsx` 的 `.prose`，完整标题在 Modal 标题中。对长文本保留换行和自动换行，避免使用不受控 HTML 渲染，不能为了排版引入脚本注入风险。

## 6. 事件编辑、校验和字段扩展

### 6.1 表单标签、正文高度和布局

打开 `Editor.tsx`，搜索 `register('title')`、`register('content')`、`register('location')`。中文标签可在 JSX 中修改，正文初始高度来自 `textarea rows={7}`；列布局来自 `ui.css` 的 `.two-columns`。

修改标签后检查使用 `getByLabel` 或按钮名称定位的 E2E，确保新标签仍与输入框正确关联。仅改显示名称不需要改 JSON 字段名。

### 6.2 全天、起止时间与错误提示

真正的共享规则是 `rules.ts` 的 `normalizeDraft`：

- 全天事件的时间被清为 null。
- 非全天但时间不完整时，当前规则会转成全天。
- 已完整提供的时间必须符合 24 小时格式。
- 开始不得晚于结束，相等允许。

修改时先在 `tests/unit/rules.test.ts` 补用例，再改规则，最后测编辑器。不能只在前端按钮中限制，`EventService.save` 也要继续调用共享校验。

提示“暂无时序之力”同时出现在规则、范围 schema、搜索页面及编辑器的错误判断中。若改成直白提示，应搜索全部引用并统一处理，避免编辑器因为字符串不匹配退回泛化提示。更大规模重构可设计错误码，但不必为改一句提示引入全局重构。

### 6.3 保存失败、重复提交和删除

调用链为 `Editor -> window.diary.save -> preload -> main -> MediaService / EventService -> Store`。

排查时区分：表单校验失败、IPC 返回失败、媒体准备失败、事务写入失败。失败不能显示“保存成功”，不能关闭编辑器丢掉草稿，不能在写入失败后只更新 React 状态。

新增测试至少覆盖保存失败保留内容、重复点击不产生重复事件、更新不存在的 ID 被拒绝、删除后重启不再出现。事务失败的恢复应测 Store，而不是靠 UI 延迟绕过。

### 6.4 新增一个持久化字段的完整路径

例如新增“心情”，不是只在表单加一个 input：

1. 先确定字段类型、默认值、是否导出以及旧数据兼容策略。
2. 修改 `contracts.ts` 的 schema 和派生类型；当前 schema 是 strict，多余字段会被拒绝。
3. 修改 `blankDraft`；检查 `editDraft`、`normalizeDraft` 对新字段的保留及校验。
4. 修改 Editor 的默认值、注册字段、脏状态及提示。
5. 检查 EventService 保存以及 Store 读取校验。
6. 修改详情展示，按需求修改搜索或导出映射。
7. 给现有 JSON 制定显式迁移方案；不能直接把 schemaVersion 从 1 改成 2，就宣称完成兼容。
8. 补旧数据读取、新建、编辑、重启、导出测试，再执行全量回归。

没有默认值或迁移的必填字段可能让用户所有旧日记无法启动，这类改动必须先用备份副本验证。

## 7. Tag 创建、改名、颜色和删除

### 7.1 新 Tag 默认颜色

默认色板在 `src/main/services/events.ts` 顶部的 `colors` 数组。新 Tag 根据当前数量轮流取色。改这个数组只影响以后创建的 Tag，不会改变已存储 Tag 的颜色。

已有 Tag 请用 Tag 管理页修改；颜色写在 `tags.json`，由 `TagsPage.tsx` 的颜色输入框提交 `updateTag`。详情和搜索结果用 `style={{ color: tag.color }}`，因此普通 CSS 的 `.tags { color:... }` 不会覆盖每个 Tag 的内联颜色。

验收：改色并保存后，管理页、详情、检索显示一致，重启后仍保留。极浅颜色在白底上难辨认，应检查可读性；不能仅检查色值成功写入。

### 7.2 创建、改名和去重

当前从事件编辑器添加 Tag；保存事件时 `EventService.save` 会创建不存在的名称，忽略空白并按不区分大小写复用已有名称。管理页不提供独立创建按钮。

改名校验在 `updateTag`，不允许与其他 Tag 重名。修改去重规则时，Editor 的 `addTag`、EventService、Store 的名称唯一性校验要一致，不能只在前端允许重名而后端仍拒绝。

验证空名称、前后空格、中文长名称、大小写重复、改名冲突、取消保存和保存失败。原有事件应通过 tag ID 继续关联，不要靠名称字符串建立关联。

### 7.3 删除 Tag 不是删除事件

`EventService.deleteTag` 删除 Tag，并从所有事件的 `tagIds` 中解除关联。正文和事件必须保留。增加或修改删除交互时保留确认弹窗。

测试：建立多个关联事件，删除 Tag，检查事件数量和正文不变、引用清除、重启无悬空引用。对应测试为 `store.test.ts` 和 `search-tags.spec.ts`。

## 8. 搜索与排序

页面入口 `SearchPage.tsx`；过滤和排序规则在 `rules.ts` 的 `search`、`matches`、`compareEvents`。

当前行为：

- 关键词搜索标题、正文、地点，不区分大小写，去除关键词两端空格。
- 日期按区间相交筛选，跨越筛选日期的事件也命中。
- 多 Tag 使用 OR，命中任一个所选 Tag 即可。
- 不同维度组合使用 AND。
- 起始日期升序，同日全天优先，再按起始时间，最后按 ID 稳定排序。
- 关键词防抖 180ms，先显示 50 条，加载更多再增加 50 条。

### 修改例子

“多 Tag 必须全部命中”：在确认需求后，将 `matches` 的 `filter.tagIds.some(...)` 改为 `every(...)`，保留空数组等于不过滤的分支；增加只命中一个、命中全部、没有所选 Tag 的单元用例。

“最新在前”：先决定只影响搜索还是日历、导出也一起改变。公共 `compareEvents` 被多处使用，仅搜索倒序应在搜索路径处理，不要无意改变 Word 顺序及日期列表。

“摘要显示更多”：修改 `.event-card .excerpt` 的 `-webkit-line-clamp:3`，并用长文本验证卡片高度和点击区域。完整正文仍在详情中显示。

“搜索慢”：先查看 `tests/unit/performance.test.ts`、`tests/e2e/performance.spec.ts`，测量过滤和渲染分别耗时，不要通过移除结果或降低数据规模让测试通过。调整分页时检查筛选变化后 limit 会重置。

运行 `rules.test.ts` 和 `search-tags.spec.ts`，并验证重置按钮清空关键词、日期和 Tag，非法日期范围有错误提示，空结果不报错。

## 9. 图片导入、缩略图和全屏查看

### 9.1 缩略图大小与裁切

显示尺寸在 `ui.css` 的 `.thumbnails>button,.thumbnails>div`，当前 120px × 100px。`.thumbnails img` 使用 `object-fit:cover`，会裁切边缘；改为 `contain` 可显示完整图片，但会留空白。

主进程生成缩略图在 `MediaService.bytes`，当前限制为 400 × 300、等比缩放、不放大。显示尺寸和生成像素不是同一个概念；放大 CSS 可能使缩略图模糊，盲目提高生成像素会增加内存消耗。

检查横图、竖图、方图、长文件名、多图换行和移除按钮，不能覆盖到相邻缩略图。

### 9.2 导入格式、暂存与取消

导入入口在 `MediaInput.tsx`，实际检查在 `MediaService.import`，当前支持 JPG、PNG、GIF、WEBP。主进程通过图片内容解析格式，而不只是文件扩展名。

新增格式时同时检查系统选择框、attachmentSchema 的路径和 mime、MediaService 的映射与清理正则、自定义协议响应、Word 转换和测试样本。不能仅把文件选择框的扩展名列表加长。

图片先进入 `.staging`，保存前 prepare 到 media，事件提交后清理暂存及未使用文件。取消编辑应清除临时导入，不影响已保存图片。不得在事件成功提交前清理仍被旧记录使用的文件。

测试：真实四种格式、伪装扩展名、损坏图片、多图中某张失败、导入期间关闭/保存、放弃编辑、重启清理。使用 `media.test.ts`、`media-import.spec.ts`、`media.spec.ts`。

### 9.3 全屏查看和缺失附件

查看器在 `Attachments.tsx`，`index` 为当前图片，左右按钮在两端禁用。`Picture` 通过 `diary://media/<id>` 加载，失败时显示“附件不可用”，不会让正文消失。

全屏布局在 `.modal.full`、`.viewer`、`.viewer img`。改变图片最大高度时，留出标题和关闭按钮空间。若增加键盘左右切换，监听只应在查看器打开时生效，并在关闭时清理。

缺失附件先核对文件、相对路径、协议和权限，不要直接删除 JSON 中的附件字段来隐藏错误。缩略图缺失与原图缺失都应有回归测试，关闭查看器后应回到详情层。

## 10. Word 导出修改

### 10.1 字体、字号、颜色和页面边距

打开 `src/main/services/export.ts`，搜索 `new Document`。这与网页 CSS 完全独立，修改 `.prose` 不会改变 Word。

当前默认正文为微软雅黑、`size:22`、`color:'222222'`。docx 字号单位是半磅：22 为 11pt，24 为 12pt。颜色是无井号的十六进制值，不能写 CSS 的 `#222222`。

例如将正文改为 12pt：只改 `styles.default.document.run.size` 为 24。标题、一级标题和日期时间 TextRun 分别有独立字号，若需要一起放大应分别检查。

页面 size 和 margin 使用 twip，1 英寸为 1440 twip。当前是 A4 尺寸、四边约 2cm。增大边距后需检查图片是否超出正文宽度，不要把 px 直接当 twip。

### 10.2 字段和顺序

`exportRecords` 决定导出记录字段；`exportWord` 决定段落顺序。目前包括标题、日期时间、正文、地点和图片，不包括 Tag、内部 ID、更新时间。

若只调整地点前后顺序，移动对应 Paragraph 即可。若新增 Tag 导出，这是验收规则变更：当前集成测试明确断言 Tag 不出现，必须先确认需求，更新字段映射并补新测试，不能直接删掉“不导出内部字段”的保护。

正文按 `\n` 分段，调整段间距在 `spacing`；修改后同时检查空行、长中文、跨页标题和图片前后分页。

### 10.3 图片尺寸与缺失附件

图片先转换为 PNG，再按最大 550 × 650 的显示范围等比插入；转换前也有 1400 × 1600 的像素上限。改变大小时保留宽高比、不放大小图，并核对 A4 可用区域。

当前 GIF 导出使用静态图像，不是 Word 中播放动画。缺失或转换失败的图片产生占位文字并增加 unavailable 数量，不阻止正文导出。

测试应检查 docx 中的图片条目、关系、实际图像格式和缺失提示，而不只检查 `.docx` 文件存在。

### 10.4 日期范围、去重、取消和失败

UI 在 `ExportPage.tsx`，初始范围是当月。范围由 `rangeSchema` 校验，主进程导出时仍会重新校验。

`exportRecords` 通过对事件过滤并使用 `ranges.some(...)` 命中多个范围，同一事件只输出一次。不要改成“每个范围导出一遍再拼接”，否则重叠范围会重复。

测试覆盖重叠区间、跨天事件、空范围、逆序范围、无事件、取消系统保存框、目标文件占用。无事件导出失败时不能覆盖已有正常文档；目前使用 atomicWrite 写入。

相关测试：`tests/integration/export.test.ts`、`tests/e2e/export.spec.ts`。修改样式后还应使用本机 Word 打开中文、多页、多图文档，检查分页和阅读效果；XML 测试不能代替视觉验收。

## 11. 本地数据、路径与事务安全

### 11.1 数据目录和文件结构

`src/main/paths.ts` 区分开发与打包目录；实际启动入口还在 `src/main/index.ts`。测试使用 `DIARY_TEST_DATA` 隔离目录，不能让测试读写真实日记。

主要文件：

```text
data/ 或 dev-data/
  events.json
  tags.json
  media/
  .staging/
  .pending-transaction.json  # 仅待提交/恢复时可能出现
```

两个 JSON 都有 schemaVersion、revision、items，revision 应一致。附件存储为 `media/<uuid>.<扩展名>` 相对路径，不应改成原图片绝对路径，否则移动便携目录后会失效。

手工排查只能在应用关闭、完整备份后对副本操作。不要运行中编辑 JSON，不要只恢复一个 JSON，不要清空 revision 伪造一致性。

### 11.2 写入中断和恢复

`Store.transaction` 串行处理事务，先写 `.pending-transaction.json`，再写 events/tags，成功后清除事务文件并更新内存。`atomicWrite` 使用临时文件、sync、rename，并对部分 Windows 占用错误有限重试。

提交失败进入 blocked 状态，防止继续写入破坏恢复依据；下次 init 会尝试恢复事务。不能删除 pending 文件来“修好启动”，也不能吞掉异常后显示成功。

修改恢复流程必须在 `recovery.test.ts` 中覆盖 intent、events、tags 各阶段故障，重启后校验事件与 Tag 一致。备份恢复要保留媒体，不是只恢复正文 JSON。

### 11.3 路径和 IPC 安全

图片路径受到 schema、realpath 和目录边界检查约束。新增媒体功能时不能接受页面任意绝对路径并读取，不要取消这些检查来绕过失败测试。

新增 API 要同步 `DiaryAPI` 类型、preload 暴露方法、main 处理与参数校验，保持返回 Result 的调用约定。通过窄接口访问必要能力，不向页面直接暴露 Node 文件系统。运行 `security.spec.ts` 和相关路径测试。

## 12. 怎样添加有效测试

### 12.1 规则测试示例

下面示例可添加到 `tests/unit/calendar.test.ts`，保留原有 import 和测试；目的是保护当前“42 格、周一开始”的规则：

```ts
test('month grid has 42 unique days and starts on Monday', () => {
  const days = monthDays(new Date(2026, 10, 1));
  expect(days).toHaveLength(42);
  expect(new Set(days).size).toBe(42);
  expect(new Date(`${days[0]}T12:00:00`).getDay()).toBe(1);
});
```

规则测试应覆盖正常、边界、失败路径。使用明确预期，避免写成“返回什么就断言等于什么”。日期测试尽量使用固定日期，避免只在当天能通过。

### 12.2 字号修改的 E2E 断言

若确定桌面日期字号为 16px，可在 `layout.spec.ts` 的现有 `page` 场景内，在足够宽窗口且 zoom=1 时增加：

```ts
await expect(page.locator('.day-number').first()).toHaveCSS('font-size', '16px');
```

这只验证计算字号，不保证没有遮挡。继续保留既有 42 格、无横向溢出和截图检查，并在今日/长标题/多事件样本中增加边界断言，例如标题底边不超过日期格底边。窄屏字号若不同，需要单独断言对应断点值。

E2E 沿用现有临时目录、`DIARY_TEST_DATA`、try/finally 关闭应用与清理模式，绝不直接操作个人数据目录。

### 12.3 每类改动的最低验证范围

| 改动 | 最低自动化回归 | 人工确认 |
| --- | --- | --- |
| 字体、颜色、间距 | layout 加对应样式/边界断言 | 多缩放、长中文、状态对比度 |
| 日期生成和干支 | calendar 单元测试、calendar E2E | 跨月、闰日、春节、上下界 |
| 编辑保存与删除 | rules、store、crud | 失败保留草稿、重启一致 |
| Tag 与搜索 | rules、store、search-tags | 改名改色、组合筛选、重置 |
| 图片 | media 集成测试、media 相关 E2E、安全测试 | 多格式、损坏、全屏、取消 |
| Word | export 集成测试与 E2E | 本机 Word 的中文、多页、多图 |
| 存储与便携路径 | store、recovery、paths、portable、安全测试 | 移动目录、只读、文件占用 |

以上是阶段验证，不代替最后的 `pnpm test:all`。测试失败应分析原因，不删除、不 skip、不增大容差掩盖缺陷，也不降低性能门槛。

## 13. 常见故障速查

| 现象 | 优先排查 | 不应采用的处理 |
| --- | --- | --- |
| 字号改了没变化 | 断点覆盖、局部字号、是否运行旧构建 | 全局滥加 !important |
| 日期变大后标题消失 | 格子固定高度、今日徽标、overflow | 隐藏事件或减少真实数据 |
| Tag 颜色不跟随 CSS | tag.color 内联样式、是否点保存 | 删除 Tag 重建全部关联 |
| 点击关闭把所有层都关了 | App 的 stack、pop 与具体回调 | 每次 setStack([]) |
| 保存后重启丢失 | Result、事务错误、实际数据目录 | 只刷新前端制造成功假象 |
| 搜索跨天事件漏掉 | matches 的区间相交规则 | 仅比较事件开始日期 |
| 图片换电脑后不显示 | media 是否一并移动、相对路径 | 硬编码本机绝对路径 |
| Word 重复事件 | 范围拼接方式与 ranges.some | 按标题去重，误删同名事件 |
| 修改后 E2E 仍是旧界面 | 是否 pnpm build、是否启动正确目录 | 直接修改 out 生成文件 |
| JSON 版本不一致 | pending 事务和备份、recovery 测试 | 删除事务文件或手改 revision |

## 14. 可复用的修改记录模板

```text
功能：
缺陷复现步骤：
实际结果 / 预期结果：
窗口尺寸 / 缩放 / 数据条件：
根因：
修改文件和函数 / 选择器：
是否改变 PRD 验收或旧数据格式：
新增回归测试：
阶段测试命令与结果：
全量 test:all 结果：
人工验收与截图位置：
备份位置与回退方式：
仍未验证的环境事项：
```

完成前检查：修改范围聚焦、原有改动未被覆盖、旧数据可读、失败不丢草稿、键盘操作可用、无文字遮挡、所有相关测试通过、全量回归通过。若某项无法执行，应明确记录原因，不能记为通过。

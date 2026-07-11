
**版本：** 1.0  
**状态：** Draft（草稿）  
**负责人：** Jinhong  
**定位：** 项目的唯一事实来源（Single Source of Truth，SSOT）

---

# 1. 产品愿景（Vision）

Asset Finder 是一款轻量级网页应用，帮助用户快速查找、管理和访问各种设计素材。

相比在多个网站之间来回搜索，或者维护杂乱无章的本地文件夹，Asset Finder 希望通过统一的工作流，将各种输入内容快速转换为可直接使用的设计资源。

整个产品强调：

- 快速（Fast）
- 简洁（Minimal）
- 批量处理（Batch First）
- AI 友好（AI Native）
- 易于扩展（Extensible）

---

# 2. 产品理念（Product Philosophy）

Asset Finder 遵循以下五个核心原则。

---

## Batch First（批量优先）

任何能够批量完成的事情，都不应该让用户重复执行。

产品默认面向几十甚至上百个素材的处理场景，而不是单个素材。

---

## Minimal Interaction（最少操作）

减少一切不必要的点击。

尽量支持键盘操作，提高整体工作效率。

---

## Unified Experience（统一体验）

所有模块采用一致的交互方式。

学习一个模块，就能够快速掌握其他模块。

---

## Extensible Architecture（可扩展架构）

每一个素材模块都应像插件一样独立。

未来新增模块时，不需要重新设计整个产品。

---

## AI Native（AI 原生）

整个产品结构应便于 AI 理解。

未来能够方便地被 AI Agent 调用，实现自动化工作流。

---

# 3. 产品目标（Product Goal）

打造一个统一的设计素材搜索平台。

第一版包含三个核心模块：

- Logo Search（Logo 搜索）
- Image Search（图片搜索）
- Icon Library（图标资源库）

三个模块共享同一套工作流程，但拥有各自的数据来源和功能。

---

# 4. 核心工作流（Common Workflow）

所有模块统一遵循：

```text
导入（Import）

↓

解析（Parse）

↓

选择（Select）

↓

执行（Action）
```

这将成为整个 Asset Finder 的核心交互模型。

---

# 5. 公共组件（Shared Components）

以下组件由所有模块共用。

---

## 输入区域（Input Area）

支持：

- 文本输入
- 粘贴图片
- 上传图片
- 拖拽图片

---

## 解析器（Parser）

负责：

- 文本解析
- OCR 文字识别
- 数据清洗
- 去重
- 格式标准化

---

## 结果列表（Result List）

统一展示解析结果。

支持：

- Checkbox（复选框）
- 多选
- 全选
- 编辑内容

---

## 状态栏（Status Bar）

显示：

- 已识别数量（Detected）
- 已选择数量（Selected）

数据实时更新。

---

## 操作栏（Action Bar）

根据不同模块提供对应操作。

例如：

- 打开搜索
- 打开已选择
- 复制
- 下载

---

# 6. 模块一：Logo Search

## 产品目标

帮助用户批量搜索公司 Logo。

---

## 导入方式

支持：

- 文本输入
- OCR 截图识别
- 上传图片
- 拖拽图片

---

## 内容解析

自动识别公司名称。

支持：

- 换行
- 空格
- Tab
- 英文逗号
- 中文逗号
- /
- -
- |
- ;

自动完成：

- 去重
- 删除空白
- 去除多余空格

---

## 搜索引擎

支持：

- Google（默认）
- 百度

默认搜索关键词：

```
{公司名称} logo transparent png
```

---

## 搜索结果

每一行包含：

- Checkbox
- 公司名称
- Open 按钮

支持直接修改公司名称。

---

## 操作

支持：

- Open One（打开一个）
- Open Selected（打开已选择）

用户自行决定打开多少浏览器标签页。

---

# 7. 模块二：Image Search

## 产品目标

帮助用户批量搜索参考图片。

---

## 导入方式

支持：

- 文本输入
- OCR
- 上传图片
- 拖拽图片

---

## 以图搜图（Reverse Image Search）

支持用户直接通过图片进行搜索。

输入方式：

- Ctrl + V 粘贴图片
- 上传图片
- 拖拽图片

系统调用对应搜索引擎的图片搜索能力。

---

## 搜索引擎

支持：

- Google
- 百度

---

## 搜索结果

交互方式与 Logo Search 保持一致。

---

## 操作

支持：

- Open One
- Open Selected

---
# 8. 模块三：Icon Library

## 产品目标

建立一个可搜索、可管理、可直接使用的本地 SVG 图标资源库。

与 Logo Search 和 Image Search 不同，本模块搜索的是本地维护的 SVG 资源，而不是互联网搜索引擎。

Icon Library 的核心目标不是单纯“找到图标”，而是：

> 让用户能够快速找到需要的 Icon，并一键复制到其他设计工具中继续使用。

---

# 资源管理策略（Asset Strategy）

SVG 文件作为静态资源保存在项目中。

例如：

```text
assets/icons/
```

网页直接读取这些 SVG 文件。

SVG 文件本身不存入数据库。

---

# 元数据管理（Metadata Management）

数据库仅保存 Icon 的元数据。

包括：

- 文件路径（File Path）
- 显示名称（Display Name）
- 标签（Tags）
- 所属分组（Group）
- 用户修改记录

数据库负责记录：

- 标签变化
- 分组变化
- 名称修改
- 团队协作产生的更新

SVG 文件本身保持作为静态资源管理。

---

# 搜索方式（Search）

支持多维度搜索：

## 文件名搜索

根据 SVG 文件本身的名称进行搜索。

例如：

```text
plane.svg
```

---

## 标签搜索

根据用户维护的标签进行搜索。

例如：

搜索：

```text
飞机
```

可以匹配：

- plane.svg
- aircraft.svg

因为它们拥有：

- 飞机
- 航空
- 飞行

等标签。

---

搜索结果综合：

- 文件名
- 标签

共同进行匹配。

---

# 标签系统（Tag System）

每一个 Icon 可以拥有多个标签。

支持：

- 添加标签
- 删除标签

标签删除方式：

用户可以通过标签旁边的删除按钮移除不需要的标签。

新增标签后：

立即参与搜索。

---

标签系统支持团队协作。

不同用户可以持续完善 Icon 的语义信息，提高搜索准确率。

---

# 分组系统（Group System）

Icon 属于不同的资源组。

例如：

- BCG Style
- New Template
- Minimal

Group 不固定。

用户可以：

- 新建 Group
- 修改 Group 名称
- 删除 Group
- 设置默认 Group

---

# 默认 Group

用户可以设置一个默认 Icon Group。

搜索时：

默认优先展示该 Group 的结果。

其他 Group 可以作为筛选或扩展结果展示。

---

# 展示方式（Result View）

搜索结果采用图片网格（Grid）展示。

每张 Icon 卡片显示：

- SVG 预览
- 名称
- 标签
- 所属 Group
- Copy SVG 按钮

---

# 核心操作：Copy SVG

Copy SVG 是 Icon Library 的核心功能。

用户的最终目标不是查看 Icon，而是快速将 Icon 放入其他工具中使用。

---

每一个 Icon 卡片右上角提供：

**Copy SVG 按钮**

按钮形式可以采用：

- “SVG”文字按钮
- 复制图标按钮

---

用户点击后：

系统直接将该 Icon 的 SVG 内容复制到剪贴板。

用户可以直接粘贴到：

- PowerPoint
- Figma
- 其他支持 SVG 的设计工具

---

复制后的 SVG 应保持：

- 矢量格式
- 可编辑属性
- 可调整大小

用户可以继续：

- 修改颜色
- 调整尺寸
- 编辑 SVG 属性

---

核心体验：

```text
One Click

↓

Ready to Use
```

无需：

- 下载文件
- 查找源文件
- 手动复制代码

---

# Icon Library 操作

MVP 支持：

- SVG 预览
- 文件名搜索
- 标签搜索
- Group 分类
- Copy SVG

---

# 后续可扩展操作

未来支持：

- Download SVG
- Copy SVG Path
- Open Asset
- SVG 编辑器

---

# 9. 产品信息架构（Information Architecture）

```text
Asset Finder

├── Logo Search

├── Image Search

└── Icon Library
```

---

所有模块共享：

- Input
- OCR
- Parser
- Status Bar
- Selection
- Action Bar

---

# 10. MVP 范围（MVP Scope）

## 第一版包含

### Logo Search

- 批量文本解析
- OCR 输入
- Google 搜索
- 百度搜索
- 批量打开搜索结果

---

### Image Search

- 批量文本解析
- OCR 输入
- 以图搜图
- Google 图片搜索
- 百度图片搜索

---

### Icon Library

- 本地 SVG 资源管理
- SVG 预览
- 文件名搜索
- 标签搜索
- Group 管理
- 标签管理
- 元数据数据库
- Copy SVG

---

### 通用能力

- 批量解析
- 批量选择
- 状态显示
- 统一交互流程

---

# 11. 第一版不包含（Non Goals）

第一版暂不实现：

- 用户登录
- 云同步
- 在线上传资源
- AI 自动推荐
- 自动去背景
- SVG 在线编辑
- 复杂权限管理
- 商业化功能

---

# 12. 成功标准（Success Metrics）

第一版成功的标准：

用户能够：

- 使用多种方式导入素材需求
- 快速生成可搜索列表
- 批量搜索 Logo
- 批量搜索图片
- 使用图片进行反向搜索
- 快速搜索本地 SVG Icon
- 使用标签和 Group 管理 Icon
- 一键复制 SVG 到其他工具
- 用最少操作完成素材获取流程

---

# 13. 未来规划（Future Roadmap）

未来可扩展模块：

- Font Library（字体库）
- Color Palette（配色库）
- Brand Guideline（品牌规范）
- Illustration Library（插图库）
- Screenshot Manager（截图管理）

---

# 长期愿景

Asset Finder 不只是一个搜索工具。

它希望成为一个统一管理、搜索和调用设计资源的工作平台。

未来用户可以通过：

- 人工操作
- 自动化流程
- AI Agent

快速完成从需求到素材获取的整个过程。

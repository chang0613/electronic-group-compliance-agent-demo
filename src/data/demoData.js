export const frontNav = [
  { to: "/oa/portal", label: "OA 首页" },
  { to: "/oa/launch", label: "合同发起" },
  { to: "/oa/approval", label: "审批页外挂" },
  { to: "/oa/risk", label: "风控工作台" },
  { to: "/oa/detail", label: "单笔详情" },
  { to: "/oa/fix", label: "整改闭环" },
  { to: "/oa/rules", label: "规则中心" },
  { to: "/oa/rule-editor", label: "规则编辑器" },
  { to: "/oa/knowledge", label: "制度问答" },
];

export const adminNav = [
  {
    section: "运营总览",
    to: "/admin/overview",
    label: "后台总览",
    icon: "览",
    note: "查看运行状态、今日待办和治理概况",
  },
  {
    section: "规则与知识",
    to: "/admin/rules",
    label: "规则库管理",
    icon: "规",
    note: "维护 30 条合同审查规则及启停状态",
  },
  {
    section: "规则与知识",
    label: "知识库管理",
    icon: "知",
    note: "统一维护制度、模板、法规和案例",
    children: [
      {
        to: "/admin/knowledge/maintenance",
        label: "知识库维护",
        note: "全文、附件和版本维护",
      },
      {
        to: "/admin/knowledge/compliance",
        label: "合规知识库",
        note: "检索、问答和版本比对",
      },
    ],
  },
  {
    section: "运行配置",
    to: "/admin/models",
    label: "模型配置",
    icon: "模",
    note: "模型接入、提示词和降级策略",
  },
  {
    section: "运行配置",
    to: "/admin/deployments",
    label: "对接管理",
    icon: "对",
    note: "管理 agent 已对接的公司、流程和 OA 入口",
  },
  {
    section: "运行配置",
    to: "/admin/items",
    label: "事项中心",
    icon: "事",
    note: "风险事项、整改任务和闭环进度",
  },
  {
    section: "运行配置",
    to: "/admin/logs",
    label: "审计日志",
    icon: "志",
    note: "AI 留痕、引用依据和人工确认记录",
  },
  {
    section: "运行配置",
    to: "/admin/integrations",
    label: "数据接入",
    icon: "数",
    note: "集团数据中心字段映射、接口和只读数据源配置",
  },
];

export const approvalPages = {
  form: {
    src: "/assets/approval-form-main.png",
    alt: "原 OA 合同审批页表单截图",
  },
  flow: {
    src: "/assets/approval-flow-main.png",
    alt: "原 OA 合同审批页流转截图",
  },
};

export const portalData = {
  stats: [
    { label: "待办事宜", value: "2" },
    { label: "已办事宜", value: "692" },
    { label: "我的发起", value: "58" },
  ],
  quickEntries: [
    { label: "人事管理" },
    { label: "BIP 平台" },
    { label: "数智合规官", note: "新增挂件", action: "assistant", featured: true },
  ],
  todoRow: {
    title: "电子集团合同会审表-涂振兴-2026-01-26",
    owner: "涂振兴",
    date: "2026-01-26",
    type: "合同审批",
  },
  reminder:
    "新增 2 份高风险合同待审查，其中 1 份缺模板版本校验，1 份存在招采偏差，建议审批人先查看合同待办。",
  assistant: {
    overview: ["24 个进行中项目", "8 份合同待审查", "5 项风险预警需关注"],
    capabilities: [
      "查询合规法规和 SOP 流程",
      "分析合同风险条款",
      "检索历史同类案例",
      "提供合规建议和整改方向",
    ],
    suggestions: [
      "合同审批流程怎么走？",
      "标准模板版本怎么校验？",
      "招采结果和合同如何比对？",
      "哪些合同必须保留律师节点？",
    ],
  },
};

export const launchSummary = {
  fields: [
    ["合同名称", "工程结算审计委托代理协议"],
    ["合同类型", "服务合同"],
    ["甲方单位", "成都高投电子信息产业集团有限公司"],
    ["乙方单位", "四川铭信工程招标咨询有限公司"],
    ["合同金额", "6000 元"],
    ["税率", "6%"],
    ["是否律师审批", "是"],
    ["是否移交档案室", "是"],
  ],
  attachments: [
    { name: "主合同文件.docx", state: "filled" },
    { name: "中选通知书.pdf", state: "filled" },
    { name: "中标结果公示.pdf", state: "warn" },
    { name: "审批依据待上传", state: "empty" },
  ],
  checks: {
   规范性: ["模板版本低于生效模板 V3.2", "缺廉洁条款附件", "主合同保留修订标记"],
    一致性: ["正文金额与中标通知书金额偏差 8%", "合同简称与客商库写法不同"],
    流程建议: ["建议保留律师节点", "建议补充招采变更审批", "建议用印前上传清洁定稿"],
  },
};

export const riskRecords = {
  "HT-2026-00231": {
    id: "HT-2026-00231",
    rule: "R19 中标条件偏差",
    amount: "500 万",
    severity: "高风险",
    severityClass: "danger",
    followUp: "待补招采偏差说明",
    hitRules: "R19 / R22 / R25",
    hitSummary: "中标结果偏差、缺关键审批节点、高风险付款条款",
    evidenceCount: "4 份关键证据",
    evidenceSummary: "中标通知书、合同正文、偏差说明缺口、制度依据",
    historyCount: "2 次退回",
    historySummary: "已补传 1 份附件，仍缺偏差审批纪要",
    timeline: [
      { time: "2026-03-12 10:22", text: "AI 预审命中 R19 中标条件偏差。" },
      { time: "2026-03-12 10:24", text: "审计风控要求补传金额差异说明。" },
      { time: "2026-03-12 14:02", text: "经办人补充中标通知书，仍缺偏差审批依据。" },
    ],
    detail: {
      title: "HT-2026-00231 合同审查详情",
      breadcrumb: "风险工作台 / 单笔详情 / HT-2026-00231",
      defaultTab: "tender",
      decisions: {
        confirm: "确认合同存在招采偏差风险，需补充分管领导审批纪要和金额差异说明后再提交。",
        falsePositive: "经核验后如差异仅为税额口径变化，可判定为误报，并在系统中保留人工说明。",
        evidence: "请经办人补充金额差异说明、服务范围变更审批和重新议价依据。",
        special: "该合同涉及中标结果重大偏离，建议转专项审查并同步法务、招采联合复核。",
      },
      tabs: {
        rule: {
          title: "当前命中规则 R19",
          subtitle: "与招采中标文件金额和交易条件存在偏差",
          cards: [
            ["规则说明", "合同金额较中标通知书上浮 8%，且未见偏差审批链路。"],
            ["证据 A", "合同正文第 4 条金额与付款条件。"],
            ["证据 B", "中标通知书载明金额 5555 元。"],
            ["系统建议", "转人工复核并要求补充分管领导审批纪要。"],
          ],
          band: [
            ["合同金额", "6000 元"],
            ["中标金额", "5555 元"],
            ["系统判断", "金额偏差需补审批依据"],
          ],
        },
        tender: {
          title: "招采文件对比",
          subtitle: "与中标文件在金额和服务范围上存在差异",
          cards: [
            ["服务范围", "正文增加了投标文件未出现的配套咨询事项。"],
            ["金额差异", "合同金额较中标金额增加 445 元。"],
            ["审批依据", "未见招采结果调整审批单或重新议价记录。"],
            ["处理建议", "补传偏差审批纪要后再提交流转。"],
          ],
          band: [
            ["中标范围", "结算审计代理服务"],
            ["合同范围", "结算审计代理 + 配套咨询"],
            ["系统判断", "疑似超出中标范围"],
          ],
        },
        route: {
          title: "审批路径校验",
          subtitle: "当前流程缺少律师节点和招采复核节点",
          cards: [
            ["现有节点", "经办人 -> 部门负责人 -> 分管领导 -> 用印。"],
            ["应有节点", "应增加律师审核、招采复核、档案归档确认。"],
            ["命中规则", "R22 缺关键节点。"],
            ["处理建议", "退回流程，按制度补齐路径。"],
          ],
          band: [
            ["律师节点", "缺失"],
            ["招采复核", "缺失"],
            ["系统判断", "流程不合规"],
          ],
        },
        files: {
          title: "附件清单检查",
          subtitle: "主合同已上传，偏差审批依据缺失",
          cards: [
            ["已上传", "主合同、招采中标通知书、中标结果公示。"],
            ["缺失附件", "模板偏离审批单、金额差异说明、律师意见。"],
            ["文件状态", "主合同正文仍保留修订痕迹。"],
            ["处理建议", "用印前上传清洁定稿。"],
          ],
          band: [
            ["附件完整度", "6 / 9"],
            ["关键附件缺失", "3 份"],
            ["系统判断", "不满足提交条件"],
          ],
        },
      },
    },
    taskId: "TASK-001",
  },
  "HT-2026-00228": {
    id: "HT-2026-00228",
    rule: "R01 模板版本错误",
    amount: "80 万",
    severity: "高风险",
    severityClass: "danger",
    followUp: "待补模板偏离审批",
    hitRules: "R01 / R07 / R15",
    hitSummary: "模板版本错误、缺廉洁附件、正文修订痕迹未清理",
    evidenceCount: "3 份关键证据",
    evidenceSummary: "主合同正文、标准模板库、附件清单",
    historyCount: "1 次退回",
    historySummary: "已提醒更换模板，但尚未重新上传",
    timeline: [
      { time: "2026-03-11 09:30", text: "AI 预审命中 R01 标准模板版本错误。" },
      { time: "2026-03-11 09:42", text: "系统识别主合同仍保留修订痕迹。" },
      { time: "2026-03-11 15:06", text: "经办人承诺更换模板，尚未更新附件。" },
    ],
    detail: {
      title: "HT-2026-00228 合同审查详情",
      breadcrumb: "风险工作台 / 单笔详情 / HT-2026-00228",
      defaultTab: "template",
      decisions: {
        confirm: "确认当前合同未使用集团生效模板，需更换模板并补齐廉洁附件后重新提交。",
        falsePositive: "如业务部门能够证明该模板为特批版本，可判定为误报并补录模板备案编号。",
        evidence: "请补传清洁定稿、廉洁协议和模板偏离审批单。",
        special: "如需继续使用旧模板，建议转法务专项审核并保留书面特批依据。",
      },
      tabs: {
        template: {
          title: "模板对比结果",
          subtitle: "模板版本低且关键条款不完整",
          cards: [
            ["版本差异", "V2.8 缺少数据安全及争议解决的新版条款。"],
            ["清单差异", "附件目录未包含廉洁协议和档案移交说明。"],
            ["授权差异", "签字页模板仍使用旧版授权说明。"],
            ["处理建议", "直接改用 V3.2 模板最快。"],
          ],
          band: [
            ["缺失条款", "3 项"],
            ["缺失附件", "2 项"],
            ["系统判断", "建议整体替换模板"],
          ],
        },
        route: {
          title: "审批路径校验",
          subtitle: "非标准模板情形应加律师节点",
          cards: [
            ["现有节点", "经办人 -> 部门负责人 -> 分管领导。"],
            ["缺失节点", "律师审核、档案归档确认。"],
            ["规则依据", "非标准模板必须保留法务审查环节。"],
            ["处理建议", "切换为完整审批路径。"],
          ],
          band: [
            ["律师节点", "缺失"],
            ["档案节点", "缺失"],
            ["系统判断", "流程需升级"],
          ],
        },
        files: {
          title: "附件清单检查",
          subtitle: "主合同已上传，廉洁协议和定稿文件缺失",
          cards: [
            ["已上传", "主合同、会审表、预算依据。"],
            ["缺失附件", "廉洁协议、清洁定稿版合同。"],
            ["文件质量", "主合同可见批注和修订残留。"],
            ["处理建议", "替换为定稿文件后再继续。"],
          ],
          band: [
            ["附件完整度", "4 / 6"],
            ["文件质量", "不合格"],
            ["系统判断", "需补传"],
          ],
        },
      },
    },
    taskId: "TASK-002",
  },
  "HT-2026-00219": {
    id: "HT-2026-00219",
    rule: "R27 付款账户异常",
    amount: "20 万",
    severity: "中风险",
    severityClass: "warn",
    followUp: "待补对公账户核验",
    hitRules: "R27 / R29",
    hitSummary: "付款账户异常、发票信息待核验",
    evidenceCount: "2 份关键证据",
    evidenceSummary: "收款账户截图、客商主数据",
    historyCount: "0 次退回",
    historySummary: "首次命中，待财务复核",
    timeline: [
      { time: "2026-03-10 16:15", text: "AI 识别收款账户与客商库留档账户不一致。" },
      { time: "2026-03-10 16:18", text: "系统建议走财务账户核验流程。" },
      { time: "2026-03-10 16:30", text: "经办人补充说明，待复核原件。" },
    ],
    detail: {
      title: "HT-2026-00219 合同审查详情",
      breadcrumb: "风险工作台 / 单笔详情 / HT-2026-00219",
      defaultTab: "contract",
      decisions: {
        confirm: "确认收款账户与主数据不一致，需补财务核验材料后方可继续付款审批。",
        falsePositive: "如客商已完成正式账户变更备案，可判定为误报并回写主数据更新记录。",
        evidence: "请补传开户许可证、账户变更函和财务核验截图。",
        special: "如涉及异常资金流向，建议转财务专项检查。",
      },
      tabs: {
        contract: {
          title: "合同正文审查",
          subtitle: "付款条款合规，重点关注账户真实性",
          cards: [
            ["付款条款", "付款节点与验收挂钩，整体合规。"],
            ["发票约定", "要求专票，内容完整。"],
            ["收款账户", "与主数据不一致，需核验。"],
            ["处理建议", "账户确认后可继续流转。"],
          ],
          band: [
            ["付款条款", "基本合规"],
            ["账户核验", "未完成"],
            ["系统判断", "中风险待核验"],
          ],
        },
        files: {
          title: "附件清单检查",
          subtitle: "缺开户许可证或账户变更证明",
          cards: [
            ["已上传", "主合同、发票信息表、招采结果附件。"],
            ["缺失附件", "开户许可证、账户变更函。"],
            ["文件质量", "正文和附件均为清洁定稿。"],
            ["处理建议", "补传财务核验材料。"],
          ],
          band: [
            ["附件完整度", "5 / 7"],
            ["关键附件缺失", "2 份"],
            ["系统判断", "待补材料"],
          ],
        },
      },
    },
    taskId: "TASK-003",
  },
};

export const taskRecords = {
  "TASK-001": {
    id: "TASK-001",
    title: "HT-2026-00231 中标金额偏差未说明",
    deadlineLabel: "截止 03-18",
    sourceRule: "来源规则 R19",
    desc: "合同金额较中标通知书上浮 8%，未提供变更审批依据。",
    dept: "招采部",
    deadline: "2026-03-18",
    owner: "张伟",
    feedback: "已补传说明：合同金额上浮包含新增服务范围，附分管领导审批纪要一份。",
    files: ["金额差异说明.docx", "分管领导审批纪要.pdf"],
  },
  "TASK-002": {
    id: "TASK-002",
    title: "HT-2026-00228 模板偏离未附审批",
    deadlineLabel: "截止 03-20",
    sourceRule: "来源规则 R01",
    desc: "合同使用旧版模板，缺廉洁附件和清洁定稿。",
    dept: "法务部",
    deadline: "2026-03-20",
    owner: "李敏",
    feedback: "已通知经办人改用标准模板 V3.2，并补充廉洁协议。",
    files: ["模板偏离审批单.docx", "廉洁协议.pdf"],
  },
  "TASK-003": {
    id: "TASK-003",
    title: "HT-2026-00219 对公账户未核验",
    deadlineLabel: "截止 03-16",
    sourceRule: "来源规则 R27",
    desc: "收款账户与客商主数据不一致，待财务复核。",
    dept: "财务部",
    deadline: "2026-03-16",
    owner: "陈洁",
    feedback: "经办人说明为新开结算账户，待上传开户许可证和变更函。",
    files: ["账户变更说明.docx", "开户许可证扫描件.pdf"],
  },
};

export const ruleRecords = {
  R01: {
    id: "R01",
    name: "标准模板版本错误",
    category: "文档规范性",
    stage: "发起预审",
    severity: "高",
    status: "启用",
    overview: { fp: "4%", updated: "2026-03-13", owner: "法务 + 审计风控", hit: "18%" },
    version: "v1.6",
    tabs: {
      basic: {
        name: "标准模板版本错误",
        category: "文档规范性 / 模板管理",
        stage: "发起预审",
        mode: "退回补料",
        severity: "高",
        owner: "法务 + OA 管理员",
        code: "IF contract.template_version < template_library.current_version\nOR contract.template_id NOT IN template_library.active_ids\nTHEN hit_rule = true",
        evidence: "输出合同页脚版本号、模板库当前版本、差异条款清单。",
        action: "生成补料清单，要求更换模板或上传偏离审批单。",
      },
      logic: {
        name: "检测逻辑",
        category: "模板版本识别",
        stage: "发起预审",
        mode: "规则引擎 + OCR",
        severity: "高",
        owner: "产品规则管理员",
        code: "EXTRACT template_version FROM contract.footer\nLOOKUP current_version FROM template_library\nIF template_version < current_version THEN hit_rule = true",
        evidence: "展示页脚版本号截图、OCR 识别结果、模板库对照值。",
        action: "命中后要求上传新模板文件并保留审计留痕。",
      },
      sample: {
        name: "测试样本",
        category: "仿真验证",
        stage: "规则维护",
        mode: "人工标注样本回放",
        severity: "高",
        owner: "规则测试人员",
        code: "样本集：HT-SAMPLE-0003 / HT-SAMPLE-0011",
        evidence: "展示正样本、负样本和误报归因。",
        action: "支持一键回放和调整阈值。",
      },
    },
    sample: {
      id: "HT-SAMPLE-0003",
      result: "命中 R01",
      feedbackTitle: "确认命中",
      feedback: "页脚版本低于 V3.2，人工复核与系统结论一致。",
    },
  },
  R18: {
    id: "R18",
    name: "与中标文件主体和标的不一致",
    category: "文档一致性",
    stage: "发起预审",
    severity: "高",
    status: "启用",
    overview: { fp: "7%", updated: "2026-03-12", owner: "招采 + 审计风控", hit: "14%" },
    version: "v1.0",
    tabs: {
      basic: {
        name: "与中标文件主体和标的不一致",
        category: "文档一致性 / 招采对比",
        stage: "发起预审",
        mode: "转人工复核",
        severity: "高",
        owner: "招采 + 审计风控",
        code: "IF tender_required = true AND (winner_name != contract.counterparty OR tender_subject != contract.subject)\nTHEN hit_rule = true",
        evidence: "展示合同相对方、标的、中标结果和差异定位段落。",
        action: "要求上传变更批准依据，并推送重点复核池。",
      },
      logic: {
        name: "检测逻辑",
        category: "主体与标的比对",
        stage: "发起预审",
        mode: "结构化比对 + 语义归一",
        severity: "高",
        owner: "规则管理员",
        code: "NORMALIZE winner_name, contract.counterparty\nNORMALIZE tender_subject, contract.subject\nIF normalized values differ beyond threshold THEN hit_rule = true",
        evidence: "输出字段归一结果、差异词、相似度分值。",
        action: "命中后默认进入人工复核池。",
      },
      sample: {
        name: "测试样本",
        category: "仿真验证",
        stage: "规则维护",
        mode: "样本回放",
        severity: "高",
        owner: "测试人员",
        code: "样本：HT-SAMPLE-0008 / HT-SAMPLE-0012",
        evidence: "展示正负样本、误报样本和人工结论。",
        action: "支持根据误报样本优化归一词典。",
      },
    },
    sample: {
      id: "HT-SAMPLE-0008",
      result: "命中 R18",
      feedbackTitle: "疑似误报",
      feedback: "简称与全称差异，待补统一社会信用代码核验。",
    },
  },
  R25: {
    id: "R25",
    name: "高风险条款命中",
    category: "文件合规性",
    stage: "发起预审",
    severity: "高",
    status: "启用",
    overview: { fp: "5%", updated: "2026-03-10", owner: "法务 + 财务", hit: "9%" },
    version: "v1.3",
    tabs: {
      basic: {
        name: "高风险条款命中",
        category: "文件合规性 / 关键条款",
        stage: "发起预审 + 审批中",
        mode: "提醒并转人工复核",
        severity: "高",
        owner: "法务 + 财务",
        code: "IF payment_term matches risk_patterns OR dispute_term deviates from standard_clause THEN hit_rule = true",
        evidence: "定位高风险条款、标准条款建议写法和偏离原因。",
        action: "提示审批人重点复核并建议保留律师节点。",
      },
      logic: {
        name: "检测逻辑",
        category: "高风险词典 + 语义规则",
        stage: "发起预审",
        mode: "规则引擎 + LLM 辅助解释",
        severity: "高",
        owner: "规则管理员",
        code: "SCAN contract.clauses FOR risk_patterns\nIF clause_semantics deviates from approved_clause THEN hit_rule = true",
        evidence: "输出风险词、条款段落、制度依据和推荐条款。",
        action: "支持审批人一键查看差异解释。",
      },
      sample: {
        name: "测试样本",
        category: "仿真验证",
        stage: "规则维护",
        mode: "条款回放测试",
        severity: "高",
        owner: "测试人员",
        code: "样本：HT-SAMPLE-0021 / HT-SAMPLE-0026",
        evidence: "展示条款命中、高亮位置和人工结论。",
        action: "支持调优风险词典和语义阈值。",
      },
    },
    sample: {
      id: "HT-SAMPLE-0021",
      result: "命中 R25",
      feedbackTitle: "确认命中",
      feedback: "付款条款与标准模板偏离较大，人工复核建议保留律师节点。",
    },
  },
};

export const knowledgeLibrary = [
  {
    title: "集团合同管理制度",
    version: "2026.01",
    source: "制度库",
    status: "生效中",
    answer:
      "根据集团合同管理制度和法务审核管理办法，非标准模板、重大金额、关键条款偏离、招采结果实质性变化以及涉及争议解决或高风险付款安排的合同，应保留律师节点。",
    citations: [
      "集团合同管理制度 第 4 章 合同审查与审批",
      "法务审核管理办法 第 2.3 条 非标准模板处理要求",
      "审批流程配置规范 第 3.2 条 关键节点保留规则",
    ],
  },
  {
    title: "招采管理制度",
    version: "2025.12",
    source: "制度库",
    status: "生效中",
    answer:
      "招采类合同要重点比对中标主体、标的范围、合同金额和付款条件。只要合同与中标结果存在实质性偏离，就应补充变更审批、重新议价说明、分管领导意见或重新招采依据。",
    citations: [
      "招采管理制度 第 6 章 中标结果变更与审批",
      "集团议题审批规范 第 3 章 重大偏差补充材料",
      "历史案例库 2025-11 招采偏离专项复盘",
    ],
  },
  {
    title: "财务付款管理制度",
    version: "2025.10",
    source: "制度库",
    status: "生效中",
    answer:
      "付款类问题重点核验收款账户、发票信息和付款节点。若合同约定账户与客商主数据不一致，应先补开户许可证、账户变更函和财务核验材料，再进入付款审批。",
    citations: [
      "财务付款管理制度 第 2.4 条 对公账户核验",
      "客商主数据维护规范 第 4 条 账户变更备案",
      "合同付款条款审查指引 第 2 章 付款节点控制",
    ],
  },
];

export const adminOverview = {
  summary: [
    ["知识文档", "126 份"],
    ["启用规则", "30 条"],
    ["模型通道", "3 个"],
    ["已办事项", "418 条"],
  ],
  modules: [
    ["知识库管理", "制度、模板、案例版本管理"],
    ["模型配置", "模型、Prompt、降级与配额"],
    ["事项中心", "风险事项、整改事项、已做事项"],
    ["审计日志", "命中记录、证据链、人工结论"],
  ],
};

export const adminKnowledgeDocs = [
  ["集团合同管理制度", "制度文件", "2026.01", "生效中", "法务部"],
  ["标准合同模板库", "模板库", "V3.2", "生效中", "法务部"],
  ["招采管理制度", "制度文件", "2025.12", "生效中", "招采部"],
  ["历史审查案例库", "案例库", "2026-Q1", "更新中", "审计风控"],
];

export const adminModels = [
  ["主审模型", "GPT-4.1 兼容通道", "文档审查/条款解释", "启用", "1.4s"],
  ["规则解释模型", "本地小模型", "误报说明/措辞生成", "启用", "0.8s"],
  ["兜底问答模型", "通义兼容通道", "制度问答/降级", "待命", "1.1s"],
];

export const adminItems = [
  ["RISK-2026-118", "HT-2026-00231", "风险待复核", "审计风控", "高"],
  ["RECT-2026-044", "TASK-001", "整改处理中", "招采部", "中"],
  ["DONE-2026-092", "HT-2026-00184", "已关闭", "法务部", "低"],
  ["DONE-2026-093", "HT-2026-00179", "误报归档", "财务部", "低"],
];

export const adminLogs = [
  ["2026-03-13 09:14", "HT-2026-00231", "命中 R19", "AI 预审", "已留痕"],
  ["2026-03-13 09:17", "HT-2026-00231", "插入审批建议", "审批页抽屉", "已留痕"],
  ["2026-03-13 10:02", "TASK-001", "生成整改任务", "风控工作台", "已留痕"],
  ["2026-03-13 11:26", "R18", "样本测试完成", "规则编辑器", "已留痕"],
];

export const adminIntegrations = [
  ["OA 统一平台", "已接入", "表单字段 + 附件 + 流程节点", "只读接口"],
  ["招采系统", "筹备中", "中标通知书 / 标的 / 中标金额", "离线同步"],
  ["客商主数据", "已接入", "单位名称 / 账户 / 税号", "只读视图"],
  ["档案系统", "规划中", "归档结果 / 定稿文件", "待确认"],
];

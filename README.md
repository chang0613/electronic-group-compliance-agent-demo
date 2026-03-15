# 电子集团数智合规官 Demo

基于 Vue 3 + Vite + Express 的合同审批合规智能体演示项目。

## 当前包含

- OA 首页演示
- 业务系统审批页外挂式数智合规官
- 后台管理台
- 规则库、知识库、模型配置、事项中心、审计日志、对接管理等页面

## 本地启动

```bash
npm install
npm run server:demo
```

默认访问地址：

- 前台入口：`http://127.0.0.1:3007/`
- OA 首页：`http://127.0.0.1:3007/oa/portal`
- 审批页：`http://127.0.0.1:3007/oa/approval?from=todo`
- 后台登录：`http://127.0.0.1:3007/admin/login`

后台演示账号：

- 账号：`audit.admin`
- 密码：`123456`

## 说明

- 当前仓库默认使用 `server/demo-server.js` 提供演示数据
- 为避免把本地原始 OA/PDF/Excel 材料直接公开，仓库已排除这类原始文件

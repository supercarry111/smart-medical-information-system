# D组 CodeArts 扫描复核回执

复核人 孙智攀，2026-12-26。扫描报告参考版本 29863c5，拉取任务基线 90d84ee，实际测试基于该基线加本次工作树修改，代码提交为 `6fe669e`。

## 逐项处理

按任务书要求，本组第一批 6 条严重项和第二批 18 条核查项已逐条复核。详见 [D组逐条复核回执.csv](D组逐条复核回执.csv)。其中 18 条已作针对性修改，6 条保留并说明依据（4 条命名、1 条异常捕获、1 条 JSON 字段命名）。所有条目均等待同规则同范围的 CodeArts 复扫，尚未标记扫描关闭。总分工 CSV 由刘畅统一回填。

### 第一批 6 条

将 E-R 图源文件中模块级绘表循环封装为 draw_tables，避免其 x/y、cy、h、cell、tx 等变量与辅助函数作用域重名。修改前后脚本分别在两个临时目录运行，生成文件逐字节比对一致：

| 文件 | 字节数 | SHA-256 |
|---|---:|---|
| 数据库E-R图.png | 340928 | 6649dadce7f28a9df38fb642e63578185363a078202909cff8e74b521bd15527 |
| 数据库E-R图.drawio | 12759 | cf4825f6efe355c8989de9731ff503c841e64fc837d5d5cc1c2134c0c99ba68c |

表定义、关系线、基数、排版及已归档图片、draw.io 文件均保持基线状态。比对在同一 Windows/Pillow/微软雅黑环境执行。

### 第二批

四个 D 组测试入口使用明确的 Java/Node 可执行文件绝对路径和 smoke.py 文件定位。历史两套测试的证据输出位置支持环境变量，并默认写入独立临时目录，防止覆盖原有图证。
首页拆分响应格式检查、错误状态判断和轮播暂停条件，保持原界面交互；公司 ID 仍为十进制字符串并使用原接口地址。

DashboardController 第 58 行保留 RuntimeException 捕获，当前实现解包 TransactionSystemException 的原始异常，沿 cause 链识别 QueryTimeoutException、TransactionTimedOutException 和 SQLTimeoutException。不能通过删除异常分支来消警。已执行真实锁等待有缓存 200、真实锁等待无缓存 503、非超时数据库错误 500、解锁后恢复四项。cached 是既有接口字段，保留字段名和访问器名称。

## 复测

本地 Windows，JDK 17，Spring Boot，独立临时 MySQL 8，Edge/Playwright，Vite。所有业务数据为隔离测试数据。Maven package（跳过 Java 单元测试）和 npm run build 均成功。

| 测试入口 | 结果 | 证据 |
|---|---:|---|
| d-ui-core.py | 11/11 | [核心](复测证据/core.json) |
| d-ui-flows.py | 14/14 | [流程](复测证据/flows.json) |
| company-dashboard-real.py | 11/11 | [历史第三轮入口](复测证据/legacy-real.json) |
| company-dashboard-round4.py | 8/8 | [历史第四轮入口](复测证据/legacy-round4.json) |
| unified.py | 退出码 0 | 下述协助核查记录 |

四个 D 组入口共 44 次通过记录，其中历史入口与现有入口存在重复用例，不按 44 个独立业务用例统计。JSON 的 baseline 为实际测试时 HEAD 90d84ee，工作树中含已提交的复核修改 6fe669e。

### 协助刘畅核查统一回归

阅读 unified.py 的依赖路径、子进程及数据库隔离逻辑。该入口有 G.EDV.05、G.PSL.03 等规则项；建议负责人采用与 D 组相同的绝对路径定位，但保留 --shenyang、--session 与默认三条分支。默认统一真实回归已运行成功，涵盖医师建档、角色限制、药品增改、城市引用冲突、图片权限、网点删除、会话撤销和失效处理。Vite 开发模式对共享 node_modules junction 中的 Element 图标字体出现 allow-list 警告，未导致断言失败，生产构建成功。本次未执行 --shenyang、--session 两种专项入口，也未调整刘畅负责的公共脚本。

## 后续

由组长合入后以同一扫描范围和规则复扫，逐项按实际扫描结果关闭或记录保留依据。云端正式药品导入仍按原任务书的联合复核和授权安排执行，本轮仅测试本地隔离数据库。

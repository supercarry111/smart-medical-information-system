# A 组第三轮联调记录

入口已使用 createAppStore。登录与会话恢复后用 A02 授权结果初始化角色和菜单，退出时重置缓存。令牌仍由请求层从 sessionStorage 取用。医师列表继续使用组件状态，doctor 模块已注册，尚未接管列表。旧网点实现保留，工作台走独立网点组件。

静态稿中的未执行记录仅描述接入前情况。管理员默认进入管理首页，医师进入药品页。身份模块四个组件的键盘和焦点补丁已应用。图件通过 XML 解析，尚需核对排版和推断类型。读屏器未测。

## 在 frontend 目录复验

| 命令 | 本次结果 |
| --- | --- |
| npm run build | 生产构建通过 |
| node --test tests/store.test.cjs tests/doctor-mock.test.cjs | 状态 7 项、模拟接口 4 项通过 |
| node tests/doctor-regression.cjs | Edge + 模拟接口，13 项通过，包括超时、旧响应、重复提交、400 和 409 |
| python -B tests/unified.py --session | Edge + 临时 MySQL，7 项通过。仅豁免登录 POST，医师其他业务写请求仍会报错 |
| python -B tests/unified.py | 本地后端和临时库通过，包含新增医师弹窗初始焦点与 Esc 关闭、首页跳转和网点拒绝越权 |

## 交给李添乐、林岳韬

李已反馈 7e207cd 的本地地图联调通过。林请回传部署提交号、组内访问方式和沈阳百点导入数量。李和林核对部署版本后各记录冷启动、预热五次的原始耗时与三秒判定。不能用本地回归代替云端验收。

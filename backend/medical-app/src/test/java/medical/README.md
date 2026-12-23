# 统一入口测试

测试类按主源码包路径组织，类名以 Test 结尾。登录和角色检查放在 identity，网点写入与引用拒删放在 location。跨模块验收数据及脚本统一使用 tests/locations。仅在隔离库执行写入测试。

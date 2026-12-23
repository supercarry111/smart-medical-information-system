const menu = [
  ['dashboard', '管理首页', true],
  ['doctors', '医师管理', true],
  ['drugs', '药品信息'],
  ['materials', '必备材料'],
  ['locations', '销售网点'],
  ['companies', '药品公司'],
  ['companyPolicies', '公司政策'],
  ['medicalPolicies', '医保政策'],
  ['cities', '城市信息']
]

export function parseMenus(session) {
  if (!session || !Array.isArray(session.menus)) return []
  const admin = session.role === 'ADMIN'
  if (!admin && session.role !== 'DOCTOR') return []
  const granted = new Set(session.menus)
  return menu
    .filter(([key, , adminOnly]) => granted.has(key) && (admin || !adminOnly))
    .map(([key, title]) => ({ key, title, path: '/' + key }))
}

export function locationTarget(map, { cityCode, keyword, page, pageSize } = {}) {
  return {
    name: map ? 'locationMap' : 'locations',
    query: { cityCode, keyword, page, pageSize }
  }
}

export default {
  dashboardSnapshot: state => state.dashboard ? state.dashboard.snapshot : null,
  companyRecords: state => state.company ? state.company.records : [],
  selectedCompany: state => state.company ? state.company.selected : null
}

<template>
  <el-pagination background layout="prev,pager,next" :current-page="page"
    :page-size="pageSize" :total="total" @current-change="$emit('change', $event)" />
</template>

<script>
import Pagination from 'element-ui/lib/pagination'

export default {
  name: 'CatalogPagination',
  components: { ElPagination: Pagination },
  props: {
    page: { type: Number, required: true },
    pageSize: { type: Number, default: 10 },
    total: { type: Number, required: true }
  }
}
</script>

<style scoped>
::v-deep .el-pager li:not(.disabled).active { background: #38634a; }
</style>

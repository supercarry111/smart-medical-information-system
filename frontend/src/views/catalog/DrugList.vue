<template>
  <div class="scroll">
    <table>
      <thead><tr><th>编号</th><th>药品名称</th><th>规格</th><th>价格（元）</th><th>所属公司</th><th>医保政策</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <td>{{ row.id }}</td><td><b>{{ row.drugName }}</b></td><td>{{ row.specification }}</td>
          <td>{{ Number(row.price).toFixed(2) }}</td><td>{{ row.companyName }}</td><td>{{ row.insurancePolicyName }}</td>
          <td class="actions">
            <button @click="$emit('detail', row)">详情</button>
            <button v-if="admin" @click="$emit('edit', row)">编辑</button>
            <button v-if="admin" class="danger" @click="$emit('remove', row)">删除</button>
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<script>
export default {
  props: { rows: { type: Array, required: true }, admin: Boolean }
}
</script>

<style scoped>
th { background: #e7f4da; color: #193828; }
.actions button { color: #38634a; }
.actions .danger { color: #a53e29; }
</style>

<template>
  <div class="scroll">
    <table>
      <thead><tr><th>编号</th><th>报销事项</th><th>必备材料正文</th><th>操作</th></tr></thead>
      <tbody>
        <tr v-for="row in rows" :key="row.id">
          <td>{{ row.id }}</td><td><b>{{ row.title }}</b></td>
          <td><div class="body" :class="{fold:expanded!==row.id}">{{ row.content }}</div></td>
          <td class="actions">
            <button @click="$emit('expand', expanded===row.id ? null : row.id)">{{ expanded===row.id?'收起':'展开正文' }}</button>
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
  props: { rows: { type: Array, required: true }, admin: Boolean, expanded: String }
}
</script>

<style scoped>
th { background: #e7f4da; color: #193828; }
.actions button { color: #38634a; }
.actions .danger { color: #a53e29; }
</style>

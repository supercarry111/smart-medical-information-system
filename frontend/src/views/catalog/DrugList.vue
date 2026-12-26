<template>
  <ul class="drug-shelf" aria-label="药品目录">
    <li v-for="row in rows" :key="row.id" class="drug-card">
      <article>
        <drug-card-photo :path="row.imagePath" :name="row.drugName" />
        <div class="drug-card-info">
          <span class="drug-card-id">编号 {{ row.id }}</span>
          <h2>{{ row.drugName }}</h2>
          <div class="drug-card-spec">{{ row.specification }}</div>
        </div>
        <dl class="drug-card-meta">
          <div><dt>所属公司</dt><dd>{{ row.companyName }}</dd></div>
          <div><dt>医保政策</dt><dd>{{ row.insurancePolicyName || '—' }}</dd></div>
        </dl>
        <div class="drug-card-bottom">
          <span class="drug-card-price" aria-label="价格（元）"><template v-if="row.price != null"><span>¥</span> {{ Number(row.price).toFixed(2) }}</template><span v-else>价格未收录</span></span>
          <div class="actions">
            <button class="drug-card-detail" @click="$emit('detail', row)">详情</button>
            <button v-if="admin" @click="$emit('edit', row)">编辑</button>
            <button v-if="admin" class="danger" @click="$emit('remove', row)">删除</button>
          </div>
        </div>
      </article>
    </li>
  </ul>
</template>

<script>
import DrugCardPhoto from './DrugCardPhoto.vue'

export default {
  components: { DrugCardPhoto },
  props: { rows: { type: Array, required: true }, admin: Boolean },
}
</script>

<style src="./catalog.css"></style>

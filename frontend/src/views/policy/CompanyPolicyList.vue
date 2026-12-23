<template><PolicyList source="companyPolicy" :target="target" /></template>
<script>
import PolicyList from './PolicyList.vue'
export default {name:'CompanyPolicyList', components:{PolicyList}, props:{target:Object}}
</script>

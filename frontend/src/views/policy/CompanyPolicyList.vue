<template><PolicyList source="companyPolicy" :target="target" :admin="admin" /></template>
<script>
import PolicyList from './PolicyList.vue'
export default {name:'CompanyPolicyList', components:{PolicyList}, props:{admin:Boolean,target:Object}}
</script>

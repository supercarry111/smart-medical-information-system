<template><PolicyList source="insurancePolicy" :target="target" /></template>
<script>
import PolicyList from './PolicyList.vue'
export default {name:'InsurancePolicyList', components:{PolicyList}, props:{target:Object}}
</script>

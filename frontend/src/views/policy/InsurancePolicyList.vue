<template><PolicyList source="insurancePolicy" :target="target" :admin="admin" /></template>
<script>
import PolicyList from './PolicyList.vue'
export default {name:'InsurancePolicyList', components:{PolicyList}, props:{admin:Boolean,target:Object}}
</script>

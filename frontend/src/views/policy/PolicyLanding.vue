<template>
  <component v-if="list" :is="list" :target="target" :admin="admin" />
  <p v-else role="alert">政策来源无效，请刷新首页。</p>
</template>
<script>
import CompanyPolicyList from './CompanyPolicyList.vue'
import InsurancePolicyList from './InsurancePolicyList.vue'
export default {
  props:{admin:Boolean,target:{type:Object,required:true}},
  computed:{
    list(){
      switch(this.target.sourceType){
        case 'companyPolicy': return CompanyPolicyList
        case 'insurancePolicy': return InsurancePolicyList
        default: return null
      }
    }
  }
}
</script>

<template>
  <div class="main">
    <Live2d></Live2d>
    <router-view></router-view>
  </div>
</template>
<script setup>
import { RouterLink, RouterView } from 'vue-router'
import Live2d from '@/views/Live2d.vue'
</script>
<style scoped>
.main{
  width: 1000px;
}
</style>

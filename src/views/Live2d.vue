<template>
  <div class="live2d" ref="live2dRef">

  </div>
</template>

<script setup>
import {initLive2D} from '@/live2d/tool/run.js'
import {onMounted, ref} from "vue"
const live2dRef = ref(null)

onMounted(() => {
  initLive2D(live2dRef.value);
})
</script>

<style scoped>
/* 给容器加基础样式，确保 Live2D 可见 */
.live2d {
  margin-left: 150px;
  margin-top: 150px;
  background-color: white;
  width: 200px; /* 根据需要调整 */
  height: 300px; /* 根据需要调整 */
  position: relative; /* 确保内部绝对定位的元素正常显示 */

}
/* 核心：让 SVG 在 #waifu-toggle 内水平+垂直居中 */
::v-deep #waifu-toggle {
  position: absolute;
  /* 1. 必须设置宽高（根据需求调整，示例为40px圆形按钮） */
  width: 40px;
  height: 40px;
  /* 2. 弹性布局：核心居中方案 */
  display: flex;
  align-items: center; /* 垂直居中 */
  justify-content: center; /* 水平居中 */
  /* 可选：美化样式（按需保留） */
  border-radius: 50%; /* 圆形按钮 */
  background: rgba(255, 255, 255, 0.8); /* 半透明白色背景 */
  cursor: pointer; /* 鼠标悬浮变手型 */
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1); /* 轻微阴影 */
}

/* 3. 调整 SVG 尺寸，避免溢出/变形 */
::v-deep #waifu-toggle svg {
  /* 控制 SVG 大小（相对于容器，示例为容器的70%） */
  width: 70%;
  height: 70%;
  /* 可选：调整 SVG 颜色 */
  fill: #333; /* 图标颜色（替换为你需要的颜色） */
}

/* 穿透样式：让 waifu 相关样式生效（scoped 下需要 ::v-deep） */
::v-deep #waifu {
  position: absolute;
  bottom: 0;
  left: 0;
  width: 100%;
  height: 100%;
}

/* 可选：悬浮效果 */
::v-deep #waifu-toggle:hover {
  background: rgba(255, 255, 255, 1);
  transform: scale(1.05); /* 轻微放大 */
  transition: all 0.2s ease; /* 过渡动画 */
}

::v-deep #waifu-canvas {

}
::v-deep #waifu-tips {
  color: #ffffff;
  background-color: rgba(142, 138, 138, 0.4);
  border: #7b8c9d;
}
::v-deep #live2d {
  width: 100% !important;
  height: 100% !important;
}

</style>

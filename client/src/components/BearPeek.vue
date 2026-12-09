<template>
  <div class="bear-peek" aria-hidden="true">
    <BearFace still />
    <i class="peek-paw left"></i><i class="peek-paw right"></i>
  </div>
</template>
<script setup>
import BearFace from './BearFace.vue'
</script>
<style scoped>
.bear-peek { position: relative; width: 116px; height: 75px; }
.bear-peek :deep(.bear-face) { position: absolute; left: 12px; bottom: 0; transform: rotate(7deg); }
.peek-paw { position: absolute; bottom: -7px; width: 28px; height: 19px; background: #b56d43; border-radius: 48% 48% 44% 44%; box-shadow: inset 0 -3px #93502e; }
.peek-paw::after { content: ''; position: absolute; inset: auto 8px 2px; height: 5px; border-inline: 1px solid #884524; }
.peek-paw.left { left: 1px; rotate: -10deg; }
.peek-paw.right { right: 0; rotate: 12deg; }
</style>

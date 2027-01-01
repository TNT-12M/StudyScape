<template>
  <IslandScene3D
    v-if="!fallback"
    :nodes="nodes"
    :buildings="buildings"
    :base-level="baseLevel"
    :selected-key="selectedKey"
    :gift-available="giftAvailable"
    :night="night"
    @select="v => emit('select', v)"
    @gift="emit('gift')"
    @base="emit('base')"
    @fallback="fallback = true"
  />
  <IslandSceneSvg
    v-else
    :nodes="nodes"
    :buildings="buildings"
    :base-level="baseLevel"
    :selected-key="selectedKey"
    :gift-available="giftAvailable"
    :night="night"
    @select="v => emit('select', v)"
    @gift="emit('gift')"
    @base="emit('base')"
  />
</template>

<script setup>
import { ref } from 'vue'
import IslandScene3D from './IslandScene3D.vue'
import IslandSceneSvg from './IslandSceneSvg.vue'

const props = defineProps({
  nodes: { type: Array, default: () => [] },
  buildings: { type: Object, default: () => ({}) },
  baseLevel: { type: Number, default: 1 },
  selectedKey: { type: String, default: '' },
  giftAvailable: { type: Boolean, default: false },
  night: { type: Boolean, default: false },
  forceSvg: { type: Boolean, default: false },
})
const emit = defineEmits(['select', 'gift', 'base'])
const fallback = ref(props.forceSvg)
</script>

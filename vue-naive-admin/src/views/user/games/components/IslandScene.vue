<template>
  <IslandScene3D
    v-if="!fallback"
    :nodes="nodes"
    :buildings="buildings"
    :base-level="baseLevel"
    :selected-key="selectedKey"
    :gift-available="giftAvailable"
    :night="night"
    :boss-available="bossAvailable"
    :boss-color="bossColor"
    :boss-name="bossName"
    @select="v => emit('select', v)"
    @gift="emit('gift')"
    @base="emit('base')"
    @boss="emit('boss')"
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
    :boss-available="bossAvailable"
    :boss-color="bossColor"
    :boss-name="bossName"
    @select="v => emit('select', v)"
    @gift="emit('gift')"
    @base="emit('base')"
    @boss="emit('boss')"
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
  bossAvailable: { type: Boolean, default: false },
  bossColor: { type: String, default: '#22d3ee' },
  bossName: { type: String, default: '' },
  forceSvg: { type: Boolean, default: false },
})
const emit = defineEmits(['select', 'gift', 'base', 'boss'])
const fallback = ref(props.forceSvg)
</script>

<template>
  <div class="bear-face" :class="{ talking, listening, still, coveringEyes: coverEyes, accessoryOnly }" aria-hidden="true">
    <i class="ear left"></i><i class="ear right"></i>
    <div class="face">
      <i class="eye left"></i><i class="eye right"></i>
      <div class="muzzle"><i class="nose"></i><svg class="mouth" viewBox="0 0 28 17" aria-hidden="true">
        <path d="M14 2v4 M14 6C12 14 5 15 2 9 M14 6c2 8 9 9 12 3" />
      </svg></div>
      <i v-if="chosenSkin === 1" class="bear-glasses"></i>
      <i v-if="chosenSkin === 3" class="bear-bow"></i>
    </div>
    <i v-if="chosenSkin === 2" class="bear-hat"></i>
    <i v-if="chosenSkin >= 4" :class="['bear-accessory', 'bear-accessory-' + chosenSkin]"></i>
    <template v-if="coverEyes">
      <i class="bear-paw left"></i><i class="bear-paw right"></i>
    </template>
  </div>
</template>

<script setup>
import { computed, inject } from 'vue'

const props = defineProps({ talking: Boolean, listening: Boolean, still: Boolean, skin: Number, coverEyes: Boolean, accessoryOnly: Boolean })
const currentSkin = inject('bearSkin', null)
const chosenSkin = computed(() => props.skin ?? currentSkin?.value ?? 0)
</script>

<style scoped>
.bear-face { position: relative; width: 92px; height: 82px; flex: 0 0 92px; }
.ear, .face, .muzzle, .nose, .mouth, .eye { position: absolute; }
.ear, .face { background: #b56d43; }
.ear { width: 30px; height: 30px; top: 0; border: 7px solid #b56d43; border-radius: 50%; background: #e8a694; }
.ear.left { left: 4px; }
.ear.right { right: 4px; }
.face { inset: 11px 5px 0; border-radius: 49% 49% 44% 44%; box-shadow: inset 0 -4px #9f5a33; }
.eye { top: 24px; width: 7px; height: 9px; background: #382319; border-radius: 50%; animation: blink 5s infinite; }
.eye.left { left: 21px; }
.eye.right { right: 21px; }
.muzzle { bottom: 9px; left: 16px; right: 16px; height: 31px; border-radius: 50%; background: #f8d7ae; }
.nose { width: 13px; height: 8px; top: 4px; left: 50%; translate: -50% 0; border-radius: 50%; background: #553120; }
.mouth { width: 25px; height: 15px; bottom: 4px; left: 50%; translate: -50% 0; overflow: visible; }
.mouth path { fill: none; stroke: #553120; stroke-width: 2.7px; stroke-linecap: round; }
.bear-paw { position: absolute; top: 26px; width: 28px; height: 32px; border-radius: 45%; background: #ba7850; border: 2px solid #9a5634; box-shadow: inset 0 -4px #a86543; animation: cover-eyes 230ms ease-out both; }
.bear-paw.left { left: 15px; --paw-x: -17px; rotate: -13deg; }
.bear-paw.right { right: 15px; --paw-x: 17px; rotate: 13deg; }
.bear-paw::after { content: ''; position: absolute; inset: 9px 5px 5px; background: #ecc2a3; border-radius: 44%; }
@keyframes cover-eyes { from { transform: translate(var(--paw-x), 22px); opacity: .3; } to { transform: translate(0); opacity: 1; } }
.still .eye { animation: none; }
.bear-face.talking { animation: nod .75s infinite alternate ease-in-out; }
.talking .mouth { animation: speak .28s infinite alternate; }
.bear-face.listening { transform: rotate(8deg); }
@keyframes blink { 0%, 92%, 100% { transform: scaleY(1); } 96% { transform: scaleY(.12); } }
@keyframes nod { to { transform: translateY(-3px) rotate(3deg); } }
@keyframes speak { to { height: 13px; } }
@media (prefers-reduced-motion: reduce) {
  .bear-face.talking, .talking .mouth, .eye, .bear-paw { animation: none; }
}

.bear-glasses { position: absolute; inset: 20px 11px auto; height: 18px; border-top: 3px solid #392749; }
.bear-glasses::before, .bear-glasses::after { content: ''; position: absolute; top: -4px; width: 23px; height: 18px; border: 3px solid #392749; border-radius: 45%; background: #d7cdf349; }
.bear-glasses::before { left: 0; }
.bear-glasses::after { right: 0; }
.bear-hat { position: absolute; top: -8px; left: 28px; width: 40px; height: 24px; background: #593868; border-bottom: 5px solid #f47eab; border-radius: 9px 9px 0 0; transform: rotate(-9deg); }
.bear-hat::after { content: ''; position: absolute; bottom: -7px; left: -9px; width: 58px; height: 5px; background: #593868; border-radius: 9px; }
.bear-bow { position: absolute; bottom: -3px; left: 29px; width: 24px; height: 14px; background: #d3427d; clip-path: polygon(0 0, 50% 35%, 100% 0, 100% 100%, 50% 65%, 0 100%); }

.bear-accessory { position: absolute; }
.bear-accessory-4 { top: 1px; left: 21px; width: 55px; height: 23px; border-radius: 65% 54% 37% 38%; background: #ad3159; box-shadow: inset 0 -4px #812747; rotate: -12deg; }
.bear-accessory-4::before { content: ''; position: absolute; top: -4px; left: 27px; width: 5px; height: 7px; background: #812747; border-radius: 3px; }
.bear-accessory-5 { top: 6px; left: 7px; width: 78px; height: 52px; border: 5px solid #6250a6; border-bottom: 0; border-radius: 50% 50% 0 0; }
.bear-accessory-5::before, .bear-accessory-5::after { content: ''; position: absolute; bottom: -3px; width: 15px; height: 25px; border-radius: 7px; background: #ac9ce6; border: 3px solid #6250a6; }
.bear-accessory-5::before { left: -9px; }
.bear-accessory-5::after { right: -9px; }
.bear-accessory-6 { bottom: 0; left: 18px; width: 56px; height: 12px; border-radius: 45%; background: #4d9d80; box-shadow: inset 0 -3px #36745f; }
.bear-accessory-6::after { content: ''; position: absolute; right: 9px; top: 3px; width: 13px; height: 19px; background: #4d9d80; border-bottom: 4px solid #8cc9a9; border-radius: 5px; rotate: -18deg; }
.bear-accessory-7 { top: -9px; left: 24px; width: 49px; height: 28px; background: #edbe52; border-bottom: 5px solid #b6822b; clip-path: polygon(0 10%, 28% 52%, 53% 0, 76% 49%, 100% 11%, 88% 100%, 12% 100%); rotate: -8deg; }
.bear-accessory-8 { top: 2px; left: 20px; width: 52px; height: 20px; border-radius: 65% 65% 20% 20%; background: #4f80c3; }
.bear-accessory-8::after { content: ''; position: absolute; right: -12px; bottom: -3px; width: 40px; height: 7px; background: #344f82; border-radius: 50%; rotate: 5deg; }
.bear-accessory-9 { top: 6px; left: 15px; width: 64px; height: 28px; border-top: 5px solid #984b80; border-radius: 50%; rotate: 12deg; }
.bear-accessory-9::before { content: ''; position: absolute; right: 5px; top: -10px; width: 10px; height: 10px; border-radius: 50%; background: #f9be55; box-shadow: 0 -6px #ec84ad, 6px 0 #ec84ad, 0 6px #ec84ad, -6px 0 #ec84ad; }
.accessoryOnly .ear, .accessoryOnly .face { visibility: hidden; }
.accessoryOnly :is(.bear-glasses, .bear-bow) { visibility: visible; }

.bear-accessory-10 { top: -4px; left: 20px; width: 54px; height: 28px; border-radius: 50% 50% 20% 20%; background: #e280aa; border-bottom: 7px solid #a74879; }
.bear-accessory-10::before { content: ''; position: absolute; top: -8px; left: 20px; width: 14px; height: 14px; background: #a74879; border-radius: 50%; }
.bear-accessory-11 { top: 28px; right: 12px; width: 25px; height: 25px; border: 3px solid #d5a33d; border-radius: 50%; background: #fdefbc35; }
.bear-accessory-11::after { content: ''; position: absolute; width: 2px; height: 24px; background: #d5a33d; right: 1px; top: 20px; rotate: -12deg; }
.bear-accessory-12 { top: -4px; left: 19px; width: 56px; height: 29px; background: #3a3354; clip-path: polygon(0 25%,50% 0,100% 25%,86% 44%,86% 77%,94% 78%,94% 100%,82% 100%,82% 48%,73% 54%,73% 98%,27% 98%,27% 54%); }
.bear-accessory-13 { top: 8px; left: 7px; width: 77px; height: 49px; border: 5px solid #214f56; border-bottom: 0; border-radius: 50% 50% 0 0; }
.bear-accessory-13::before { content: ''; position: absolute; right: -9px; bottom: -3px; width: 16px; height: 25px; border-radius: 6px; background: #6ea3a4; }
.bear-accessory-13::after { content: ''; position: absolute; right: -6px; bottom: -10px; width: 29px; height: 12px; border-right: 4px solid #214f56; border-bottom: 4px solid #214f56; border-radius: 0 0 12px 0; }
.bear-accessory-14 { top: -7px; left: 25px; width: 44px; height: 32px; border-radius: 48% 48% 21% 21%; background: #fffcf2; border: 2px solid #d8cbb5; border-bottom: 8px solid #e8dfd1; box-shadow: -8px 0 0 -3px #f8f2e5,8px 0 0 -3px #f8f2e5; }
.bear-accessory-15 { top: 16px; left: 9px; width: 75px; height: 14px; background: #a93d36; border-radius: 42% 42% 30% 30%; rotate: -6deg; }
.bear-accessory-15::after { content: ''; position: absolute; right: -2px; top: 8px; width: 19px; height: 17px; background: #a93d36; clip-path: polygon(0 0,100% 80%,46% 65%,40% 100%); }
</style>

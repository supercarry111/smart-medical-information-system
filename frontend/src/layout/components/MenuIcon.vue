<template>
  <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true" fill="none"
       stroke-linecap="round" stroke-linejoin="round">
    <g v-if="kind === 'dashboard'">
      <path fill="#2d79da" d="M2 11 12 2l10 9-2 1v9H4v-9z"/>
      <path stroke="#bfe6ff" stroke-width="2" d="m2 11 10-9 10 9"/>
      <path stroke="white" stroke-width="2" d="M8 17v-3m4 3v-7m4 7v-5"/>
    </g>
    <g v-else-if="kind === 'doctors'">
      <circle cx="12" cy="7" r="5" fill="#72d9cb"/>
      <path fill="#159a91" d="M2 21a10 9 0 0 1 20 0z"/>
      <path stroke="white" stroke-width="1.6" d="M8 12v3a4 3 0 0 0 8 0v-3m-4 6v3"/>
    </g>
    <g v-else-if="kind === 'drugs'" transform="rotate(42 12 12)">
      <rect x="6" y="1" width="12" height="22" rx="6" fill="#ffb55d"/>
      <path fill="#ee705a" d="M6 12h12v5a6 6 0 0 1-12 0z"/>
      <path stroke="#fff" stroke-width="1.7" d="M9 8V6l1-1M6 12h12"/>
    </g>
    <g v-else-if="kind === 'materials'">
      <rect x="3" y="4" width="18" height="18" rx="3" fill="#8a74dd"/>
      <rect x="8" y="1" width="8" height="6" rx="2" fill="#c3b6ff"/>
      <path stroke="white" stroke-width="1.8" d="M8 11h8m-8 5h5"/>
    </g>
    <g v-else-if="kind === 'locations'">
      <ellipse cx="12" cy="20" rx="9" ry="3" fill="#85dfca"/>
      <path fill="#04997e" d="M12 21S4 14 4 9a8 8 0 0 1 16 0c0 5-8 12-8 12z"/>
      <path stroke="white" stroke-width="2.5" d="M9 9h6m-3-3v6"/>
    </g>
    <g v-else-if="kind === 'companies'">
      <path fill="#4a87dc" d="M3 21V5l12-3v19z"/>
      <path fill="#86cdf4" d="M15 8l6 2v11h-6z"/>
      <path stroke="white" stroke-width="1.6" d="M7 8h4m-4 4h4m-4 4h4"/>
    </g>
    <g v-else-if="kind === 'companyPolicies'">
      <path fill="#da8b27" d="M2 5h9l2 3h9v11a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2z"/>
      <rect x="2" y="9" width="20" height="12" rx="2" fill="#ffb544"/>
      <path stroke="white" stroke-width="2" d="M6 14h6"/>
    </g>
    <g v-else-if="kind === 'medicalPolicies'">
      <path fill="#4f86d5" d="M12 2 3 6q0 12 9 16 9-4 9-16z"/>
      <path fill="#74bdf5" d="M12 2 3 6q0 12 9 16z"/>
      <path stroke="white" stroke-width="2.2" d="m8 12 3 3 5-6"/>
    </g>
    <g v-else>
      <path fill="#49b9ae" d="M2 21V10h7v11zm12 0V7h8v14z"/>
      <path fill="#228c87" d="M7 21V3h10v18z"/>
      <path stroke="white" stroke-width="1.7" d="M11 7h2m-2 4h2m-2 4h2"/>
    </g>
  </svg>
</template>

<script>
export default {
  name: 'MenuIcon',
  props: { kind: { type: String, required: true } }
}
</script>

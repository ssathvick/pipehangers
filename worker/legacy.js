// Support incoming bookmarks from the former PHP site without intercepting asset or API requests.
const destinations={
 index:'home',home:'home',values:'values',resources:'facilities',quality:'quality',safety:'safety','our-products':'products',
 'constant-hangers':'constant-hangers','variable-hangers':'variable-hangers',cryogenics:'cryogenics','rigid-struts':'rigid-struts',
 'hydraulic-nubbers':'hydraulic-snubbers','hydraulic-snubbers':'hydraulic-snubbers',ancillaries:'ancillaries','slide-bearings':'slide-bearings',
 'site-services':'services','other-services':'other-services','phs-cad':'phs-cad','phs-draw':'phs-draw',catalogue:'catalog',
 'quality-policy':'quality-policy',msmed:'msmed','iso-certificate':'iso-certificate',hse:'hse',ntpc:'ntpc','bhel-registration':'bhel-registration',
 'engineers-india-registration':'engineers-india-registration','site-erection-storage':'site-erection-storage','stability-certificate':'stability-certificate',
 pollution:'pollution','press-release':'press-release',newsletter:'newsletter','group-contact':'group-contact','manufacturing-contact':'manufacturing-contact','sales-contact':'sales-contact'
}
export function legacy(path){
 const slug=path.toLowerCase().match(/^\/([a-z-]+)\.php$/)?.[1]
 return Object.hasOwn(destinations,slug)?'/#'+destinations[slug]:null
}


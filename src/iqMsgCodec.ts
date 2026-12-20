// MSG is read-only. The browser can decode the legacy Windows code pages without Node streams.
export function decode(data:Uint8Array,encoding:string){
 const label=encoding.toLowerCase().replace(/^(cp|windows-?)(12\d\d)$/,'windows-$2')
 return new TextDecoder(label).decode(data)
}
export function encode():never{throw Error('MSG creation is disabled.')}

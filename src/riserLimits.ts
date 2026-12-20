/** As printed, including suspect cells. A masked step is never used for sizing. */
export const limitedRisers=[
 {code:'PA7-450-12-490',page:65,dn:450,od:457.2,grade:490,rods:'M36–M80',
  printed:[60504,60504,6050,29930,17960,12890,11050],start:0,end:1,
  fixed:[86,40,462,340,500,1000,2500,-10],
  note:'Use only 0–400 °C. Confirm 6,050 kgf at 490 °C and the subsequent increase with PHS.'},
 {code:'PA7-800-9-600',page:72,dn:800,od:812.8,grade:600,rods:'M36–M72',
  printed:[9300,19300,19300,19300,19300,19300,19300],start:1,end:6,
  fixed:[76,25,820,340,460,1400,3000,11],
  note:'Use only above 350 °C through 600 °C. Confirm the initial 9,300 kgf value with PHS.'}
]
export const temperatureSteps=[350,400,490,530,560,580,600]
export const riserRows=limitedRisers.map(r=>[r.code,r.page,r.dn,r.od,r.grade,r.rods,
 ...r.printed.map((x,i)=>i>=r.start&&i<=r.end?x:0)])
